/**
 * Personal Siraj accounts by email («حساب بالإيميل»), for anyone, with no mosque.
 *
 * - account/register: name, email, password, language. Nothing is created yet;
 *   a six-digit code is emailed and kept hashed for 15 minutes.
 * - account/verify: the code creates the account (role "member", no mosque) and signs in.
 * - account/resend: sends a fresh code for a pending sign-up.
 * - Sign-in uses the usual auth/login with the email in place of the user name.
 * - account/data (any signed-in account): the personal worship log of the app,
 *   so it follows the person to any device.
 *
 * A member account reaches only these routes, account/password and sign-out:
 * the mosque routes never see it.
 */
type Row=Record<string,any>;

export const MEMBER_ROLE='member';
const CODE_MINUTES=15,CODE_TRIES=5,DATA_LIMIT=300000;

export function emailAddress(v:unknown,fail:(s:number,m:string)=>never){
 const s=typeof v==='string'?v.trim().toLowerCase():'';
 if(s.length<6||s.length>120||!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(s))fail(400,'تحقّق من الإيميل');
 return s;
}
function memberPassword(v:unknown,fail:(s:number,m:string)=>never){
 if(typeof v!=='string'||v.length<8||v.length>128)fail(400,'كلمة السر لازم تكون 8 أحرف أو أكثر');
 return v as string;
}
const LANGS=['ar','en','tr','fa','hi','id','fr','it','es','ru'];

/** Six digits from the browser-safe random source. */
function sixDigits(){const n=crypto.getRandomValues(new Uint32Array(1))[0]%1000000;return String(n).padStart(6,'0');}

const MAIL:Record<string,{subject:string;line:string;note:string}>={
 ar:{subject:'رمز تأكيد حسابك بسِراج',line:'رمز تأكيد حسابك بسِراج:',note:'الرمز صالح 15 دقيقة. إذا ما طلبته، تجاهل هالإيميل.'},
 en:{subject:'Your Siraj confirmation code',line:'Your Siraj confirmation code:',note:'The code works for 15 minutes. If you did not ask for it, ignore this email.'},
};

async function sendCode(env:Row,to:string,code:string,lang:string){
 const key=env.BREVO_API_KEY,from=env.SIRAJ_MAIL_FROM;
 if(!key||!from)return false;
 const m=lang==='ar'||lang==='fa'?MAIL.ar:MAIL.en;
 const dir=lang==='ar'||lang==='fa'?'rtl':'ltr';
 const html=`<div dir="${dir}" style="font-family:Arial,sans-serif;font-size:16px;color:#123;line-height:1.7"><p>${m.line}</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#104D40">${code}</p><p style="color:#567">${m.note}</p></div>`;
 try{
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'content-type':'application/json','accept':'application/json'},
   body:JSON.stringify({sender:{name:'Siraj سِراج',email:from},to:[{email:to}],subject:m.subject,htmlContent:html,textContent:`${m.line} ${code}\n${m.note}`}),
   redirect:'error',signal:AbortSignal.timeout(12000)});
  return r.ok;
 }catch{return false}
}

/** Routes anyone can call, before sign-in. Returns null when the path is not one of them. */
export async function memberPublicRoutes(ctx:Row):Promise<Response|null>{
 const {req,path,method,body,fail,json,one,q,db,throttle,digest,id,now,hashPassword,pepper,env,startSession}=ctx;
 if(!['account/register','account/verify','account/resend'].includes(path))return null;
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 const ip=await digest(req.headers.get('cf-connecting-ip')||'local');
 const email=emailAddress(body.email,fail);
 const taken=async()=>!!await one('SELECT user_id FROM member_accounts WHERE email=?',email);
 const issue=async(payload:Row,lang:string)=>{
  const code=sixDigits();
  await q(`INSERT INTO email_codes (email,purpose,code_hash,payload,attempts,expires_at,created_at) VALUES (?,?,?,?,0,?,?)
   ON CONFLICT(email,purpose) DO UPDATE SET code_hash=excluded.code_hash,payload=excluded.payload,attempts=0,expires_at=excluded.expires_at,created_at=excluded.created_at`,
   email,'signup',await digest(code+':'+email),JSON.stringify(payload),Date.now()+CODE_MINUTES*60000,now()).run();
  if(!await sendCode(env,email,code,lang))fail(503,'ما قدرنا نبعت الإيميل هلّق. جرّب بعد شوي.');
 };
 if(path==='account/register'){
  await throttle('signup-ip:'+ip,10,'محاولات كتير من هالاتصال. جرّب بعد 15 دقيقة.');
  await throttle('signup-mail:'+await digest(email),4,'بعتنا كذا رمز لهالإيميل. جرّب بعد 15 دقيقة.');
  const name=typeof body.name==='string'?body.name.trim():'';
  if(!name||name.length>60)fail(400,'اكتب اسمك');
  const pw=memberPassword(body.password,fail);
  // A personal account picks its own sign-in name (optional: without one, the email signs in).
  const handle=typeof body.username==='string'&&body.username.trim()?body.username.trim().toLowerCase():'';
  if(handle&&(!/^[a-z][a-z0-9_.]{2,29}$/.test(handle)||/^(srg-|m-|deleted-)/.test(handle)))fail(400,'اسم المستخدم: من 3 إلى 30 حرفًا إنجليزيًا أو رقمًا، ويبدأ بحرف');
  if(handle&&await one('SELECT id FROM users WHERE username=?',handle))fail(409,'اسم المستخدم مأخوذ، جرّب اسمًا آخر');
  const lang=LANGS.includes(body.lang)?body.lang:'ar';
  if(!env.BREVO_API_KEY||!env.SIRAJ_MAIL_FROM)fail(503,'الحساب بالإيميل مش مفعّل بعد.');
  if(await taken())fail(409,'هالإيميل إلو حساب. ادخل فيه.');
  await issue({name,username:handle,password_hash:await hashPassword(pw,pepper()),lang},lang);
  return json({ok:true,minutes:CODE_MINUTES},201);
 }
 if(path==='account/resend'){
  await throttle('signup-ip:'+ip,10,'محاولات كتير من هالاتصال. جرّب بعد 15 دقيقة.');
  await throttle('signup-mail:'+await digest(email),4,'بعتنا كذا رمز لهالإيميل. جرّب بعد 15 دقيقة.');
  const pending=await one("SELECT payload FROM email_codes WHERE email=? AND purpose='signup'",email);
  if(!pending)fail(404,'سجّل من جديد.');
  const payload=JSON.parse(pending!.payload);
  await issue(payload,payload.lang||'ar');
  return json({ok:true,minutes:CODE_MINUTES});
 }
 // account/verify
 await throttle('verify-ip:'+ip,30,'محاولات كتير من هالاتصال. جرّب بعد 15 دقيقة.');
 const code=typeof body.code==='string'?body.code.replace(/\D/g,''):'';
 if(code.length!==6)fail(400,'اكتب الرمز من 6 أرقام');
 const pending=await one("SELECT * FROM email_codes WHERE email=? AND purpose='signup'",email);
 if(!pending||Number(pending.expires_at)<Date.now())fail(410,'انتهت صلاحية الرمز. اطلب رمز جديد.');
 if(Number(pending!.attempts)>=CODE_TRIES)fail(429,'غلطت بالرمز كذا مرة. اطلب رمز جديد.');
 if(pending!.code_hash!==await digest(code+':'+email)){
  await q("UPDATE email_codes SET attempts=attempts+1 WHERE email=? AND purpose='signup'",email).run();
  fail(400,'الرمز مش صحيح');
 }
 if(await taken())fail(409,'هالإيميل إلو حساب. ادخل فيه.');
 const payload=JSON.parse(pending!.payload);
 const uid=id(),stamp=now();
 const handle=typeof payload.username==='string'&&payload.username&&!await one('SELECT id FROM users WHERE username=?',payload.username)?payload.username:'m-'+uid.slice(0,13);
 await db.batch([
  q("INSERT INTO users (id,mosque_id,name,username,password_hash,role,active,created_at) VALUES (?,NULL,?,?,?,?,1,?)",uid,payload.name,handle,payload.password_hash,MEMBER_ROLE,stamp),
  q('INSERT INTO member_accounts (user_id,email,lang,created_at) VALUES (?,?,?,?)',uid,email,payload.lang||'ar',stamp),
  q("DELETE FROM email_codes WHERE email=? AND purpose='signup'",email),
 ]);
 const cookie=await startSession(uid);
 return json({ok:true},201,{'Set-Cookie':cookie});
}

/** The personal worship log, for any signed-in account. */
export async function personalData(ctx:Row):Promise<Response>{
 const {user,method,body,fail,json,one,q}=ctx;
 if(method==='GET'){
  const r=await one('SELECT data,updated_at FROM personal_data WHERE user_id=?',user.id);
  return json({data:r?JSON.parse(r.data):null,updated_at:r?Number(r.updated_at):0});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 const data=body.data;
 if(!data||typeof data!=='object'||Array.isArray(data)||data.v!==1)fail(400,'سجلّ غير صالح');
 const raw=JSON.stringify(data);
 if(raw.length>DATA_LIMIT)fail(413,'السجلّ كبير كتير');
 const at=Date.now();
 await q('INSERT INTO personal_data (user_id,data,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at',user.id,raw,at).run();
 return json({ok:true,updated_at:at});
}

/** Everything a member account may do once signed in. */
export async function memberRoutes(ctx:Row):Promise<Response>{
 const {user,path,method,body,fail,json,one,q,db,throttle,hashPassword,verifyPassword,pepper}=ctx;
 if(path==='account/me'&&method==='GET'){
  const m=await one('SELECT email,lang FROM member_accounts WHERE user_id=?',user.id);
  return json({email:m?.email||'',lang:m?.lang||'ar'});
 }
 if(path==='account/password'&&method==='POST'){
  await throttle('password:'+user.id,10);
  const old=typeof body.current_password==='string'?body.current_password:'';
  const next=memberPassword(body.new_password,fail);
  const existing=await one('SELECT password_hash FROM users WHERE id=?',user.id);
  if(!await verifyPassword(old,existing!.password_hash,pepper()))fail(400,'كلمة السر الحالية غلط');
  await q('UPDATE users SET password_hash=? WHERE id=?',await hashPassword(next,pepper()),user.id).run();
  return json({ok:true});
 }
 if(path==='account/name'&&method==='POST'){
  const name=typeof body.name==='string'?body.name.trim():'';
  if(!name||name.length>60)fail(400,'اكتب اسمك');
  await q('UPDATE users SET name=? WHERE id=?',name,user.id).run();
  return json({ok:true});
 }
 if(path==='account/delete'&&method==='POST'){
  const existing=await one('SELECT password_hash FROM users WHERE id=?',user.id);
  await throttle('password:'+user.id,10);
  if(!await verifyPassword(typeof body.password==='string'?body.password:'',existing!.password_hash,pepper()))fail(400,'كلمة السر غلط');
  await db.batch([
   q('DELETE FROM personal_data WHERE user_id=?',user.id),
   q('DELETE FROM member_accounts WHERE user_id=?',user.id),
   q('DELETE FROM sessions WHERE user_id=?',user.id),
   q("UPDATE users SET name='حساب محذوف',username=?,password_hash='!',active=0,cancelled_at=? WHERE id=?",'deleted-'+user.id,new Date().toISOString(),user.id),
  ]);
  return json({ok:true});
 }
 fail(403,'هالحساب شخصي، ما إلو صفحات المسجد');
 throw new Error('unreachable');
}
