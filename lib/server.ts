import {WEEKLY_SCORES,weeklyPoints} from './weekly-points';
import {CONTROL_KEY,SERVICES,emptyControls,effective,enabled,serviceForRoute,type ServiceConfig} from './service-controls';
import {profileKey,parseProfile,normalizeProfile,emptyProfile} from './user-profile';
import {GRANTS_KEY,GRANTS_WRITES,applyGrants,parseGrants,validGrants} from './access-grants';
import {parseMemoryUpdates,memoryStatement,checkedMemoryBatch,circleKind} from './memory-updates';
import {parseInitialMemory,type InitialMemory} from './initial-memory';
import {studentCertificates} from './student-certificates';
import {supervisionReport} from './supervision-report';
import {beirutStart,individualRecitation} from './individual-recitation';
import {circleTimetable,phaseTimetable,registrationForms} from './mosque-records';
import {masjidiLinks} from './masjidi-links';
import {studentInvites,joinWithInvite} from './student-invites';
import {sealStudentPassword,openStudentPassword} from './credential-vault';
import {circleSession} from './circle-sessions';
import {staffStudent} from './staff-student';
import { defaultRuntime, type SirajRuntime } from './server-runtime';
import { digest, equal, hashPassword, verifyPassword, token } from './auth-crypto';
import { communityFeed } from './community-server';
import {scheduledCircleDay,validateSchedule,WEEKDAYS} from './circle-window';
import { addDays,beirutDay } from './islamic-calendar';
import { SURAHS, normalizeRanges } from './quran';
import {notificationSince} from './notification-policy';
import {rankFor} from './student-ranks';
import { ENTITY_KINDS } from './entity-kinds';
import {MEMBER_ROLE,emailAddress,memberPublicRoutes,memberRoutes,personalData} from './member-accounts';
type Row = Record<string, any>;
type User = {id:string;mosque_id:string|null;name:string;username:string;role:string;staff_gender?:"female"|"male";active:number;student_id:string|null;created_at:string;platform_partner?:boolean};
class APIError extends Error { constructor(public status:number,message:string){super(message);} }
function fail(status:number,message:string):never{throw new APIError(status,message)}
const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
/** First English name, letters only, e.g. "Ahmad" from "ahmad khaizaran" (falls back to "Siraj"). */
function firstName(name:string){const f=(name||'').trim().split(/\s+/)[0].replace(/[^A-Za-z]/g,'').slice(0,12);return f?f[0].toUpperCase()+f.slice(1).toLowerCase():'Siraj'}
const digits=(n:number)=>{const v=crypto.getRandomValues(new Uint32Array(1))[0];return String(10**(n-1)+v%(9*10**(n-1)))};
/** An easy password: the person's first name and four random digits, e.g. Ahmad4821. */
function friendlyPassword(name:string){return firstName(name)+digits(4)}
const studentPassword=friendlyPassword;
/** A short sign-in name: role prefix, first name and two digits, e.g. edu.ahmad28 (three digits once two run out). */
async function shortLogin(prefix:string,name:string,taken:(login:string)=>Promise<boolean>){
 const base=prefix+firstName(name).toLowerCase();
 for(let attempt=0;attempt<80;attempt++){const login=base+digits(attempt<50?2:3);if(!await taken(login))return login}
 return '';
}
const SESSION_SECONDS=365*24*60*60;

const publicUser=(u:Row):User=>({id:u.id,mosque_id:u.mosque_id,name:u.name,username:u.role==='student'&&u.student_number&&/^srg-/i.test(u.username||'')?'SRG-'+u.student_number:u.username,role:u.role,staff_gender:u.staff_gender??undefined,active:u.active,created_at:u.created_at,student_id:u.student_id||null,...(u.role==='platform_supervisor'&&u.platform_partner?{platform_partner:true}:{})});
function text(v:unknown,label:string,max=150,required=true){if(v==null&&!required)return '';if(typeof v!=='string'||(required&&!v.trim())||v.length>max)fail(400,`تحقّق من ${label}`);return (v as string).trim();}
function entityKind(v:unknown){if(typeof v!=='string'||!Object.prototype.hasOwnProperty.call(ENTITY_KINDS,v))fail(400,'اختر نوع الجهة التعليمية');return v as string;}
function date(v:unknown){const s=text(v,'التاريخ',10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(new Date(s).getTime())||new Date(s).toISOString().slice(0,10)!==s)fail(400,'التاريخ غير صالح');return s;}
function username(v:unknown){const s=text(v,'اسم المستخدم',40).toLowerCase();if(!/^[a-z0-9_.-]{3,40}$/.test(s))fail(400,'اسم المستخدم: 3 إلى 40 حرفًا إنكليزيًا أو رقمًا أو _ . -');return s;}
function loginPassword(v:unknown){if(typeof v!=='string'||!v.length||v.length>128)fail(400,'تحقّق من كلمة السر');return v;}
function password(v:unknown){if(typeof v!=='string'||v.length<8||v.length>128)fail(400,'كلمة المرور يجب أن تتكوّن من 8 أحرف على الأقل');return v as string;}
function sessionCookie(req:Request,value:string,maxAge=2592000){const secure=new URL(req.url).protocol==='https:';return `${secure?'__Host-siraj_session':'siraj_session'}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure?'; Secure':''}`;}
function cookieToken(req:Request){return req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-siraj_session=')||s.startsWith('siraj_session='))?.split('=')[1]||'';}
const LOGIN_FAILURE_LIMIT=5;
const LOGIN_LOCK_MS=60*60*1000;
const loginAttemptsKey=(userId:string)=>'login-fail:user:'+userId;
const loginLockMessage='محاولات كثيرة. لا يمكنك تسجيل الدخول الآن. حاول مجددًا بعد انتهاء مهلة الساعة، أو تواصل مع المشرف الأساسي في جهتك للمساعدة.\nToo many requests. You cannot log in now. Try again after the one-hour lock ends, or contact your organization’s primary supervisor for help.';
export async function handle(req:Request,runtime?:SirajRuntime){
 let refreshedCookie:string|undefined;
 let issuedSessionAge=2592000;
 const json=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(refreshedCookie?{'Set-Cookie':refreshedCookie}:{}),...headers}});
 try{
  const env=runtime||await defaultRuntime();
  if(!env.DB)fail(503,'قاعدة البيانات غير متاحة حاليًا');
  const db=env.DB!.withSession('first-primary');
  const q=(sql:string,...args:any[])=>db.prepare(sql).bind(...args);
  const rows=async(sql:string,...args:any[])=>((await q(sql,...args).all<Row>()).results||[]);
  const one=(sql:string,...args:any[])=>q(sql,...args).first<Row>();
  const path=new URL(req.url).pathname.replace(/^\/api\//,'');
  const method=req.method;
  const bodyLimit=path==='circle-lesson-pdf'?4250000:450000;
  const write=!['GET','HEAD'].includes(method);
  if(write){
   const origin=req.headers.get('origin');
   if(!origin||origin!==new URL(req.url).origin)fail(403,'الطلب غير مسموح من هذا المصدر');
   if(!req.headers.get('content-type')?.includes('application/json'))fail(415,'صيغة الطلب غير صالحة');
   const length=Number(req.headers.get('content-length')||0);if(length>bodyLimit)fail(413,'حجم الطلب كبير جدًا');
  }
  let body:Row={};
  if(write){const raw=await req.text();if(raw.length>bodyLimit)fail(413,'حجم الطلب كبير جدًا');try{body=JSON.parse(raw)}catch{fail(400,'تعذّر قراءة الطلب')}if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'طلب غير صالح');}
  const initialized=async()=>!!await one("SELECT key FROM settings WHERE key='initialized'");
  const pepper=()=>env.SIRAJ_PASSWORD_PEPPER||fail(503,'إعداد تسجيل الدخول غير مكتمل');
  const throttle=async(key:string,max:number,message='محاولات كثيرة. حاول مجددًا بعد 15 دقيقة.')=>{
   const timestamp=Date.now(),expires=timestamp+15*60*1000;
   await q('INSERT INTO auth_attempts (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN auth_attempts.expires_at<? THEN 1 ELSE auth_attempts.count+1 END, expires_at=CASE WHEN auth_attempts.expires_at<? THEN ? ELSE auth_attempts.expires_at END',key,expires,timestamp,timestamp,expires).run();
   const a=await one('SELECT count FROM auth_attempts WHERE key=?',key);if(Number(a?.count)>max)fail(429,message);
  };
  const newSession=async(userId:string,loginMosque?:string)=>{const account=await one('SELECT role FROM users WHERE id=?',userId);issuedSessionAge=account?.role==='student'?SESSION_SECONDS:2592000;const t=token();const session=q('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)',await digest(t),userId,Date.now()+issuedSessionAge*1000);if(loginMosque)await db.batch([session,q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',id(),loginMosque,userId,'auth:successful-login',now())]);else await session.run();return t;};
  const current=async()=>{
   const t=cookieToken(req);if(!t)return null;const hash=await digest(t);
   const u=await one('SELECT u.*,(SELECT value FROM settings WHERE key=\'staff-gender:\'||u.id) AS staff_gender,(SELECT value FROM settings WHERE key=\'platform-partner:\'||u.id) AS platform_partner,n.number AS student_number,s.expires_at AS session_expires FROM users u JOIN sessions s ON s.user_id=u.id LEFT JOIN student_codes n ON n.student_id=u.student_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1 AND u.cancelled_at IS NULL AND (u.mosque_id IS NULL OR EXISTS (SELECT 1 FROM mosques m WHERE m.id=u.mosque_id AND m.cancelled_at IS NULL))',hash,Date.now());
   if(!u)return null;
   if(u.role==='student'&&u.session_expires-Date.now()<30*24*60*60*1000){await q('UPDATE sessions SET expires_at=? WHERE token_hash=?',Date.now()+SESSION_SECONDS*1000,hash).run();refreshedCookie=sessionCookie(req,t,SESSION_SECONDS);}
   return publicUser(u);
  };
  if(path==='auth/status'&&method==='GET')return json({initialized:await initialized(),user:await current()});
  if(path==='auth/setup'&&method==='POST'){
   await throttle('setup:'+await digest(req.headers.get('cf-connecting-ip')||'local'),12);
   if(await initialized())fail(409,'تم إعداد المنصّة مسبقًا. سجّل الدخول إلى حسابك.');
   if(!env.SIRAJ_SETUP_TOKEN_HASH||!equal(await digest(text(body.setup_key,'رابط التفعيل',128)),env.SIRAJ_SETUP_TOKEN_HASH))fail(403,'افتح رابط إعداد المدير الخاص بك');
   const name=text(body.name,'الاسم'),login=username(body.username),hashed=await hashPassword(password(body.password),pepper());
   const uid=id(),mid=id(),stamp=now();
   await db.batch([
    q("INSERT INTO settings (key,value) VALUES ('initialized',?)",stamp),
    q('INSERT INTO mosques (id,name,city,created_at) VALUES (?,?,?,?)',mid,'مسجد الزيتونة','صيدا، لبنان',stamp),
    q("INSERT INTO users (id,name,username,password_hash,role,mosque_id,active,created_at) VALUES (?,?,?,?,'admin',NULL,1,?)",uid,name,login,hashed,stamp),
    q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',id(),mid,uid,'جُهّزت المنصّة وأُضيف أول مسجد',stamp)
   ]);
   const t=await newSession(uid);return json({ok:true},201,{'Set-Cookie':sessionCookie(req,t,issuedSessionAge)});
  }
  if(path==='auth/login'&&method==='POST'){
   const byEmail=typeof body.username==='string'&&body.username.includes('@');
   const login=byEmail?emailAddress(body.username,fail):username(body.username),pw=loginPassword(body.password);
   await throttle('ip:'+await digest(req.headers.get('cf-connecting-ip')||'local'),45,
    'محاولات كثيرة من هذا الاتصال. حاول مجددًا بعد ١٥ دقيقة.\nToo many requests from this connection. Please try again in 15 minutes.');
   const canonical=/^srg-([1-9]\d*)$/.exec(login);
   // Existing accounts retain their passwords; both their old login and the new compact code work.
   const u=canonical?await one('SELECT u.* FROM users u JOIN student_codes n ON n.student_id=u.student_id WHERE n.number=? AND u.role=\'student\'',Number(canonical[1])):byEmail?await one('SELECT u.* FROM users u JOIN member_accounts m ON m.user_id=u.id WHERE m.email=? AND u.role=?',login,MEMBER_ROLE):await one('SELECT * FROM users WHERE username=?',login);
   const attemptKey=u?loginAttemptsKey(u.id):'login-fail:unknown:'+await digest(login);
   const getLock=()=>one('SELECT expires_at FROM auth_attempts WHERE key=? AND count>=? AND expires_at>?',attemptKey,LOGIN_FAILURE_LIMIT,Date.now());
   const locked=(expiresAt:number)=>json({error:loginLockMessage},429,{'Retry-After':String(Math.max(1,Math.ceil((expiresAt-Date.now())/1000)))});
   const lock=await getLock();
   if(lock)return locked(Number(lock.expires_at));
   const dummy='v1$000000000000000000000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';
   let valid=await verifyPassword(pw,u?.password_hash||dummy,pepper());
   // Imported hashes keep their existing pepper private on the original host.
   // Only explicitly imported, unchanged hashes may verify once with that host.
   // A successful login upgrades the hash locally; password resets disable this
   // path automatically because the imported hash no longer matches.
   if(!valid&&u?.active&&!u.cancelled_at&&env.SIRAJ_LEGACY_AUTH_URL){
    const imported=await one('SELECT value FROM settings WHERE key=?','migration:legacy-password:'+u.id);
    if(imported?.value===u.password_hash){
     const legacy=new URL('/api/auth/login',env.SIRAJ_LEGACY_AUTH_URL);
     try{
      const response=await fetch(legacy,{method:'POST',headers:{'Content-Type':'application/json','Origin':legacy.origin},body:JSON.stringify({username:login,password:pw}),redirect:'error',signal:AbortSignal.timeout(12000)});
      if(response.status!==401){
       if(response.status!==200||response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(503,'تعذّر التحقق من الحساب المنقول. حاول مجددًا بعد قليل.');
       const confirmation:unknown=await response.json();
       if(!confirmation||typeof confirmation!=='object'||Array.isArray(confirmation)||(confirmation as {ok?:unknown}).ok!==true)fail(503,'تعذّر التحقق من الحساب المنقول. حاول مجددًا بعد قليل.');
       const upgradedHash=await hashPassword(pw,pepper());
       const [upgrade]=await db.batch([
        q('UPDATE users SET password_hash=? WHERE id=? AND password_hash=? AND active=1 AND cancelled_at IS NULL',upgradedHash,u.id,u.password_hash),
        q('DELETE FROM settings WHERE key=? AND value=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND password_hash=?)','migration:legacy-password:'+u.id,u.password_hash,u.id,upgradedHash),
       ]);
       valid=Number(upgrade.meta.changes)===1;
      }
     }catch{fail(503,'تعذّر التحقق من الحساب المنقول. حاول مجددًا بعد قليل.');}
    }
   }
   if(!u||!valid||!u.active||u.cancelled_at||(u.mosque_id&&!await one('SELECT id FROM mosques WHERE id=? AND cancelled_at IS NULL',u.mosque_id))){
    const stamp=Date.now();
    const attempt=await one(`INSERT INTO auth_attempts (key,count,expires_at) VALUES (?,1,?)
     ON CONFLICT(key) DO UPDATE SET
      count=CASE WHEN auth_attempts.expires_at<=? THEN 1 ELSE auth_attempts.count+1 END,
      expires_at=CASE WHEN auth_attempts.expires_at<=? OR auth_attempts.count=? THEN excluded.expires_at ELSE auth_attempts.expires_at END
     WHERE auth_attempts.expires_at<=? OR auth_attempts.count<?
     RETURNING count,expires_at`,attemptKey,stamp+LOGIN_LOCK_MS,stamp,stamp,LOGIN_FAILURE_LIMIT-1,stamp,LOGIN_FAILURE_LIMIT);
    if(!attempt||Number(attempt.count)>=LOGIN_FAILURE_LIMIT){
     const expiry=attempt??await getLock();
     if(expiry)return locked(Number(expiry.expires_at));
    }
    fail(401,'اسم المستخدم أو كلمة السر غير صحيح');
   }
   // A correct password clears earlier failures, but cannot clear a lock set by another request.
   await q('DELETE FROM auth_attempts WHERE key=? AND (count<? OR expires_at<=?)',attemptKey,LOGIN_FAILURE_LIMIT,Date.now()).run();
   const concurrentLock=await getLock();
   if(concurrentLock)return locked(Number(concurrentLock.expires_at));
   const t=await newSession(u.id,u.mosque_id||undefined);return json({ok:true},200,{'Set-Cookie':sessionCookie(req,t,issuedSessionAge)});
  }
  if(path==='auth/logout'&&method==='POST'){const t=cookieToken(req);if(t)await q('DELETE FROM sessions WHERE token_hash=?',await digest(t)).run();return json({ok:true},200,{'Set-Cookie':sessionCookie(req,'',0)});}
  {const r=await memberPublicRoutes({req,path,method,body,fail,json,one,q,db,throttle,digest,id,now,hashPassword,pepper,env,startSession:async(uid:string)=>{const t=await newSession(uid);return sessionCookie(req,t,issuedSessionAge)}});if(r)return r;}
  if(path==='join')return await joinWithInvite({req,body,method,fail,json,one,q,db,throttle,digest,id,now,beirutDay,hashPassword,pepper,sealStudentPassword,studentPassword,shortLogin});
  const u=await current();if(!u)fail(401,'يرجى تسجيل الدخول');
  const user=u!;
  if(path==='account/data')return await personalData({user,method,body,fail,json,one,q});
  if(user.role===MEMBER_ROLE)return await memberRoutes({user,path,method,body,fail,json,one,q,db,throttle,hashPassword,verifyPassword,pepper});
  // A platform partner is a platform supervisor whom the owner gave all of the owner's powers. Only the owner
  // (role admin) names or removes partners, and nobody can delete the owner's account.
  const realOwner=user.role==='admin',isPartner=user.role==='platform_supervisor'&&user.platform_partner===true;
  if(user.role==='platform_supervisor'&&user.mosque_id&&req.headers.get('x-siraj-workspace')==='home'){(user as Row).platform_role='platform_supervisor';(user as Row).role='primary'}

  // Deleted team accounts can be restored for 30 days. After that the account is anonymised, not erased, so halaqat and ratings history stays.
  const RESTORE_DAYS=30,restoreCutoff=new Date(Date.now()-RESTORE_DAYS*864e5).toISOString();
  const purgeExpiredAccounts=async()=>{
   const last=await one('SELECT value FROM settings WHERE key=?','account-purge:last');
   if(last&&Date.now()-Number(last.value)<36e5)return;
   await q("INSERT INTO settings (key,value) VALUES ('account-purge:last',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",String(Date.now())).run();
   const expired=await rows("SELECT id FROM users WHERE cancelled_at IS NOT NULL AND cancelled_at<? AND role IN ('primary','supervisor','teacher','platform_supervisor') AND username NOT LIKE 'deleted-%'",restoreCutoff);
   for(const a of expired){const aid=String(a.id);await db.batch([
    q("UPDATE users SET name='حساب محذوف',english_name='',username=?,password_hash='!',phone='',active=0 WHERE id=? AND cancelled_at IS NOT NULL",'deleted-'+aid,aid),
    q('DELETE FROM sessions WHERE user_id=?',aid),
    q('DELETE FROM settings WHERE key IN (?,?,?,?)','staff-credential:'+aid,'staff-recovery:'+aid,'staff-gender:'+aid,'user-profile:'+aid)]);}
  };
  const isOwner=realOwner||isPartner,isAdmin=['admin','platform_supervisor'].includes(user.role),manager=isAdmin||user.role==='primary',isTeacher=user.role==='teacher',isStudent=user.role==='student';
  const controlRow=await one('SELECT value FROM settings WHERE key=?',CONTROL_KEY);
  const controls:ServiceConfig=controlRow?JSON.parse(controlRow.value):emptyControls();
  const grantsRow=await one('SELECT value FROM settings WHERE key=?',GRANTS_KEY);
  const grants=parseGrants(grantsRow?.value);
  const services=applyGrants(effective(controls,isAdmin?null:user.mosque_id,isStudent,user.role,user.id),grants,user.id);
  if(path==='service-status'&&method==='GET')return json({services});
  if(path==='access-grants'){
   if(!isOwner)fail(403,'صلاحيات الأشخاص متاحة لصاحب المنصة فقط');
   if(method==='GET')return json({grants,controls,version:grantsRow?.value||'',writes:GRANTS_WRITES,accounts:await rows('SELECT u.id,u.name,u.role,u.mosque_id,m.name AS mosque_name FROM users u LEFT JOIN mosques m ON m.id=u.mosque_id WHERE u.active=1 AND u.cancelled_at IS NULL AND u.id<>? ORDER BY u.name',user.id)});
   if(method!=='POST')fail(405,'طريقة غير متاحة');
   if(!GRANTS_WRITES)fail(403,'حفظ الصلاحيات الفردية بانتظار موافقتك على حفظها بقاعدة البيانات.');
   if(!validGrants(body.grants))fail(400,'صلاحيات غير صالحة');
   if(typeof body.version!=='string')fail(400,'أعد تحميل الصلاحيات');
   for(const uid of Object.keys(body.grants.users))if(!await one('SELECT id FROM users WHERE id=?',uid))fail(400,'الحساب غير موجود');
   const value=JSON.stringify(body.grants);
   const result=body.version?await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,GRANTS_KEY,body.version).run():await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',GRANTS_KEY,value).run();
   if(result.meta.changes!==1)fail(409,'تغيّرت الصلاحيات من جلسة أخرى. أعد تحميلها ثم عدّلها.');
   await q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,NULL,?,?,?)',id(),user.id,'تحديث صلاحيات الأشخاص',now()).run();
   return json({ok:true,version:value});
  }
  if(path==='service-controls'){
   if(!isOwner)fail(403,'لوحة التحكم متاحة لصاحب المنصة فقط');
   if(method==='GET')return json({config:controls,version:controlRow?.value||'',accounts:await rows('SELECT id,name,role,mosque_id FROM users WHERE active=1 AND cancelled_at IS NULL AND mosque_id IS NOT NULL ORDER BY name')});
   if(method!=='POST')fail(405,'طريقة غير متاحة');
   const c=body.config,keys=new Set<string>(SERVICES.map(s=>s[0]));
   const flags=(v:any)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>keys.has(k)&&typeof x==='boolean');
   if(!c||!flags(c.global)||(c.institutionDefaults!==undefined&&!flags(c.institutionDefaults))||!c.mosques||typeof c.mosques!=='object'||Array.isArray(c.mosques)||Object.keys(c).some(k=>!['global','institutionDefaults','mosques'].includes(k)))fail(400,'إعدادات الخدمات غير صالحة');
   for(const [mid,v] of Object.entries(c.mosques) as [string,any][]){
    if(!await one('SELECT id FROM mosques WHERE id=?',mid))fail(400,'الجهة غير موجودة');
    if(!v||!flags(v.all)||!flags(v.students)||Object.keys(v).some(k=>!['all','students','roles','users'].includes(k)))fail(400,'نطاق تحكم غير صالح');
    for(const field of ['roles','users'])if(v[field]!==undefined){
     if(!v[field]||typeof v[field]!=='object'||Array.isArray(v[field]))fail(400,'نطاق غير صالح');
     for(const [key,f] of Object.entries(v[field])){if(!flags(f))fail(400,'مفاتيح غير صالحة');if(field==='roles'&&!['primary','supervisor','teacher','student'].includes(key))fail(400,'صفة غير صالحة');if(field==='users'&&!controls.mosques[mid]?.users?.[key]&&!await one('SELECT id FROM users WHERE id=? AND mosque_id=?',key,mid))fail(400,'الحساب خارج الجهة');}
    }
   }
   if(typeof body.version!=='string')fail(400,'أعد تحميل الإعدادات');
   const value=JSON.stringify(c);
   const result=body.version?await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,CONTROL_KEY,body.version).run():await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',CONTROL_KEY,value).run();
   if(result.meta.changes!==1)fail(409,'تغيّرت الإعدادات من جلسة أخرى. أعد تحميلها ثم عدّلها.');
   await q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,NULL,?,?,?)',id(),user.id,'تحديث لوحة التحكم بالخدمات',now()).run();
   return json({ok:true,version:value});
  }
  const service=serviceForRoute(path);
  if(service&&services[service]===false)fail(403,'هذه الخدمة موقوفة من إدارة المنصة');
  if((path==='circle-session'||path==='circle-weekly-report'||path==='circle-lesson-pdf')&&services.learning===false)fail(403,'خدمة الحفظ والتقييم موقوفة');
  if(path==='calendar'&&method==='GET')return json(await communityFeed(db,user));
  if(isStudent&&path==='export')fail(403,'تصدير بيانات الجهة متاح لإدارتها فقط');
  if(isTeacher&&write&&['students','memorization','memorization-batch','assessments','attendance','progress','staff-credentials'].includes(path))fail(403,'حساب المدرّس للعرض؛ تسجيل الحفظ والعلامات متاح من لقاء الحلقة في موعده فقط');
  // Students may only confirm or excuse individual recitation appointments; the handler limits them to action 'respond'.
  if(isStudent&&write&&!['calendar/seen','individual-recitation','auth/password','auth/username'].includes(path))fail(403,'حساب الطالب للعرض فقط');
  if(isAdmin&&!(path==='circles'&&method==='POST')&&['students','circles','attendance','progress','export','student-profile','memorization','assessments','student-account','motivation','circle-session','circle-enrollments','circle-schedule','circle-lesson','circle-weekly-report','circle-lesson-pdf'].includes(path))fail(403,'المتابعة التعليمية من صلاحيات إدارة المسجد أو المركز ومدرّسيه');
  const scope=(mosque:unknown)=>{const mid=text(mosque,'المسجد',80);if(!isAdmin&&mid!==user.mosque_id)fail(403,'ليس لديك صلاحية الوصول إلى هذا المسجد أو المركز');return mid;};
  const mosqueExists=async(mid:string)=>{if(!await one('SELECT id FROM mosques WHERE id=? AND cancelled_at IS NULL',mid))fail(404,'المسجد أو المركز غير موجود');};
  const circleAccess=async(cid:string,mid:string)=>{const c=await one("SELECT * FROM circles WHERE id=? AND mosque_id=? AND status='active'",cid,mid);if(!c)fail(404,'الحلقة غير موجودة في هذا المسجد أو المركز');if(isTeacher&&c!.teacher_id!==user.id)fail(403,'هذه الحلقة غير مسندة إليك');return c!;};
  const studentAccess=async(sid:string,mid:string)=>{if(isStudent&&sid!==user.student_id)fail(403,'يمكنك عرض ملفّك فقط');const s=await one("SELECT * FROM students WHERE id=? AND mosque_id=? AND status!='deleted'",sid,mid);if(!s)fail(404,'الطالب غير موجود في هذا المسجد أو المركز');if(isTeacher&&!await one("SELECT c.id FROM circles c WHERE c.mosque_id=? AND c.teacher_id=? AND c.status='active' AND (c.id=? OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=c.id AND ce.student_id=?))",mid,user.id,s!.circle_id,sid))fail(403,'الطالب غير مسند إلى حلقتك');return s!;};
  const audit=(mid:string|null,message:string)=>q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',id(),mid,user.id,message,now());
  const params=new URL(req.url).searchParams;
  if(path==='rank-ups'){
   // Read-only: students whose current rank has no certificate yet, so staff can hand one over.
   if(method!=='GET')fail(405,'طريقة غير متاحة');
   if(!['primary','supervisor','teacher'].includes(user.role))fail(403,'متاحة لفريق التعليم فقط');
   const mid=scope(params.get('mosque'));await mosqueExists(mid);
   if(services.certificates===false||services.competition===false)return json({items:[],can_grant:false});
   const own=isTeacher?" AND EXISTS (SELECT 1 FROM circles tc WHERE tc.mosque_id=s.mosque_id AND tc.teacher_id=? AND tc.status='active' AND (tc.id=s.circle_id OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=tc.id AND ce.student_id=s.id)))":'';
   const list=await rows("SELECT s.id,s.name,COALESCE((SELECT SUM(points) FROM "+WEEKLY_SCORES+" fair WHERE fair.student_id=s.id),0) AS points FROM students s WHERE s.mosque_id=? AND s.status='active'"+own+" LIMIT 1000",...(isTeacher?[mid,user.id]:[mid]));
   const granted=new Set((await rows("SELECT key FROM settings WHERE key LIKE 'student-certificate:%'")).map((r:Row)=>String(r.key).slice('student-certificate:'.length)));
   const items=list.map((s:Row)=>({id:s.id,name:s.name,points:Math.round(Number(s.points)*100)/100,index:Math.min(6,Math.floor(Math.max(0,Number(s.points))/35))})).filter((s:Row)=>s.index>=1&&!granted.has(s.id+':'+s.index)).sort((a:Row,b:Row)=>b.index-a.index||String(a.name).localeCompare(String(b.name),'ar'));
   return json({items,can_grant:['primary','supervisor'].includes(user.role)});
  }
  if(path==='student-certificates')return await studentCertificates({user,method,body,params,scope,studentAccess,mosqueExists,rows,one,q,fail,json,audit});
  if(path==='supervision-report')return await supervisionReport({user,params,method,scope,mosqueExists,rows,one,date,beirutDay,services,fail,json});
  if(path==='staff-student')return await staffStudent({user,body,params,method,fail,json,scope,mosqueExists,rows,one,q,db,audit,id,now,beirutDay});
  if(path==='individual-recitation')return await individualRecitation({db,user,body,params,method,fail,json,mosqueExists,text});
  if(path==='masjidi-links')return await masjidiLinks({user,body,method,fail,json,mosqueExists,rows,one,q,db,audit,text});
  if(path==='timetable-phases')return await phaseTimetable({user,body,params,method,fail,json,scope,mosqueExists,one,q,audit});
  if(path==='circle-timetable')return await circleTimetable({user,body,params,method,fail,json,scope,mosqueExists,circleAccess,one,q,audit});
  if(path==='registration-forms')return await registrationForms({user,body,params,method,fail,json,scope,mosqueExists,rows,q,audit,id});
  if(path==='student-invites')return await studentInvites({user,body,params,method,fail,json,scope,mosqueExists,rows,one,q,audit,throttle,token,digest});
  if(path==='student-credentials'&&['GET','POST'].includes(method)){
   if(!isOwner)fail(403,'حسابات طلاب جميع الجهات من صلاحيات صاحب المنصّة فقط');
   if(method==='GET')return json({accounts:await rows("SELECT u.id,u.student_id,u.username,s.name,s.contact_mode,m.name AS mosque_name,m.id AS mosque_id,CASE WHEN v.key IS NULL THEN 0 ELSE 1 END AS recoverable FROM users u JOIN students s ON s.id=u.student_id JOIN mosques m ON m.id=u.mosque_id LEFT JOIN settings v ON v.key='student-credential:'||u.student_id WHERE u.role='student' AND u.cancelled_at IS NULL AND s.status!='deleted' AND m.cancelled_at IS NULL ORDER BY m.name,s.name")});
   await throttle('student-recovery:'+user.id,30);
   const account=await one("SELECT u.username,u.password_hash,u.student_id,s.name,s.contact_mode,u.mosque_id FROM users u JOIN students s ON s.id=u.student_id JOIN mosques m ON m.id=u.mosque_id WHERE u.id=? AND u.role='student' AND u.cancelled_at IS NULL AND s.status!='deleted' AND m.cancelled_at IS NULL",text(body.id,'الحساب',80));
   if(!account)fail(404,'حساب الطالب غير موجود');
   const saved=await one('SELECT value FROM settings WHERE key=?','student-credential:'+account.student_id);
   if(!saved)fail(409,'كلمة السر القديمة لم تُحفظ للاسترجاع. يستطيع المشرف الأساسي تجديدها من ملف الطالب دون فقدان سجله.');
   let secret='';try{secret=await openStudentPassword(account.student_id,account.password_hash,saved.value,pepper())}catch{fail(409,'تعذّر استرجاع كلمة السر المحفوظة؛ راجع المشرف الأساسي لتجديدها.');}
   await audit(account.mosque_id,'استرجع صاحب المنصّة بيانات دخول الطالب '+account.name).run();
   return json({credentials:{name:account.name,username:account.username.toUpperCase(),password:secret,contact_mode:account.contact_mode}});
  }
  if(path==='staff-credentials'&&method==='POST'){
   if(!isOwner&&!['primary','supervisor'].includes(user.role))fail(403,'استرجاع حسابات الفريق متاح لصاحب المنصّة وفريق تعليم الجهة');
   await throttle('staff-recovery:'+user.id,30);
   const target=await one("SELECT id,name,username,password_hash,role,mosque_id,active FROM users WHERE id=? AND cancelled_at IS NULL",text(body.id,'الحساب',80));
   if(!target||!['primary','supervisor','teacher','platform_supervisor'].includes(target.role)||!target.active)fail(404,'الحساب غير متاح للاسترجاع');
   if(!isOwner&&(!target.mosque_id||target.mosque_id!==user.mosque_id||!['primary','supervisor','teacher'].includes(target.role)))fail(403,'يمكنك استرجاع حسابات فريق التعليم في جهتك فقط');
   if(target.mosque_id)await mosqueExists(target.mosque_id);
   const saved=await one('SELECT value FROM settings WHERE key=?','staff-credential:'+target.id);
   if(!saved)fail(409,'الحساب قديم؛ عيّن كلمة سر جديدة واحفظها مرة واحدة لتفعيل نسخ بيانات الدخول');
   let secret='';try{secret=await openStudentPassword('staff:'+target.id,target.password_hash,saved.value,pepper())}catch{fail(409,'تغيّرت كلمة السر؛ جدّدها واحفظها مرة واحدة لتفعيل النسخ')}
   await audit(target.mosque_id,'استُرجعت بيانات دخول حساب الفريق '+target.name).run();
   return json({kind:target.role==='platform_supervisor'?'platform':'staff',credentials:{name:target.name,username:target.username,password:secret}});
  }
  if(path==='platform-users'&&['POST','PATCH'].includes(method)){
   if(!isOwner)fail(403,'إدارة فريق المنصّة من صلاحيات المدير فقط');
   if(method==='POST'&&body.partner_id){
    if(!realOwner)fail(403,'تسمية شريك بالمنصّة من صلاحيات صاحب المنصّة بس');
    const target=await one("SELECT id,name FROM users WHERE id=? AND role='platform_supervisor' AND cancelled_at IS NULL",text(body.partner_id,'الحساب',80));
    if(!target)fail(404,'مشرف المنصّة غير موجود');
    const on=body.partner===true;
    await db.batch([on?q("INSERT INTO settings (key,value) VALUES (?,'1') ON CONFLICT(key) DO UPDATE SET value='1'",'platform-partner:'+target.id):q('DELETE FROM settings WHERE key=?','platform-partner:'+target.id),q('DELETE FROM sessions WHERE user_id=?',target.id),audit(null,(on?'صار ':'ما عاد ')+target.name+' شريك بالمنصّة')]);
    return json({ok:true,partner:on});
   }
   if(method==='POST'&&body.promote_id){
    const target=await one("SELECT id,name,mosque_id FROM users WHERE id=? AND cancelled_at IS NULL AND role IN ('primary','supervisor','teacher')",text(body.promote_id,'الحساب',80));
    if(!target)fail(404,'الحساب غير متاح للإضافة لفريق المنصّة');
    await db.batch([q("UPDATE users SET role='platform_supervisor' WHERE id=?",target.id),q('DELETE FROM sessions WHERE user_id=?',target.id),audit(null,'أُضيف '+target.name+' إلى فريق المنصّة')]);
    return json({ok:true});
   }
   const automatic=method==='POST'&&(body.auto_credentials===true||!body.username||!body.password);
   const name=text(body.name,'الاسم'),phone=text(body.phone,'الهاتف',60,automatic);let login=automatic?'':username(body.username);
   if(/^srg-\d+$/.test(login))fail(400,'هذه الصيغة محجوزة للطلاب');
   const homeMosque=body.mosque_id?text(body.mosque_id,'المسجد',80):null;if(homeMosque)await mosqueExists(homeMosque);
   if(method==='POST'){
    const englishName=text(body.english_name,'الاسم بالإنجليزي',120,automatic);
    if(englishName&&!/^[A-Za-z][A-Za-z .'-]{1,119}$/.test(englishName))fail(400,'اكتب الاسم بالإنجليزي');
    const secret=automatic?friendlyPassword(englishName):password(body.password);
    if(automatic){login=await shortLogin('sj.',englishName,async l=>!!await one('SELECT id FROM users WHERE username=?',l));if(!login)fail(503,'تعذّر توليد اسم الدخول، حاول مجددًا')}
    const uid=id(),hashed=await hashPassword(secret,pepper());
    await db.batch([q("INSERT INTO users (id,name,english_name,username,password_hash,role,mosque_id,phone,active,created_at) VALUES (?,?,?,?,?,'platform_supervisor',?,?,1,?)",uid,name,englishName,login,hashed,homeMosque,phone,now()),q('INSERT INTO settings (key,value) VALUES (?,?)','staff-credential:'+uid,await sealStudentPassword('staff:'+uid,hashed,secret,pepper())),audit(null,'أُضيف مشرف منصّة '+name)]);
    return json({ok:true,id:uid,...(automatic?{credentials:{username:login,password:secret}}:{})},201);
   }
   const target=await one("SELECT id,(SELECT value FROM settings WHERE key='platform-partner:'||users.id) AS partner FROM users WHERE id=? AND role='platform_supervisor' AND cancelled_at IS NULL",text(body.id,'الحساب',80));
   if(!target)fail(404,'مشرف المنصّة غير موجود');
   if(target.partner&&!realOwner&&target.id!==user.id)fail(403,'تعديل حساب شريك المنصّة من صلاحيات صاحب المنصّة بس');
   const statements=[q('UPDATE users SET name=?,username=?,phone=?,active=?,mosque_id=? WHERE id=?',name,login,phone,body.active===0?0:1,homeMosque,target.id),q('DELETE FROM sessions WHERE user_id=?',target.id),audit(null,'حُدّث مشرف منصّة '+name)];
   if(body.password){const secret=password(body.password),hashed=await hashPassword(secret,pepper());statements.push(q('UPDATE users SET password_hash=? WHERE id=?',hashed,target.id),q('DELETE FROM auth_attempts WHERE key=?',loginAttemptsKey(target.id)),q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-credential:'+target.id,await sealStudentPassword('staff:'+target.id,hashed,secret,pepper())))}
   await db.batch(statements);return json({ok:true});
  }
  if(path==='user-profile'){
   if(!isOwner)fail(403,'الحسابات المميّزة متاحة لصاحب المنصة فقط');
   const uid=text(method==='GET'?params.get('id'):body.id,'الحساب',80);
   const target=await one('SELECT id,name FROM users WHERE id=? AND cancelled_at IS NULL',uid);
   if(!target)fail(404,'الحساب غير موجود');
   if(method==='GET'){const row=await one('SELECT value FROM settings WHERE key=?',profileKey(uid));return json({profile:parseProfile(row?.value)})}
   if(method!=='POST')fail(405,'طريقة غير متاحة');
   const profile=normalizeProfile(body.profile);
   if(emptyProfile(profile))await q('DELETE FROM settings WHERE key=?',profileKey(uid)).run();
   else await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',profileKey(uid),JSON.stringify(profile)).run();
   await audit(null,'تحديث حساب مميّز').run();
   return json({ok:true,profile});
  }
  if(path==='support/broadcast'&&method==='POST'){
   if(!isAdmin)fail(403,'التعميم من صلاحيات فريق المنصّة فقط');
   const content=text(body.message,'الرسالة',3000);await throttle('broadcast:'+user.id,20);
   const stamp=now();
   const result=await db.batch([q('INSERT INTO support_messages (mosque_id,sender_id,body,created_at) SELECT id,?,?,? FROM mosques WHERE cancelled_at IS NULL',user.id,'تعميم من إدارة المنصّة\n'+content,stamp),audit(null,'أُرسل تعميم إلى إدارات جميع الجهات')]);
   return json({ok:true,recipients:result[0].meta.changes,created_at:stamp},201);
  }
  if(path==='support/unread'&&method==='GET'){
   if(!['primary','supervisor'].includes(user.role))fail(403,'هذه التنبيهات لإدارة الجهة');
   const unread=await one("SELECT COUNT(*) AS count,MAX(sm.number) AS latest FROM support_messages sm JOIN users u ON u.id=sm.sender_id WHERE sm.mosque_id=? AND sm.created_at>? AND u.role IN ('admin','platform_supervisor') AND sm.number>COALESCE((SELECT last_number FROM support_reads WHERE user_id=? AND mosque_id=?),0)",user.mosque_id,notificationSince(user.created_at),user.id,user.mosque_id);
   return json(unread);
  }
  if(path==='administration/cancel'&&method==='POST'){
   // Deleting accounts: the platform owner, or the main supervisor of the mosque itself (not a platform supervisor acting inside a mosque).
   const realPrimary=user.role==='primary'&&!(user as Row).platform_role;
   if(body.kind==='mosque'){if(!isAdmin)fail(403,'حذف الجهات من صلاحيات إدارة المنصّة')}
   else if(!isOwner&&!realPrimary)fail(403,'حذف الحسابات من صلاحيات المشرف الأساسي للجهة بس');
   const targetId=text(body.id,'العنصر',80),kind=body.kind,action=body.action;
   if(!['account','mosque'].includes(kind)||!['cancel','restore'].includes(action))fail(400,'عملية غير صالحة');
   const stamp=action==='cancel'?now():null;
   if(kind==='account'){
    const target=await one('SELECT * FROM users WHERE id=?',targetId);
    if(target?.role==='admin')fail(403,'حساب صاحب المنصّة ما بينحذف أبداً');
    if(!target||target.id===user.id||!['primary','supervisor','teacher',...(isOwner?['platform_supervisor']:[])].includes(target.role))fail(403,'لا يمكنك إلغاء هذا الحساب');
    if(target.role==='platform_supervisor'&&!realOwner&&await one('SELECT value FROM settings WHERE key=?','platform-partner:'+target.id))fail(403,'حساب شريك المنصّة بيمحيه صاحب المنصّة بس');
    if(!isOwner&&target.mosque_id!==user.mosque_id)fail(403,'يمكنك حذف حسابات فريق جهتك فقط');
    if(!isOwner&&!['supervisor','teacher'].includes(target.role))fail(403,'حساب المشرف الأساسي ما بينحذف إلا من إدارة المنصّة');
    if(action==='restore'&&(!target.cancelled_at||String(target.username).startsWith('deleted-')||String(target.cancelled_at)<restoreCutoff))fail(410,'مرقت الـ٣٠ يوم، وما بقى فينا نرجّع هالحساب');
    if(target.mosque_id)await mosqueExists(target.mosque_id);
    await db.batch([q('UPDATE users SET cancelled_at=? WHERE id=?',stamp,targetId),q('DELETE FROM sessions WHERE user_id=?',targetId),audit(target.mosque_id,(stamp?'أُلغي حساب ':'أُعيد حساب ')+target.name)]);
   }else{
    const target=await one('SELECT id,name FROM mosques WHERE id=?',targetId);if(!target)fail(404,'الجهة غير موجودة');
    await db.batch([q('UPDATE mosques SET cancelled_at=? WHERE id=?',stamp,targetId),q('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE mosque_id=?)',targetId),audit(targetId,(stamp?'أُلغيت جهة ':'أُعيدت جهة ')+target!.name)]);
   }
   return json({ok:true});
  }
  if(path==='institution-grades'){
   if(!isAdmin)fail(403,'إدارة علامات الجهة متاحة لإدارة المنصّة فقط');
   if(method!=='GET'&&method!=='POST')fail(405,'طريقة غير متاحة');
   const mid=scope(method==='GET'?params.get('mosque'):body.mosque_id);
   const mosque=await one('SELECT name FROM mosques WHERE id=? AND cancelled_at IS NULL',mid);
   if(!mosque)fail(404,'المسجد أو المركز غير موجود');
   if(method==='GET')return json({students:await rows("SELECT id,name,status FROM students WHERE mosque_id=? AND status!='deleted' ORDER BY name,id",mid)});
   if(body.confirm!==mid)fail(400,'أكّد تصفير علامات الجهة المختارة');
   await db.batch([
    q('UPDATE circle_sessions SET revision=revision+1 WHERE circle_id IN (SELECT id FROM circles WHERE mosque_id=?)',mid),
    q('UPDATE circle_records SET attendance=0,quran=0,religion=0,conduct=0,activity=0,tajweed=CASE WHEN tajweed IS NULL THEN NULL ELSE 0 END,points=0 WHERE session_id IN (SELECT cs.id FROM circle_sessions cs JOIN circles c ON c.id=cs.circle_id WHERE c.mosque_id=?) AND student_id IN (SELECT id FROM students WHERE mosque_id=?)',mid,mid),
    q('DELETE FROM motivational_scores WHERE student_id IN (SELECT id FROM students WHERE mosque_id=?)',mid),
    q('DELETE FROM platform_achievements WHERE student_id IN (SELECT id FROM students WHERE mosque_id=?)',mid),
    audit(mid,'صُفّرت علامات الحلقات ونقاط الاجتهاد وأُعيدت الإنجازات لطلاب '+mosque!.name),
   ]);
   return json({ok:true});
  }
  if(path==='institution-health'&&method==='GET'){
   if(!isAdmin)fail(403,'هذه المساحة لإدارة المنصّة');
   const mid=scope(params.get('mosque'));await mosqueExists(mid);
   const mosque=await one('SELECT * FROM mosques WHERE id=?',mid);
   const team=await rows("SELECT id,name,english_name,username,role,phone,active,created_at FROM users WHERE mosque_id=? AND cancelled_at IS NULL AND role NOT IN ('student','platform_supervisor') ORDER BY created_at",mid);
   const last=await one('SELECT MAX(created_at) AS at FROM activity WHERE mosque_id=?',mid);
   return json({mosque,team,grade_reset_available:true,last_activity_at:last?.at||null,checks:{primary_assigned:team.some(t=>t.role==='primary'&&t.active),active_team:team.filter(t=>t.active).length,contact_available:team.some(t=>t.role==='primary'&&t.active&&t.phone)}});
  }
  if(path==='support'||path==='support/messages'||path==='support/seen'){
   if(!['admin','platform_supervisor','primary','supervisor'].includes(user.role))fail(403,'التواصل الإداري متاح لإدارة الجهة وإدارة المنصّة');
   if(path==='support'&&method==='GET'){
    const threads=await rows("SELECT m.id,m.name,m.kind,m.city,(SELECT body FROM support_messages WHERE mosque_id=m.id ORDER BY number DESC LIMIT 1) AS last_message,(SELECT created_at FROM support_messages WHERE mosque_id=m.id ORDER BY number DESC LIMIT 1) AS last_message_at,(SELECT COUNT(*) FROM support_messages sm WHERE sm.mosque_id=m.id AND sm.sender_id!=? AND sm.created_at>? AND sm.number>COALESCE((SELECT last_number FROM support_reads WHERE user_id=? AND mosque_id=m.id),0)) AS unread_count FROM mosques m"+(isAdmin?' WHERE m.cancelled_at IS NULL':' WHERE m.cancelled_at IS NULL AND m.id=?')+' ORDER BY last_message_at DESC,m.created_at',user.id,notificationSince(user.created_at),user.id,...(isAdmin?[]:[user.mosque_id]));
    return json({threads});
   }
   const mid=scope(method==='GET'?params.get('mosque'):body.mosque_id);await mosqueExists(mid);
   if(path==='support/messages'&&method==='GET'){
    const before=params.get('before');if(before&&(!/^\d+$/.test(before)||Number(before)<1))fail(400,'رقم الصفحة غير صالح');
    const messages=await rows("SELECT sm.number,sm.body,sm.created_at,sm.sender_id,u.name AS sender_name,u.role AS sender_role FROM support_messages sm JOIN users u ON u.id=sm.sender_id WHERE sm.mosque_id=?"+(before?' AND sm.number<?':'')+' ORDER BY sm.number DESC LIMIT 101',mid,...(before?[Number(before)]:[]));
    const has_more=messages.length>100;return json({mosque_id:mid,messages:messages.slice(0,100).reverse(),has_more});
   }
   if(path==='support/messages'&&method==='POST'){
    const content=text(body.message,'الرسالة',3000);await throttle('support:'+user.id,60);
    await q('INSERT INTO support_messages (mosque_id,sender_id,body,created_at) VALUES (?,?,?,?)',mid,user.id,content,now()).run();return json({ok:true},201);
   }
   if(path==='support/seen'&&method==='POST'){
    const n=body.number;if(!Number.isSafeInteger(n)||n<0)fail(400,'رقم الرسالة غير صالح');
    if(n&&!await one('SELECT number FROM support_messages WHERE number=? AND mosque_id=?',n,mid))fail(400,'الرسالة غير موجودة في هذه الجهة');
    await q('INSERT INTO support_reads (user_id,mosque_id,last_number) VALUES (?,?,?) ON CONFLICT(user_id,mosque_id) DO UPDATE SET last_number=MAX(support_reads.last_number,excluded.last_number)',user.id,mid,n).run();return json({ok:true});
   }
   fail(404,'المسار غير موجود');
  }
  if(path==='calendar/seen'&&method==='POST'){
   const stamp=Date.now();await q('INSERT INTO community_reads (user_id,seen_at) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at',user.id,stamp).run();return json({ok:true,seen_at:stamp});
  }
  if(path==='calendar/events'&&['POST','PATCH'].includes(method)){
   if(user.role!=='primary')fail(403,'نشر النشاطات من صلاحيات المشرف الأساسي');
   const mid=scope(body.mosque_id);const mosque=await one('SELECT id,name FROM mosques WHERE id=?',mid);if(!mosque)fail(404,'المسجد أو المركز غير موجود');
   if(method==='PATCH'){
    const existing=await one('SELECT id,source_id FROM calendar_events WHERE id=? AND mosque_id=?',text(body.id,'النشاط',180),mid);
    if(!existing)fail(404,'النشاط غير موجود في جهتك');if(existing.source_id)fail(403,'لا يمكن تعديل هذا النشاط المستورد من هنا');
    if(body.status!=='cancelled')fail(400,'حالة النشاط غير صالحة');
    await db.batch([q("UPDATE calendar_events SET status='cancelled',updated_at=? WHERE id=? AND mosque_id=?",Date.now(),existing.id,mid),audit(mid,'أُلغي نشاط من التقويم المشترك')]);return json({ok:true});
   }
   const title=text(body.title,'عنوان النشاط',250),day=date(body.date),description=text(body.description,'تفاصيل النشاط',2000,false),lecturer=text(body.lecturer,'مقدّم النشاط',150,false),time=text(body.time_label,'موعد النشاط',100,false);
   const kind=body.kind==='lecture'?'lecture':'activity',eid=id(),stamp=Date.now();
   await db.batch([q("INSERT INTO calendar_events (id,source_id,mosque_id,mosque_name,title,description,lecturer,kind,starts_on,ends_on,weekdays,time_label,source_url,status,content_hash,published_at,updated_at) VALUES (?,NULL,?,?,?,?,?,?,?,NULL,'',?,NULL,'active',?,?,?)",eid,mid,mosque.name,title,description,lecturer,kind,day,time,await digest(JSON.stringify({title,day,description,lecturer,time})),stamp,stamp),audit(mid,'نُشر نشاط «'+title+'» في التقويم المشترك')]);return json({ok:true,id:eid},201);
  }
  if((path==='data'||path==='export')&&method==='GET'){
   try{await purgeExpiredAccounts()}catch(e){console.error('account purge failed',e)}
   const mosques=isAdmin?await rows('SELECT * FROM mosques WHERE cancelled_at IS NULL ORDER BY created_at'):await rows('SELECT * FROM mosques WHERE id=?',user.mosque_id);
   const requested=params.get('mosque');
   const mid=isAdmin?(requested?scope(requested):null):scope(requested||user.mosque_id);if(mid)await mosqueExists(mid);
   if(path==='data'){const pr=await one('SELECT value FROM settings WHERE key=?',profileKey(user.id));if(pr)(user as Row).profile=parseProfile(pr.value)}
   const day=date(params.get('date')||new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Beirut'}));
   if(isAdmin){
    const accounts=await rows("SELECT u.id,u.name,u.english_name,u.username,u.role,u.phone,u.active,u.mosque_id,u.created_at,(SELECT value FROM settings WHERE key='staff-gender:'||u.id) AS staff_gender,(SELECT value FROM settings WHERE key='platform-partner:'||u.id) AS platform_partner,m.name AS mosque_name FROM users u LEFT JOIN mosques m ON m.id=u.mosque_id WHERE u.role!='student' AND u.role!='member' AND u.cancelled_at IS NULL AND (u.mosque_id IS NULL OR m.cancelled_at IS NULL) ORDER BY u.created_at,u.id");
    const cancelled_mosques=await rows('SELECT id,name,kind,cancelled_at FROM mosques WHERE cancelled_at IS NOT NULL ORDER BY cancelled_at DESC');
    const cancelled_accounts=await rows("SELECT u.id,u.name,u.role,u.mosque_id,m.name AS mosque_name,u.cancelled_at FROM users u JOIN mosques m ON m.id=u.mosque_id WHERE u.cancelled_at IS NOT NULL AND u.cancelled_at>=? AND u.username NOT LIKE 'deleted-%' AND m.cancelled_at IS NULL AND u.role!='student' ORDER BY u.cancelled_at DESC",restoreCutoff);
    return json({services,user,mosques,cancelled_mosques,cancelled_accounts,mosque_id:mid,accounts,circles:[],students:[],attendance:[],progress:[],staff:[],activity:[],date:day});
   }
   if(!mid)fail(400,'اختر المسجد أو المركز');
   if(isStudent){
    const self=await studentAccess(user.student_id||'',mid);
    const own=await one("SELECT s.id,s.name,s.age,s.contact,s.contact_mode,s.status,s.nationality,s.quran_level,(SELECT value FROM settings WHERE key='student-tajweed-level:'||s.id) AS tajweed_level,s.joined_on,s.created_at,s.circle_id,c.name AS circle_name,t.name AS teacher_name,'SRG-'||n.number AS student_code FROM students s LEFT JOIN circles c ON c.id=s.circle_id LEFT JOIN users t ON t.id=c.teacher_id AND t.active=1 AND t.cancelled_at IS NULL LEFT JOIN student_codes n ON n.student_id=s.id WHERE s.id=?",self.id);
    const primaryContact=await one("SELECT phone FROM users WHERE mosque_id=? AND role='primary' AND active=1 AND cancelled_at IS NULL AND COALESCE(phone,'')<>'' ORDER BY created_at,id LIMIT 1",mid);
    return json({services,user,mosques,mosque_id:mid,students:[{...own,institution_phone:primaryContact?.phone||null}],circles:[],staff:[],attendance:[],progress:[],activity:[],date:day});
   }
   const teacherWhere=isTeacher?' AND c.teacher_id=?':'';
   const cargs=isTeacher?[mid,user.id]:[mid];
   const cs=(await rows("SELECT c.*,u.name AS teacher_name,ck.value AS kind,cp.value AS schedule_config FROM circles c LEFT JOIN users u ON c.teacher_id=u.id LEFT JOIN settings ck ON ck.key='circle-kind:'||c.id LEFT JOIN settings cp ON cp.key='circle-schedule:'||c.id WHERE c.mosque_id=? AND c.status='active'"+teacherWhere+' ORDER BY c.created_at',...cargs)).map(c=>({...c,kind:circleKind(c),start_date:c.start_date||beirutDay(new Date(c.created_at))}));
   await q("UPDATE students SET status='active' WHERE mosque_id=? AND status='graduated'",mid).run();
   // Populate permanent numbers for existing students without changing applied migrations.
   await q('INSERT OR IGNORE INTO student_codes (student_id) SELECT s.id FROM students s WHERE s.mosque_id=? AND NOT EXISTS (SELECT 1 FROM student_codes n WHERE n.student_id=s.id)',mid).run();
   const studentSql=isTeacher?" AND EXISTS (SELECT 1 FROM circles tc WHERE tc.mosque_id=? AND tc.teacher_id=? AND tc.status='active' AND (tc.id=s.circle_id OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=tc.id AND ce.student_id=s.id)))":'';
   const sargs=isTeacher?[mid,mid,user.id]:[mid];
   const memberships=await rows("SELECT ce.circle_id,ce.student_id FROM circle_enrollments ce JOIN circles c ON c.id=ce.circle_id WHERE c.mosque_id=? AND c.status='active'",mid);
   const ss=(await rows("SELECT s.*,(SELECT value FROM settings WHERE key='student-tajweed-level:'||s.id) AS tajweed_level,c.name AS circle_name,t.name AS teacher_name,t.phone AS teacher_phone,'SRG-'||n.number AS student_code FROM students s LEFT JOIN circles c ON c.id=s.circle_id LEFT JOIN users t ON t.id=c.teacher_id JOIN student_codes n ON n.student_id=s.id WHERE s.mosque_id=? AND s.status!='deleted'"+studentSql+' ORDER BY s.created_at DESC',...sargs)).map(s=>({...s,circle_ids:[...new Set([s.circle_id,...memberships.filter(e=>e.student_id===s.id).map(e=>e.circle_id)].filter(Boolean))],joined_on:s.joined_on||beirutDay(new Date(s.created_at))}));
   if(isTeacher)for(const student of ss){delete (student as Row).student_code;delete (student as Row).contact;delete (student as Row).contact_mode;}
   const visible=isTeacher?" AND student_id IN (SELECT s.id FROM students s JOIN circles c ON c.id=s.circle_id WHERE s.mosque_id=? AND c.teacher_id=? AND s.status!='deleted' AND c.status='active')":" AND student_id IN (SELECT id FROM students WHERE status!='deleted')";
   const vargs=isTeacher?[mid,mid,user.id]:[mid];
   const all=path==='export';
   const att=await rows('SELECT * FROM attendance WHERE mosque_id=?'+visible+(all?'':' AND day>=date(?,\'-45 days\')'),...vargs,...(all?[]:[day]));
   const circleAttendance=await rows("SELECT cr.session_id||':'||cr.student_id AS id,c.mosque_id,cr.student_id,cs.day,cr.status,cr.updated_by AS created_by,c.id AS circle_id,c.name AS circle_name FROM circle_records cr JOIN circle_sessions cs ON cs.id=cr.session_id JOIN circles c ON c.id=cs.circle_id JOIN students s ON s.id=cr.student_id WHERE c.mosque_id=? AND s.status!='deleted'"+(isTeacher?" AND c.teacher_id=? AND c.status='active'":'')+(all?'':" AND cs.day>=date(?,'-45 days')"),mid,...(isTeacher?[user.id]:[]),...(all?[]:[day]));
   att.push(...circleAttendance);
   const ps=await rows("SELECT p.*,s.name AS student_name,u.name AS teacher_name FROM progress p JOIN students s ON s.id=p.student_id LEFT JOIN users u ON u.id=p.created_by WHERE p.mosque_id=? AND s.status!='deleted'"+(isTeacher?" AND p.student_id IN (SELECT s.id FROM students s JOIN circles c ON c.id=s.circle_id WHERE s.mosque_id=? AND c.teacher_id=? AND c.status='active')":'')+' ORDER BY p.day DESC,p.created_at DESC'+(all?'':' LIMIT 150'),...vargs);
   const staff=isTeacher?[]:await rows("SELECT u.id,u.name,u.english_name,u.username,u.role,u.phone,u.student_id,u.active,u.mosque_id,u.created_at,(SELECT value FROM settings WHERE key='staff-gender:'||u.id) AS staff_gender FROM users u WHERE u.mosque_id=? AND cancelled_at IS NULL AND role NOT IN ('student','platform_supervisor') ORDER BY created_at",mid);
   const cancelledStaff=user.role==='primary'&&!(user as Row).platform_role&&path==='data'?await rows("SELECT id,name,role,cancelled_at FROM users WHERE mosque_id=? AND cancelled_at IS NOT NULL AND cancelled_at>=? AND role IN ('supervisor','teacher') AND username NOT LIKE 'deleted-%' ORDER BY cancelled_at DESC",mid,restoreCutoff):[];
   const act:Row[]=[]; // Staff membership and administrative activity are never exposed to institution users.
   const individualEnabled=['primary','supervisor','teacher'].includes(user.role);
   return json({services,features:{individual_recitation:individualEnabled},...((user as Row).platform_role?{workspace:'home'}:{}),user,mosques,mosque_id:mid,circles:services.circles===false?[]:cs,students:services.students===false?[]:ss,attendance:services.reports===false?[]:att,progress:services.learning===false||services.reports===false?[]:ps,staff:services.team===false?[]:staff,cancelled_staff:cancelledStaff,activity:act,date:day,exported_at:all?now():undefined});
  }
  // Anyone signed in to a mosque or platform account may change their sign-in name. The owner sees it in the credential views.
  if(path==='auth/username'&&method==='POST'){
   if(user.role==='member')fail(400,'حسابك الشخصي يدخل بالبريد الإلكتروني');
   const old=loginPassword(body.current_password),next=username(body.username);
   if(/^srg-\d+$/.test(next))fail(400,'هذه الصيغة محجوزة لأكواد الطلاب');
   if(next.startsWith('deleted-'))fail(400,'اختر اسم مستخدم آخر');
   await throttle('username:'+user.id,10);
   const existing=await one('SELECT username,password_hash,mosque_id FROM users WHERE id=?',user.id);
   if(!await verifyPassword(old,existing!.password_hash,pepper()))fail(400,'كلمة المرور الحالية غير صحيحة');
   if(next===existing!.username)return json({ok:true,username:next});
   if(await one('SELECT id FROM users WHERE username=?',next))fail(409,'اسم المستخدم مأخوذ، جرّب اسمًا آخر');
   await db.batch([q('UPDATE users SET username=? WHERE id=?',next,user.id),audit(existing!.mosque_id,'غيّر '+user.name+' اسم المستخدم')]);
   return json({ok:true,username:next});
  }
  if(path==='auth/password'&&method==='POST'){
   const old=loginPassword(body.current_password),next=password(body.new_password);
   const existing=await one('SELECT password_hash,student_id FROM users WHERE id=?',user.id);
   await throttle('password:'+user.id,10);
   if(!await verifyPassword(old,existing!.password_hash,pepper()))fail(400,'كلمة السر الحالية غير صحيحة');
   const nextHash=await hashPassword(next,pepper());
   const recovery=existing?.student_id?await sealStudentPassword(existing.student_id,nextHash,next,pepper()):null;
   await db.batch([q('UPDATE users SET password_hash=? WHERE id=?',nextHash,user.id),q('DELETE FROM auth_attempts WHERE key=?',loginAttemptsKey(user.id)),...(!existing?.student_id&&['primary','supervisor','teacher','platform_supervisor'].includes(user.role)?[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-credential:'+user.id,await sealStudentPassword('staff:'+user.id,nextHash,next,pepper()))]:[]),...(recovery?[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-credential:'+existing!.student_id,recovery)]:[]),q('DELETE FROM sessions WHERE user_id=?',user.id)]);
   const t=await newSession(user.id);return json({ok:true},200,{'Set-Cookie':sessionCookie(req,t,issuedSessionAge)});
  }
  if(path==='mosques'&&method==='POST'){
   if(!isAdmin)fail(403,'إضافة المساجد والمراكز متاحة لمدير المنصّة');
   const mid=id(),name=text(body.name,'اسم المسجد أو المركز'),city=text(body.city,'المدينة',100,false),kind=entityKind(body.kind??'mosque');
   await db.batch([q('INSERT INTO mosques (id,name,kind,city,created_at) VALUES (?,?,?,?,?)',mid,name,kind,city,now()),audit(mid,'أُضيف '+name)]);return json({ok:true,id:mid},201);
  }
  if(path==='mosques'&&method==='PATCH'){
   if(!manager)fail(403,'تعديل بيانات الجهة متاح للمشرف الأساسي');const mid=scope(body.id);await mosqueExists(mid);
   const name=text(body.name,'اسم المسجد أو المركز'),city=text(body.city,'المدينة',100,false),kind=entityKind(body.kind??(await one('SELECT kind FROM mosques WHERE id=?',mid))!.kind);
   const logo=body.logo==null?null:text(body.logo,'الشعار',350000,false);
   if(logo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo))fail(400,'الشعار يجب أن يكون صورة PNG أو JPG أو WebP');
   await db.batch([q('UPDATE mosques SET name=?,kind=?,city=?,logo=? WHERE id=?',name,kind,city,logo,mid),audit(mid,'حُدّثت إعدادات المسجد أو المركز')]);return json({ok:true});
  }
  if(path==='users'&&['POST','PATCH'].includes(method)){
   if(!manager)fail(403,'إدارة الحسابات متاحة للمشرف الأساسي ومدير المنصّة');
   const mid=scope(body.mosque_id);await mosqueExists(mid);
   const role=text(body.role,'الصلاحية',30);
   if(!['primary','supervisor','teacher'].includes(role))fail(403,'لا يمكنك منح هذه الصلاحية');
   const name=text(body.name,'الاسم');
   const gender=body.staff_gender;
   if(gender!==undefined&&!['','male','female'].includes(gender))fail(400,'اختر صيغة مخاطبة صالحة');
   const genderUpdate=(uid:string)=>gender===undefined?[]:gender===''?[q('DELETE FROM settings WHERE key=?','staff-gender:'+uid)]:[
    q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-gender:'+uid,gender),
   ];
   const automatic=method==='POST'&&(body.auto_credentials===true||!body.username||!body.password);
   let login=automatic?'':username(body.username);
   if(/^srg-\d+$/.test(login))fail(400,'هذه الصيغة محجوزة لأكواد الطلاب');
   const phone=text(body.phone,'رقم الهاتف',60,automatic);
   if(method==='POST'){
    const englishName=text(body.english_name,'الاسم بالإنجليزي',120,automatic);
    if(englishName&&!/^[A-Za-z][A-Za-z .'-]{1,119}$/.test(englishName))fail(400,'اكتب الاسم بالإنجليزي');
    const secret=automatic?friendlyPassword(englishName):password(body.password);
    if(automatic){
     login=await shortLogin('edu.',englishName,async l=>!!await one('SELECT id FROM users WHERE username=?',l));
     if(!login)fail(503,'تعذّر توليد اسم الدخول، حاول مجددًا');
    }
    const uid=id(),hashed=await hashPassword(secret,pepper());
    await db.batch([q('INSERT INTO users (id,mosque_id,name,english_name,username,password_hash,role,phone,active,created_at) VALUES (?,?,?,?,?,?,?,?,1,?)',uid,mid,name,englishName,login,hashed,role,phone,now()),...genderUpdate(uid),q('INSERT INTO settings (key,value) VALUES (?,?)','staff-credential:'+uid,await sealStudentPassword('staff:'+uid,hashed,secret,pepper())),audit(mid,'أُضيف حساب '+name)]);
    return json({ok:true,id:uid,...(automatic?{credentials:{username:login,password:secret}}:{})},201);
   }
   const target=await one('SELECT * FROM users WHERE id=? AND mosque_id=? AND cancelled_at IS NULL',text(body.id,'الحساب',80),mid);
   if(target&&target.role==='primary'&&target.id!==user.id&&!isOwner&&!(user.role==='primary'&&!(user as Row).platform_role))fail(403,'تعديل حساب المشرف الأساسي من صلاحيات إدارة المنصّة أو المشرف الأساسي للجهة');
   if(!target||['admin','platform_supervisor','student'].includes(target.role))fail(403,'لا يمكنك تعديل هذا الحساب');
   if(target.id===user.id)fail(400,'يمكن تغيير كلمة سرك من إعدادات حسابك');
   const active=body.active===0?0:1;
   const englishName=body.english_name==null?target.english_name||'':text(body.english_name,'الاسم بالإنجليزي',120,false);
   if(englishName&&!/^[A-Za-z][A-Za-z .'-]{1,119}$/.test(englishName))fail(400,'اكتب الاسم بالإنجليزي');
   const statements=[q('UPDATE users SET name=?,english_name=?,username=?,role=?,phone=?,active=? WHERE id=?',name,englishName,login,role,phone,active,target.id),...genderUpdate(target.id)];
   if(body.password){const secret=password(body.password),hashed=await hashPassword(secret,pepper());statements.push(q('UPDATE users SET password_hash=? WHERE id=?',hashed,target.id),q('DELETE FROM auth_attempts WHERE key=?',loginAttemptsKey(target.id)),q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-credential:'+target.id,await sealStudentPassword('staff:'+target.id,hashed,secret,pepper())))}
   statements.push(q('DELETE FROM sessions WHERE user_id=?',target.id),audit(mid,'حُدّث حساب '+name));
   await db.batch(statements);return json({ok:true});
  }
  if(path==='circle-lesson-pdf'&&isStudent&&method==='GET'){
   const mid=scope(user.mosque_id),sid=text(user.student_id,'الطالب',80),student=await studentAccess(sid,mid);
   const cid=text(params.get('circle_id'),'الحلقة',80),day=date(params.get('date'));
   if(day>beirutDay())fail(404,'الدرس غير متاح بعد');
   const access=await one(`SELECT c.id FROM circles c WHERE c.id=? AND c.mosque_id=? AND (
    EXISTS (SELECT 1 FROM circle_sessions cs JOIN circle_records cr ON cr.session_id=cs.id WHERE cs.circle_id=c.id AND cs.day=? AND cr.student_id=?)
    OR (c.status='active' AND (c.id=? AND ?>=COALESCE(?,?) OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=c.id AND ce.student_id=? AND substr(ce.created_at,1,10)<=?))))`,
    cid,mid,day,sid,student.circle_id,day,student.joined_on,String(student.created_at).slice(0,10),sid,day);
   if(!access)fail(404,'الدرس غير موجود ضمن حلقاتك');
   const file=await one('SELECT value FROM settings WHERE key=?','circle-lesson-pdf:'+cid+':'+day);
   if(!file)fail(404,'لم يُرفق ملف لهذا الدرس');
   return json(JSON.parse(file!.value));
  }
  if(['circle-session','circle-enrollments','circle-schedule','circle-lesson','circle-weekly-report','circle-lesson-pdf'].includes(path))return await circleSession({db,user,body,params,method,path,scope,circleAccess,mosqueExists,text,date,fail,json});
  if(path==='circles'&&['POST','PATCH'].includes(method)){
   if(!manager&&!(method==='POST'&&user.role==='supervisor'))fail(403,'إدارة الحلقات وتعيين مدرّسيها من صلاحيات المشرف الأساسي');
   const mid=scope(body.mosque_id);await mosqueExists(mid);
   if(method==='PATCH'&&body.status==='cancelled'){
    const existing=await circleAccess(text(body.id,'الحلقة',80),mid);
    await db.batch([q("UPDATE circles SET status='cancelled' WHERE id=? AND mosque_id=?",existing.id,mid),q("UPDATE students SET circle_id=NULL WHERE circle_id=? AND mosque_id=? AND status!='deleted'",existing.id,mid),audit(mid,'أُلغيت حلقة '+existing.name)]);return json({ok:true});
   }
   const teacher=body.teacher_id?text(body.teacher_id,'المدرّس',80):null;
   if(teacher&&!await one("SELECT id FROM users WHERE id=? AND mosque_id=? AND active=1 AND cancelled_at IS NULL AND role IN ('teacher','supervisor','primary')",teacher,mid))fail(400,'اختر مدرّسًا فعّالًا من الجهة نفسها');
   const requestedKind=body.kind;if(requestedKind!==undefined&&!['quran','religion','other'].includes(requestedKind))fail(400,'نوع الحلقة غير صالح');
   let policy;
   if(body.weekly_schedule!==undefined){try{policy=validateSchedule(body.weekly_schedule)}catch(e){fail(400,(e as Error).message)}}
   const schedule=policy?(policy.weekdays??[policy.weekday]).map(day=>WEEKDAYS[day]).join('، ')+' · '+(policy.time||policy.label||'طوال اليوم'):text(body.schedule,'الموعد',150,false);
   const name=text(body.name,'اسم الحلقة'),level=text(body.level,'المستوى',100,false),cid=method==='POST'?id():text(body.id,'الحلقة',80);
   if(method==='PATCH')await circleAccess(cid,mid);
   const statement=method==='POST'?q("INSERT INTO circles (id,mosque_id,name,teacher_id,level,schedule,status,start_date,created_at) VALUES (?,?,?,?,?,?,'active',?,?)",cid,mid,name,teacher,level,schedule,beirutDay(),now()):q('UPDATE circles SET name=?,teacher_id=?,level=?,schedule=? WHERE id=? AND mosque_id=?',name,teacher,level,schedule,cid,mid);
   await db.batch([statement,...(requestedKind!==undefined?[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','circle-kind:'+cid,requestedKind)]:[]),...(policy?[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','circle-schedule:'+cid,JSON.stringify(policy))]:[]),audit(mid,(method==='POST'?'أُنشئت حلقة ':'حُدّثت حلقة ')+name)]);return json({ok:true,id:cid},method==='POST'?201:200);
  }
  if(path==='students'&&['POST','PATCH'].includes(method)){
   const mid=scope(body.mosque_id);await mosqueExists(mid);
   if(method==='PATCH'&&body.status==='deleted'){
    if(!manager)fail(403,'إزالة ملفات الطلاب من صلاحيات المشرف الأساسي');
    const existing=await studentAccess(text(body.id,'الطالب',80),mid);
    await db.batch([q("UPDATE students SET status='deleted',circle_id=NULL WHERE id=? AND mosque_id=?",existing.id,mid),q("UPDATE users SET active=0 WHERE student_id=?",existing.id),q("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE student_id=?)",existing.id),audit(mid,'أُزيل ملف الطالب '+existing.name)]);return json({ok:true});
   }
   if(method==='POST'&&isTeacher)fail(403,'إضافة الطلاب وتوزيعهم تتم عبر إدارة المسجد أو المركز');
   const cid=body.circle_id?text(body.circle_id,'الحلقة',80):null;
   const sid=method==='POST'?id():text(body.id,'الطالب',80);
   const existing=method==='PATCH'?await studentAccess(sid,mid):null;
   if(cid&&(!isTeacher||cid!==existing?.circle_id))await circleAccess(cid,mid);
   if(!manager&&cid!==(existing?.circle_id||null))fail(403,'توزيع الطلاب على الحلقات والمدرّسين من صلاحيات المشرف الأساسي');
   const name=text(body.name,'اسم الطالب'),contact=text(body.contact,'رقم التواصل',60,false),notes=text(body.notes,'الملاحظات',2000,false);
   const age=body.age==null||body.age===''?null:Number(body.age);if(age!==null&&(!Number.isInteger(age)||age<3||age>100))fail(400,'العمر يجب أن يكون بين 3 و100');
   const status=body.status||existing?.status||'active';if(!['active','inactive'].includes(status))fail(400,'حالة الطالب غير صالحة');
   const englishName=body.english_name==null?(existing?.english_name||''):text(body.english_name,'اسم الطالب بالإنجليزي',120);
   if(englishName&&!/^[A-Za-z][A-Za-z .'-]{1,119}$/.test(englishName))fail(400,'اكتب اسم الطالب بالإنجليزي');
   if(method==='POST'&&!englishName)fail(400,'أضف اسم الطالب بالإنجليزي لإنشاء حسابه');
   const nationality=body.nationality==null?(existing?.nationality||''):text(body.nationality,'الجنسية',80,false);
   const quranLevel=body.quran_level==null?(existing?.quran_level||''):text(body.quran_level,'مستوى الطالب بالقرآن',120,false);
   const joined=body.joined_on?date(body.joined_on):(existing?.joined_on|| (existing?beirutDay(new Date(existing.created_at)):beirutDay()));
   const contactMode=body.contact_mode??existing?.contact_mode??'parent';if(!['parent','student'].includes(contactMode))fail(400,'اختر جهة التواصل');
   const tajweedLevel=body.tajweed_level===undefined?null:text(body.tajweed_level,'مستوى التجويد',120,false);
   const tajweedStatement=tajweedLevel===null?[]:[q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-tajweed-level:'+sid,tajweedLevel)];
   const statement=method==='POST'?q('INSERT INTO students (id,mosque_id,circle_id,name,age,contact,notes,status,english_name,nationality,quran_level,joined_on,contact_mode,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',sid,mid,cid,name,age,contact,notes,status,englishName,nationality,quranLevel,joined,contactMode,now()):q('UPDATE students SET circle_id=?,name=?,age=?,contact=?,notes=?,status=?,english_name=?,nationality=?,quran_level=?,joined_on=?,contact_mode=? WHERE id=? AND mosque_id=?',cid,name,age,contact,notes,status,englishName,nationality,quranLevel,joined,contactMode,sid,mid);
   let credentials:Row|undefined;
   if(method==='POST'){
    let initial:InitialMemory=[];try{initial=parseInitialMemory(body.initial_memory)}catch(e){fail(400,(e as Error).message)}
    // Hash before mutation. Student code allocation, profile and account commit atomically.
    const secret=studentPassword(englishName),hashed=await hashPassword(secret,pepper()),uid=id(),vault=await sealStudentPassword(sid,hashed,secret,pepper());
    await db.batch([statement,...tajweedStatement,...initial.map(m=>q('INSERT INTO memorization (student_id,surah,ranges,revision,updated_by,updated_at) VALUES (?,?,?,1,?,?)',sid,m.surah,JSON.stringify(m.ranges),user.id,now())),q('INSERT INTO settings (key,value) VALUES (?,?)','student-initial-memory:'+sid,JSON.stringify({recorded_at:now(),memory:initial})),q('INSERT INTO settings (key,value) VALUES (?,?)','student-credential:'+sid,vault),q('INSERT INTO student_codes (student_id) VALUES (?)',sid),q("INSERT INTO users (id,mosque_id,name,username,password_hash,role,student_id,active,created_at) SELECT ?,?,?,lower('SRG-'||number),?,'student',?,?,? FROM student_codes WHERE student_id=?",uid,mid,name,hashed,sid,status==='active'?1:0,now(),sid),audit(mid,'انضم الطالب '+name)]);
    const code=await one('SELECT username FROM users WHERE id=?',uid);credentials={username:code!.username.toUpperCase(),password:secret};
   }else{
    await db.batch([statement,...tajweedStatement,q("UPDATE users SET name=?,active=? WHERE student_id=?",name,status==='active'?1:0,sid),...(status==='inactive'?[q('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE student_id=?)',sid)]:[]),audit(mid,'حُدّث ملف الطالب '+name)]);
   }
   return json({ok:true,id:sid,credentials},method==='POST'?201:200);
  }
  if(path==='student-account'&&method==='POST'){
   if(!['primary','supervisor'].includes(user.role))fail(403,'بيانات دخول الطالب من صلاحيات المشرف والمشرف الأساسي فقط');
   const mid=scope(body.mosque_id),sid=text(body.student_id,'الطالب',80),student=await studentAccess(sid,mid);
   if(body.action==='reveal'){
    await throttle('student-recovery:'+user.id,30);
    const account=await one("SELECT username,password_hash FROM users WHERE student_id=? AND role='student'",sid),saved=await one('SELECT value FROM settings WHERE key=?','student-credential:'+sid);
    if(!account||!saved)fail(409,'هذا الحساب قديم؛ جدّد كلمة السر مرة واحدة لتفعيل الاسترجاع المحمي');
    let secret='';try{secret=await openStudentPassword(sid,account!.password_hash,saved!.value,pepper())}catch{fail(409,'تغيّرت بيانات الحساب أو تعذّر فك الحفظ؛ جدّد كلمة السر')}
    await audit(mid,'استُرجعت بيانات دخول الطالب '+student.name).run();
    return json({ok:true,credentials:{username:account!.username.toUpperCase(),password:secret}});
   }
   const englishName=body.english_name?text(body.english_name,'الاسم بالإنجليزي',120):student.english_name;
   if(!englishName||!/^[A-Za-z][A-Za-z .'-]{1,119}$/.test(englishName))fail(400,'أضف اسم الطالب بالإنجليزي أولًا');
   const secret=studentPassword(englishName),hashed=await hashPassword(secret,pepper()),vault=await sealStudentPassword(sid,hashed,secret,pepper());
   await q('INSERT OR IGNORE INTO student_codes (student_id) VALUES (?)',sid).run();
   const n=await one('SELECT number FROM student_codes WHERE student_id=?',sid),login='srg-'+String(n!.number);
   const target=await one('SELECT id FROM users WHERE student_id=?',sid);
   const change=target?q('UPDATE users SET username=?,password_hash=?,active=? WHERE id=?',login,hashed,student.status==='active'?1:0,target.id):q("INSERT INTO users (id,mosque_id,name,username,password_hash,role,student_id,active,created_at) VALUES (?,?,?,?,?,'student',?,?,?)",id(),mid,student.name,login,hashed,sid,student.status==='active'?1:0,now());
   await db.batch([change,...(target?[q('DELETE FROM auth_attempts WHERE key=?',loginAttemptsKey(target.id))]:[]),q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-credential:'+sid,vault),q('UPDATE students SET english_name=? WHERE id=?',englishName,sid),q('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE student_id=?)',sid),audit(mid,'جُدّدت بيانات دخول الطالب '+student.name)]);
   return json({ok:true,credentials:{username:login.toUpperCase(),password:secret}});
  }
  if(path==='platform-achievements'&&['GET','POST'].includes(method)){
   if(!isAdmin)fail(403,'إنجازات التهنئة خاصة بفريق المنصّة');
   if(method==='POST'){
    if(!Number.isSafeInteger(body.number)||body.number<1)fail(400,'التنبيه غير صالح');
    const changed=await q('UPDATE platform_achievements SET seen_by=?,seen_at=? WHERE number=? AND seen_at IS NULL',user.id,now(),body.number).run();
    return json({ok:true,changed:changed.meta.changes});
   }
   const before=params.get('before');if(before&&!/^[1-9]\d*$/.test(before))fail(400,'صفحة غير صالحة');
   const count=await one("SELECT COUNT(*) AS count FROM platform_achievements a JOIN students s ON s.id=a.student_id JOIN mosques m ON m.id=s.mosque_id WHERE a.seen_at IS NULL AND a.created_at>? AND s.status!='deleted' AND m.cancelled_at IS NULL",notificationSince(user.created_at));
   if(params.get('summary')==='1')return json({unread_count:count?.count||0});
   const items=await rows("SELECT a.*,c.name AS encounter_circle_name,s.name AS student_name,m.name AS mosque_name,u.name AS reviewed_by,(SELECT COALESCE(SUM(points),0) FROM "+WEEKLY_SCORES+" fair WHERE student_id=a.student_id) AS current_points,ms.conduct AS current_conduct,(ms.attendance+ms.quran+ms.religion+ms.conduct+ms.activity+COALESCE(ms.tajweed,0)) AS current_score FROM platform_achievements a JOIN students s ON s.id=a.student_id JOIN mosques m ON m.id=s.mosque_id LEFT JOIN users u ON u.id=a.seen_by LEFT JOIN circles c ON a.meeting='circle:'||c.id LEFT JOIN motivational_scores ms ON ms.student_id=a.student_id AND ms.day=a.day AND ms.meeting=a.meeting WHERE s.status!='deleted' AND m.cancelled_at IS NULL AND a.created_at>?"+(before?' AND a.number<?':'')+' ORDER BY a.number DESC LIMIT 51',notificationSince(user.created_at),...(before?[Number(before)]:[]));
   return json({items:items.slice(0,50).map(a=>({...a,meeting:a.encounter_circle_name?'لقاء '+a.encounter_circle_name:a.meeting,eligible:Number(a.current_points)>=a.rank*35&&Number(a.current_conduct)>=4&&Number(a.current_score)>=20,marks:JSON.parse(a.marks),rank:rankFor(a.rank*35)})),has_more:items.length>50,unread_count:count?.count||0});
  }
  if(path==='leaderboards'&&method==='GET'){
   const period=params.get('period')||'all',currentDay=beirutDay();let start='0001-01-01',end=currentDay;
   if(!['all','week','fortnight','month'].includes(period))fail(400,'الفترة غير صالحة');
   if(period==='week'||period==='fortnight'){const from=new Date(currentDay+'T12:00:00Z');from.setUTCDate(from.getUTCDate()-((from.getUTCDay()+6)%7+(period==='fortnight'?7:0)));start=from.toISOString().slice(0,10);}
   if(period==='month'){const month=params.get('month')||currentDay.slice(0,7);start=date(month+'-01');const last=new Date(start+'T12:00:00Z');last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);end=last.toISOString().slice(0,10);}
   let leaders=await rows("SELECT s.id,s.name,s.mosque_id,c.name AS circle_name,m.name AS mosque_name,COALESCE(SUM(ms.points),0) AS total_points,COALESCE(SUM(CASE WHEN ms.day>=? AND ms.day<=? THEN ms.points ELSE 0 END),0) AS points FROM students s JOIN mosques m ON m.id=s.mosque_id LEFT JOIN circles c ON c.id=s.circle_id LEFT JOIN "+WEEKLY_SCORES+" ms ON ms.student_id=s.id WHERE s.status='active' AND m.cancelled_at IS NULL GROUP BY s.id,c.name,m.name ORDER BY points DESC,s.name,s.id",start,end);
   let institutions=await rows('SELECT id,name FROM mosques WHERE cancelled_at IS NULL ORDER BY name,id');
   const accounts=await rows("SELECT id,student_id,mosque_id FROM users WHERE role='student' AND cancelled_at IS NULL");
   const accountByStudent=new Map(accounts.map(a=>[a.student_id,a.id]));
   leaders=leaders.filter(s=>enabled(controls,'competition',s.mosque_id,true,'student',accountByStudent.get(s.id)));
   institutions=institutions.filter(m=>enabled(controls,'competition',m.id,true,'student'));
   const ranked:Row[]=leaders.map(a=>({...a,rank:rankFor(Number(a.total_points))}));
   const institutionsRanked=institutions.map(m=>{const students=ranked.filter(a=>a.mosque_id===m.id);const top=students.filter(a=>a.points>0).slice(0,3);return {...m,points:top.reduce((n,a)=>n+Number(a.points),0),top,students:m.id===user.mosque_id?students:[]}}).sort((a:Row,b:Row)=>b.points-a.points||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
   const rewardRow=user.mosque_id?await one('SELECT value FROM settings WHERE key=?','rank-rewards:'+user.mosque_id):null;
   return json({period,start,end,institutions:institutionsRanked,rewards:rewardRow?JSON.parse(rewardRow.value):Array(7).fill(''),mosque_id:user.mosque_id});
  }
  if(path==='rank-rewards'&&method==='POST'){
   if(user.role!=='primary')fail(403,'تحديد المكافآت من صلاحيات المشرف الأساسي');
   const mid=scope(body.mosque_id);await mosqueExists(mid);
   if(!Array.isArray(body.rewards)||body.rewards.length!==7)fail(400,'حدّد مكافآت الرتب السبع');
   const rewards=body.rewards.map((v:unknown)=>text(v,'المكافأة',200,false));
   await db.batch([q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','rank-rewards:'+mid,JSON.stringify(rewards)),audit(mid,'حُدّثت مكافآت الرتب')]);return json({ok:true});
  }
  if(path==='motivation'&&['GET','POST'].includes(method)){
   const mid=scope(method==='GET'?params.get('mosque'):body.mosque_id),sid=text(method==='GET'?params.get('student_id'):body.student_id,'الطالب',80);await studentAccess(sid,mid);await mosqueExists(mid);
   if(method==='GET'){
    const records:Row[]=(await rows("SELECT ms.*,u.name AS teacher_name,cs.circle_id,c.name AS circle_name,cr.status AS attendance_status,(SELECT value FROM settings WHERE key='circle-performance:'||cs.id||':'||ms.student_id) AS performance FROM motivational_scores ms LEFT JOIN users u ON u.id=ms.updated_by LEFT JOIN circle_sessions cs ON ms.meeting='circle:'||cs.circle_id AND ms.day=cs.day LEFT JOIN circle_records cr ON cr.session_id=cs.id AND cr.student_id=ms.student_id LEFT JOIN circles c ON c.id=cs.circle_id WHERE ms.student_id=? ORDER BY ms.day DESC,ms.meeting",sid)).map(r=>({...r,meeting:r.circle_name?'لقاء '+r.circle_name:r.meeting}));
    const points=weeklyPoints(records);return json({certificate_access:['primary','supervisor'].includes(user.role)?'manage':isStudent?'student':'none',records,points,rank:rankFor(points),student:await one('SELECT id,name FROM students WHERE id=?',sid),mosque:await one('SELECT name,logo FROM mosques WHERE id=?',mid)});
   }
   fail(400,'سجّل التقييم من لقاء الحلقة في قسم حلقاتي؛ ملف الطالب يعرض سجله فقط');
  }
  if(path==='student-circle-appointments'&&method==='GET'){
   if(!isStudent||services.circles===false)fail(403,'هذه الخدمة غير متاحة');
   const mid=scope(user.mosque_id),sid=text(user.student_id,'الطالب',80),student=await studentAccess(sid,mid);
   const stamp=Date.now(),today=beirutDay(new Date(stamp));
   const circles=await rows(`SELECT c.id,c.name,c.schedule,c.start_date,u.name AS teacher_name,st.value AS schedule_config
    FROM circles c LEFT JOIN users u ON u.id=c.teacher_id AND u.active=1 AND u.cancelled_at IS NULL
    LEFT JOIN settings st ON st.key='circle-schedule:'||c.id
    WHERE c.mosque_id=? AND c.status='active' AND (c.id=? OR EXISTS
    (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=c.id AND ce.student_id=?)) ORDER BY c.name`,mid,student.circle_id,sid);
   const readLesson=(value?:string)=>{
    if(!value)return null;
    try{const lesson=JSON.parse(value);return {title:String(lesson?.title||''),content:String(lesson?.content||'')}}catch{return null}
   };
   const appointments=await Promise.all(circles.map(async ({schedule_config,...circle})=>{
    let policy:ReturnType<typeof validateSchedule>|null=null;
    try{if(schedule_config)policy=validateSchedule(JSON.parse(schedule_config))}catch{}
    if(!policy)return {...circle,day:null,minute:null,lesson:null};
    const first=circle.start_date&&circle.start_date>today?circle.start_date:today;
    let day=scheduledCircleDay(policy.weekdays??policy.weekday,first);
    const minute=policy.mode==='clock'?Number(policy.time!.slice(0,2))*60+Number(policy.time!.slice(3)):null;
    if(minute!==null&&beirutStart(day,minute)<stamp)day=scheduledCircleDay(policy.weekdays??policy.weekday,addDays(day,1));
    const lesson=await one('SELECT value FROM settings WHERE key=?','circle-lesson:'+circle.id+':'+day);
    return {...circle,day,minute,lesson:readLesson(lesson?.value)};
   }));
   const history=await rows(`SELECT c.id AS circle_id,c.name AS circle_name,cs.day,cr.status,lesson.value AS lesson_value
    FROM circle_records cr JOIN circle_sessions cs ON cs.id=cr.session_id JOIN circles c ON c.id=cs.circle_id
    LEFT JOIN settings lesson ON lesson.key='circle-lesson:'||c.id||':'||cs.day
    WHERE cr.student_id=? AND c.mosque_id=? AND cs.day<=?
    UNION ALL
    SELECT c.id,c.name,substr(lesson.key,-10),NULL,lesson.value
    FROM circle_enrollments ce JOIN circles c ON c.id=ce.circle_id
    JOIN settings lesson ON substr(lesson.key,1,length('circle-lesson:'||c.id||':'))='circle-lesson:'||c.id||':'
    WHERE ce.student_id=? AND c.mosque_id=? AND substr(lesson.key,-10)>=substr(ce.created_at,1,10)
    AND substr(lesson.key,-10)<=? AND NOT EXISTS
    (SELECT 1 FROM circle_sessions cs JOIN circle_records cr ON cr.session_id=cs.id
     WHERE cs.circle_id=c.id AND cs.day=substr(lesson.key,-10) AND cr.student_id=ce.student_id)
    ORDER BY day DESC,circle_name`,sid,mid,today,sid,mid,today);
   const entries=history.map(({lesson_value,...entry})=>({...entry,circle_id:entry.circle_id,circle_name:entry.circle_name,day:entry.day,status:entry.status,lesson:readLesson(lesson_value),pdf_name:null as string|null}));
   for(const circle of circles){
    const enrollment=await one('SELECT created_at FROM circle_enrollments WHERE circle_id=? AND student_id=?',circle.id,sid);
    const since=enrollment?String(enrollment.created_at).slice(0,10):student.joined_on||String(student.created_at).slice(0,10);
    const prefix='circle-lesson-pdf:'+circle.id+':';
    const attachments=await rows("SELECT key,value FROM settings WHERE key>=? AND key<=? AND substr(key,-5)=':name'",prefix+since,prefix+today+':name');
    const lessonPrefix='circle-lesson:'+circle.id+':';
    const lessons=await rows('SELECT key,value FROM settings WHERE key>=? AND key<=?',lessonPrefix+since,lessonPrefix+today);
    for(const lesson of lessons){
     const day=lesson.key.slice(-10);
     if(entries.some(entry=>entry.circle_id===circle.id&&entry.day===day))continue;
     const content=readLesson(lesson.value);
     if(content?.title)entries.push({circle_id:circle.id,circle_name:circle.name,day,status:null,lesson:content,pdf_name:null});
    }
    for(const attachment of attachments){
     const day=attachment.key.slice(-15,-5);
     if(entries.some(entry=>entry.circle_id===circle.id&&entry.day===day))continue;
     const lesson=await one('SELECT value FROM settings WHERE key=?','circle-lesson:'+circle.id+':'+day);
     entries.push({circle_id:circle.id,circle_name:circle.name,day,status:null,lesson:readLesson(lesson?.value),pdf_name:attachment.value});
    }
   }
   for(const entry of entries){
    if(entry.pdf_name)continue;
    const pdf=await one('SELECT value FROM settings WHERE key=?','circle-lesson-pdf:'+entry.circle_id+':'+entry.day+':name');
    entry.pdf_name=pdf?.value||null;
   }
   return json({appointments,history:entries.filter(entry=>entry.status||entry.lesson?.title||entry.pdf_name).sort((a,b)=>b.day.localeCompare(a.day)||a.circle_name.localeCompare(b.circle_name))});
  }
  if(path==='student-profile'&&method==='GET'){
   const mid=scope(params.get('mosque')||user.mosque_id),sid=text(params.get('student_id'),'الطالب',80);await studentAccess(sid,mid);
   const memory=await rows('SELECT surah,ranges,revision,updated_at FROM memorization WHERE student_id=? ORDER BY surah',sid);
   const evaluations=await rows('SELECT a.*,u.name AS teacher_name FROM assessments a LEFT JOIN users u ON u.id=a.created_by WHERE a.student_id=? ORDER BY a.day DESC,a.created_at DESC',sid);
   const circles=await rows("SELECT c.id,c.name,c.schedule,u.name AS teacher_name FROM circles c LEFT JOIN users u ON u.id=c.teacher_id AND u.active=1 AND u.cancelled_at IS NULL WHERE c.mosque_id=? AND c.status='active' AND (c.id=(SELECT circle_id FROM students WHERE id=?) OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=c.id AND ce.student_id=?)) ORDER BY c.name",mid,sid,sid);
   const encounters=await rows("SELECT cs.day,c.name AS circle_name,cr.status FROM circle_records cr JOIN circle_sessions cs ON cs.id=cr.session_id JOIN circles c ON c.id=cs.circle_id WHERE cr.student_id=? AND c.mosque_id=? ORDER BY cs.day DESC,c.name LIMIT 30",sid,mid);
   return json({circles:services.circles===false?[]:circles,encounters:services.circles===false?[]:encounters,memory:memory.map(m=>({...m,ranges:JSON.parse(m.ranges)})),assessments:evaluations});
  }
  // Memorised parts change only inside a recitation: the halaqa session on its day or an individual recitation rating, by the teacher of that session. No edits from the student's file.
  if(['memorization','memorization-batch'].includes(path)&&method==='POST')fail(403,'تعديل المحفوظ بيصير من لقاء التسميع بس، من أستاذ الطالب بيوم التسميع');
  if(path==='memorization-batch'&&method==='POST'){
   if(!['primary','supervisor','teacher'].includes(user.role))fail(403,'تحديث الحفظ من صلاحيات فريق الجهة');
   const mid=scope(body.mosque_id),sid=text(body.student_id,'الطالب',80);await studentAccess(sid,mid);await mosqueExists(mid);
   let updates:ReturnType<typeof parseMemoryUpdates>=[];try{updates=parseMemoryUpdates(body.updates)}catch(e){fail(400,(e as Error).message)}
   if(!updates?.length)return json({ok:true});
   const statements=updates.map(m=>memoryStatement(q,sid,m,user.id,now()));
   await checkedMemoryBatch(db,[...statements,audit(mid,'حُدّث مستوى الحفظ للطالب دون نقاط')],statements.map((_,i)=>i),fail);
   return json({ok:true});
  }
  if(path==='memorization'&&method==='POST'){
   const mid=scope(body.mosque_id),sid=text(body.student_id,'الطالب',80);await studentAccess(sid,mid);
   const surah=Number(body.surah),meta=SURAHS.find(s=>s.id===surah);if(!meta)fail(400,'السورة غير صالحة');
   let ranges;try{ranges=normalizeRanges(body.ranges,meta!.count)}catch(e){fail(400,(e as Error).message)}
   const revision=body.revision;if(!Number.isInteger(revision)||revision<0)fail(400,'نسخة الحفظ غير صالحة');
   await q("INSERT OR IGNORE INTO memorization (student_id,surah,ranges,revision,updated_by,updated_at) VALUES (?,?,'[]',0,?,?)",sid,surah,user.id,now()).run();
   const result=await q('UPDATE memorization SET ranges=?,revision=revision+1,updated_by=?,updated_at=? WHERE student_id=? AND surah=? AND revision=?',JSON.stringify(ranges),user.id,now(),sid,surah,revision).run();
   if(!result.meta.changes)fail(409,'تغيّر الحفظ من مستخدم آخر. حدّث الملف وحاول مجددًا');
   await audit(mid,'حُدّث حفظ سورة '+meta!.name).run();return json({ok:true,revision:revision+1});
  }
  if(path==='assessments'&&method==='POST'){
   const mid=scope(body.mosque_id),sid=text(body.student_id,'الطالب',80);await studentAccess(sid,mid);
   const surah=Number(body.surah);if(!SURAHS.some(s=>s.id===surah))fail(400,'اختر سورة للتقييم');
   const scoreKeys=['memorization','retention','tajweed','performance'];if(['maximum',...scoreKeys].some(k=>body[k]==null||body[k]===''))fail(400,'أدخل العلامات الأربع والحد الأعلى');
   const maximum=Number(body.maximum),scores=scoreKeys.map(k=>Number(body[k]));
   if(!Number.isInteger(maximum)||maximum<1||maximum>100||scores.some(n=>!Number.isInteger(n)||n<0||n>maximum))fail(400,'العلامات أعداد صحيحة بين صفر والحد الأعلى (١ إلى ١٠٠)');
   await db.batch([q('INSERT INTO assessments (id,student_id,day,surah,memorization,retention,tajweed,performance,maximum,notes,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',id(),sid,date(body.date),surah,...scores,maximum,text(body.notes,'ملاحظات التقييم',2000,false),user.id,now()),audit(mid,'سُجّل تقييم أداء الطالب')]);return json({ok:true},201);
  }

  if(path==='attendance'&&method==='POST'){
   const mid=scope(body.mosque_id),day=date(body.date);await mosqueExists(mid);
   if(!Array.isArray(body.records)||!body.records.length||body.records.length>250)fail(400,'اختر من 1 إلى 250 طالبًا');
   const statements=[];const seen=new Set<string>();
   for(const r of body.records){const sid=text(r.student_id,'الطالب',80);if(seen.has(sid))fail(400,'الطالب مكرر');seen.add(sid);await studentAccess(sid,mid);if(!['present','absent','late','excused'].includes(r.status))fail(400,'حالة حضور غير صالحة');statements.push(q('INSERT INTO attendance (id,mosque_id,student_id,day,status,created_by) VALUES (?,?,?,?,?,?) ON CONFLICT(student_id,day) DO UPDATE SET status=excluded.status,created_by=excluded.created_by',id(),mid,sid,day,r.status,user.id));}
   statements.push(audit(mid,'سُجّل حضور '+body.records.length+' طالبًا ليوم '+day));await db.batch(statements);return json({ok:true});
  }
  if(path==='progress'&&method==='POST'){
   const mid=scope(body.mosque_id),sid=text(body.student_id,'الطالب',80);const student=await studentAccess(sid,mid);
   const kind=text(body.kind,'نوع المتابعة',20);if(!['حفظ','مراجعة','درس'].includes(kind))fail(400,'نوع المتابعة غير صالح');
   const topic=text(body.topic,'موضوع المتابعة',250),score=Number(body.score);if(!Number.isInteger(score)||score<1||score>5)fail(400,'التقييم بين 1 و5');
   await db.batch([q('INSERT INTO progress (id,mosque_id,student_id,day,kind,topic,score,notes,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',id(),mid,sid,date(body.date),kind,topic,score,text(body.notes,'الملاحظات',2000,false),user.id,now()),audit(mid,'سُجّلت متابعة '+kind+' للطالب '+student.name)]);return json({ok:true},201);
  }
  fail(404,'المسار المطلوب غير موجود');
 }catch(e){
  if(e instanceof APIError)return json({error:e.message},e.status);
  const message=e instanceof Error?e.message:'';
  if(message.includes('UNIQUE constraint')||(e as {code?:string})?.code==='23505')return json({error:'هذا الاسم أو السجل مستخدم مسبقًا. حدّث الصفحة وحاول مجددًا.'},409);
  console.error('Siraj request failed',message.replace(/data:image[^ ]+/g,'[image]'));
  return json({error:'تعذّر إتمام العملية. حاول مجددًا.'},500);
 }
}
