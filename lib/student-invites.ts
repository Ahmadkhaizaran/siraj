/**
 * Student self-registration links.
 *
 * The main supervisor (primary) of a mosque makes a link; it belongs to that
 * mosque only, opens one student account only, and stops working one hour
 * after it was made. A student who opened the form before the hour ended
 * gets 30 more minutes to finish it.
 *
 * Kept as rows of the existing `settings` table (no new table, no schema change):
 *   student-invite:<sha256 of the token>   {mosque_id,created_by,created_at,expires_at,state,...}
 * Only the hash is stored, so a link can't be read back from the database.
 */
type Row=Record<string,any>;

export const INVITE_PREFIX='student-invite:';
export const INVITE_MINUTES=60;
const GRACE_MS=30*60*1000;
const KEEP_MS=14*24*60*60*1000;
const TOKEN=/^[a-f0-9]{64}$/;
const HASH=/^[a-f0-9]{64}$/;

export type InviteState='open'|'claimed'|'used'|'revoked';
type Invite={mosque_id:string;created_by:string;created_at:string;expires_at:number;state:InviteState;opened_at?:number;claimed_at?:number;used_at?:string;student_id?:string;student_name?:string};

function parse(v:unknown):Invite|null{try{const x=JSON.parse(String(v));return x&&typeof x==='object'&&typeof x.mosque_id==='string'&&Number.isFinite(x.expires_at)?x:null}catch{return null}}
/** Still usable right now? Opened before the hour ended => 30 more minutes to finish. */
function usable(inv:Invite,at=Date.now()){
 if(inv.state!=='open')return false;
 if(at<=inv.expires_at)return true;
 return !!inv.opened_at&&inv.opened_at<=inv.expires_at&&at<=inv.expires_at+GRACE_MS;
}
function shownState(inv:Invite,at=Date.now()){
 if(inv.state==='used'||inv.state==='revoked')return inv.state;
 if(inv.state==='claimed')return 'used';
 return usable(inv,at)?'open':'expired';
}

const AR_NAME=/^[\p{L}\p{M}' .-]{5,120}$/u;
const EN_NAME=/^[A-Za-z][A-Za-z .'-]{1,119}$/;
const EMAIL=/^[^\s@<>()",;]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
const PHONE=/^\+?[0-9 ()-]{6,24}$/;

/** Form keys the public page may send, with their limits. Same keys as the student registration form. */
const FIELDS:Record<string,number>={
 name:120,english_name:120,birth:10,nationality:40,address:300,phone:30,email:200,
 study_kind:20,level:80,school:150,
 joined:10,centre:120,reciter:120,memorised:120,tajweed_level:40,
 courses:1000,skills:1000,
 follower:20,follower_name:120,follower_education:80,follower_knows:10,follower_studies:10,follower_centre:120,follower_reciter:120,follower_level:80,
 contact_mode:10,emergency:30,father_work:150,
};

function ageOn(birth:string,today:string){
 const [y,m,d]=birth.split('-').map(Number),[ty,tm,td]=today.split('-').map(Number);
 return ty-y-((tm<m||(tm===m&&td<d))?1:0);
}

export function cleanJoinValues(v:unknown,fail:(s:number,m:string)=>never,today:string){
 if(!v||typeof v!=='object'||Array.isArray(v))fail(400,'تحقّق من خانات الاستمارة');
 const out:Record<string,string>={};
 for(const [k,val] of Object.entries(v as Row)){
  if(!Object.prototype.hasOwnProperty.call(FIELDS,k))continue;
  if(val==null)continue;
  if(typeof val!=='string'||val.length>FIELDS[k])fail(400,'في خانة أطول من اللازم، اختصرها شوي');
  const t=k==='courses'||k==='skills'?val.trim():val.trim().replace(/\s+/g,' ');
  if(t)out[k]=t;
 }
 if(!out.name||!AR_NAME.test(out.name)||out.name.split(' ').length<2)fail(400,'اكتب الاسم الثلاثي');
 if(!out.english_name||!EN_NAME.test(out.english_name))fail(400,'اكتب الاسم بالأحرف الإنكليزية (مثل Ahmad Saleh)');
 if(!out.birth||!/^\d{4}-\d{2}-\d{2}$/.test(out.birth)||new Date(out.birth).toISOString().slice(0,10)!==out.birth)fail(400,'اختار تاريخ الولادة');
 const age=ageOn(out.birth,today);
 if(!(age>=3&&age<=100))fail(400,'تأكّد من تاريخ الولادة: العمر لازم يكون بين 3 و100 سنة');
 if(!out.phone||!PHONE.test(out.phone))fail(400,'اكتب رقم الهاتف صح');
 if(out.email&&!EMAIL.test(out.email))fail(400,'تأكّد من الإيميل');
 if(out.emergency&&!PHONE.test(out.emergency))fail(400,'تأكّد من رقم الطوارئ');
 if(out.contact_mode&&!['الطالب','الأهل'].includes(out.contact_mode))fail(400,'اختار مع مين يكون التواصل');
 return {values:out,age};
}

export async function studentInvites(ctx:Row){
 const {user,body,params,method,fail,json,scope,mosqueExists,rows,one,q,audit,throttle,token,digest}=ctx;
 if(user.role!=='primary')fail(403,'لينك تسجيل الطلاب من صلاحيات المشرف الأساسي للمسجد أو المركز');
 const at=Date.now();
 if(method==='GET'){
  const mid=scope(params.get('mosque'));await mosqueExists(mid);
  const list=await rows('SELECT key,value FROM settings WHERE substr(key,1,?)=? LIMIT 2000',INVITE_PREFIX.length,INVITE_PREFIX);
  const invites=list.map((r:Row)=>{const v=parse(r.value);if(!v||v.mosque_id!==mid||at-v.expires_at>2*24*60*60*1000)return null;return {id:String(r.key).slice(INVITE_PREFIX.length),state:shownState(v,at),created_at:v.created_at,expires_at:v.expires_at,opened:!!v.opened_at,student_name:v.student_name||null,used_at:v.used_at||null}}).filter(Boolean).sort((a:Row,b:Row)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,30);
  return json({invites,minutes:INVITE_MINUTES});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 const mid=scope(body.mosque_id);await mosqueExists(mid);
 if(body.action==='revoke'){
  const hash=String(body.id||'');if(!HASH.test(hash))fail(400,'اللينك غير معروف');
  const row=await one('SELECT value FROM settings WHERE key=?',INVITE_PREFIX+hash);const v=row&&parse(row.value);
  if(!v||v.mosque_id!==mid)fail(404,'اللينك غير موجود');
  if(v.state!=='open')return json({ok:true});
  const result=await q('UPDATE settings SET value=? WHERE key=? AND value=?',JSON.stringify({...v,state:'revoked'}),INVITE_PREFIX+hash,row.value).run();
  if(result.meta.changes!==1)fail(409,'تغيّر اللينك هلّق، حدّث القائمة');
  await audit(mid,'أُلغي لينك تسجيل طالب').run();
  return json({ok:true});
 }
 if(body.action!=='create')fail(400,'طلب غير معروف');
 await throttle('student-invite:'+user.id,60,'عملت لينكات كتير بوقت قصير. استنّى ربع ساعة وجرّب.');
 // Housekeeping: drop links that ended more than two weeks ago (the student files themselves stay).
 const old=await rows('SELECT key,value FROM settings WHERE substr(key,1,?)=? LIMIT 2000',INVITE_PREFIX.length,INVITE_PREFIX);
 for(const r of old){const v=parse(r.value);if(v&&at-v.expires_at>KEEP_MS)await q('DELETE FROM settings WHERE key=? AND value=?',r.key,r.value).run();}
 const secret=token(),hash=await digest(secret);
 const value:Invite={mosque_id:mid,created_by:user.id,created_at:new Date(at).toISOString(),expires_at:at+INVITE_MINUTES*60*1000,state:'open'};
 await q('INSERT INTO settings (key,value) VALUES (?,?)',INVITE_PREFIX+hash,JSON.stringify(value)).run();
 await audit(mid,'عمل لينك تسجيل طالب').run();
 return json({ok:true,token:secret,id:hash,expires_at:value.expires_at},201);
}

/** Public: no session. Checks a link, or registers one student with it. */
export async function joinWithInvite(ctx:Row){
 const {req,body,method,fail,json,one,q,db,throttle,digest,id,now,beirutDay,hashPassword,pepper,sealStudentPassword,studentPassword}=ctx;
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 const ip=await digest(req.headers.get('cf-connecting-ip')||'local');
 const secret=String(body.token||'');
 if(!TOKEN.test(secret))fail(404,'اللينك ناقص أو مش صحيح. اطلب لينك جديد من المشرف.');
 const key=INVITE_PREFIX+await digest(secret);
 const gone='هيدا اللينك خلص أو انستعمل. اطلب لينك جديد من المشرف الأساسي.';
 const load=async()=>{
  const row=await one('SELECT value FROM settings WHERE key=?',key);const v=row&&parse(row.value);
  if(!v)fail(404,'اللينك ناقص أو مش صحيح. اطلب لينك جديد من المشرف.');
  const mosque=await one('SELECT id,name,logo FROM mosques WHERE id=? AND cancelled_at IS NULL',v!.mosque_id);
  const maker=await one("SELECT id FROM users WHERE id=? AND active=1 AND cancelled_at IS NULL AND (role='primary' OR role='platform_supervisor')",v!.created_by);
  if(!mosque||!maker)fail(410,gone);
  return {raw:row!.value as string,inv:v!,mosque:mosque!};
 };
 if(body.action==='check'){
  await throttle('join-check:'+ip,60,'محاولات كتير. جرّب بعد ربع ساعة.');
  const {raw,inv,mosque}=await load();
  if(!usable(inv))fail(410,gone);
  let opened=inv.opened_at;
  if(!opened&&Date.now()<=inv.expires_at){opened=Date.now();await q('UPDATE settings SET value=? WHERE key=? AND value=?',JSON.stringify({...inv,opened_at:opened}),key,raw).run();}
  const deadline=opened&&opened<=inv.expires_at?inv.expires_at+GRACE_MS:inv.expires_at;
  const logo=typeof mosque.logo==='string'&&/^(https:\/\/|data:image\/(png|jpeg|webp|svg\+xml);base64,)/.test(mosque.logo)&&mosque.logo.length<300000?mosque.logo:null;
  return json({ok:true,mosque:{name:mosque.name,logo},deadline});
 }
 if(body.action!=='register')fail(400,'طلب غير معروف');
 await throttle('join-register:'+ip,12,'محاولات كتير. جرّب بعد ربع ساعة.');
 const today=beirutDay();
 const {values,age}=cleanJoinValues(body.values,fail,today);
 const {raw,inv,mosque}=await load();
 if(!usable(inv))fail(410,gone);
 // Claim first, so a link can never make two accounts even if sent twice at once.
 const claimed=JSON.stringify({...inv,state:'claimed',claimed_at:Date.now()});
 const claim=await q('UPDATE settings SET value=? WHERE key=? AND value=?',claimed,key,raw).run();
 if(claim.meta.changes!==1)fail(410,gone);
 const sid=id(),uid=id(),fid=id(),stamp=now(),mid=mosque.id;
 const contactMode=values.contact_mode==='الطالب'?'student':'parent';
 const notes=['سجّل من لينك التسجيل',values.email?'الإيميل: '+values.email:''].filter(Boolean).join(' · ');
 try{
  const secretPw=studentPassword(values.english_name),hashed=await hashPassword(secretPw,pepper()),vault=await sealStudentPassword(sid,hashed,secretPw,pepper());
  const form=JSON.stringify({kind:'student',values:{...values,age:String(age),source:'لينك التسجيل',student_id:sid},created_at:stamp,updated_at:stamp,created_by:inv.created_by});
  await db.batch([
   q("INSERT INTO students (id,mosque_id,circle_id,name,age,contact,notes,status,english_name,nationality,quran_level,joined_on,contact_mode,created_at) VALUES (?,?,NULL,?,?,?,?,'active',?,?,?,?,?,?)",sid,mid,values.name,age,values.phone,notes,values.english_name,values.nationality||'',values.memorised||'',today,contactMode,stamp),
   ...(values.tajweed_level?[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-tajweed-level:'+sid,values.tajweed_level)]:[]),
   q('INSERT INTO settings (key,value) VALUES (?,?)','student-initial-memory:'+sid,JSON.stringify({recorded_at:stamp,memory:[]})),
   q('INSERT INTO settings (key,value) VALUES (?,?)','student-credential:'+sid,vault),
   q('INSERT INTO settings (key,value) VALUES (?,?)','registration:'+mid+':'+fid,form),
   q('INSERT INTO student_codes (student_id) VALUES (?)',sid),
   q("INSERT INTO users (id,mosque_id,name,username,password_hash,role,student_id,active,created_at) SELECT ?,?,?,lower('SRG-'||number),?,'student',?,1,? FROM student_codes WHERE student_id=?",uid,mid,values.name,hashed,sid,stamp,sid),
   q('UPDATE settings SET value=? WHERE key=? AND value=?',JSON.stringify({...inv,state:'used',claimed_at:undefined,used_at:stamp,student_id:sid,student_name:values.name}),key,claimed),
   q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',id(),mid,inv.created_by,'سجّل الطالب '+values.name+' حالو من لينك التسجيل',stamp),
  ]);
  const code=await one('SELECT username FROM users WHERE id=?',uid);
  return json({ok:true,mosque:mosque.name,credentials:{username:String(code!.username).toUpperCase(),password:secretPw}},201);
 }catch(e){
  // Nothing was saved: give the link back so the student can try again.
  await q('UPDATE settings SET value=? WHERE key=? AND value=?',raw,key,claimed).run().catch(()=>{});
  if(e&&typeof e==='object'&&'status' in e)throw e;
  fail(500,'ما قدرنا نحفظ التسجيل. جرّب مرّة تانية بعد شوي.');
 }
}
