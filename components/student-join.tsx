'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {UserRoundPlus,Copy,Check,LogIn,AlertCircle} from 'lucide-react';
import {STUDENT_FORM,TEACHER_FORM,FieldInput,fieldShown,type Section} from './registration-forms';

const REQUIRED=new Set(['name','english_name','birth','phone']);
const FORMS:Record<'student'|'teacher',Section[]>={student:STUDENT_FORM,teacher:TEACHER_FORM.filter(s=>!s.internal)};
async function post(body:Record<string,unknown>){
 const r=await fetch('/api/join',{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d:any=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(d.error||'صار خطأ. جرّب مرّة تانية.'),{status:r.status});return d;
}
const clock=(ms:number)=>{try{return new Intl.DateTimeFormat('ar-LB',{timeZone:'Asia/Beirut',hour:'numeric',minute:'2-digit'}).format(new Date(ms))}catch{return ''}};

/** Public page: a student fills their form from a one-time link and gets their Siraj login. */
export default function StudentJoin(){
 const [token,setToken]=useState(''),[state,setState]=useState<'loading'|'form'|'gone'|'done'>('loading');
 const [mosque,setMosque]=useState<{name:string;logo:string|null}|null>(null),[deadline,setDeadline]=useState(0),[kind,setKind]=useState<'student'|'teacher'>('student');
 const [values,setValues]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [login,setLogin]=useState<{username:string;password:string}|null>(null),[copied,setCopied]=useState('');
 useEffect(()=>{
  const t=location.hash.replace(/^#/,'').trim();
  // Keep the link out of the address bar once it's read.
  if(t)history.replaceState(null,'',location.pathname);
  setToken(t);
  if(!/^[a-f0-9]{64}$/.test(t)){setError('اللينك ناقص أو مش صحيح. اطلب لينك جديد من المشرف.');setState('gone');return}
  post({action:'check',token:t}).then(d=>{setMosque(d.mosque);setKind(d.kind==='teacher'?'teacher':'student');setDeadline(d.deadline);setState('form')}).catch(e=>{setError(e.message);setState('gone')});
 },[]);
 async function submit(e:FormEvent){
  e.preventDefault();setError('');
  const missing=[...REQUIRED].filter(k=>!values[k]?.trim());
  if(missing.length)return setError('عبّي الخانات اللي عليها نجمة: الاسم الثلاثي، الاسم بالإنكليزي، تاريخ الولادة، ورقم الهاتف.');
  if(!window.confirm('متأكّد إنو المعلومات صحيحة؟ بعد الحفظ اللينك بيوقف.'))return;
  setBusy(true);
  try{const sent=Object.fromEntries(FORMS[kind].flatMap(s=>s.fields).filter(f=>fieldShown(f,values)&&values[f.key]).map(f=>[f.key,values[f.key]]));const d=await post({action:'register',token,values:sent});setLogin(d.credentials);setState('done');window.scrollTo({top:0,behavior:'smooth'})}
  catch(e){const err=e as Error&{status?:number};setError(err.message);if(err.status===410||err.status===404)setState('gone')}
  finally{setBusy(false)}
 }
 async function copy(v:string,label:string){try{await navigator.clipboard.writeText(v);setCopied(label);setTimeout(()=>setCopied(''),2500)}catch{}}
 return <div className="about-public student-join">
  <header><a href="/" className="student-home-brand" aria-label="سِراج">سِراج</a></header>
  <main>
   {state==='loading'&&<p className="muted" role="status">عم نفتح الاستمارة…</p>}
   {state==='gone'&&<section className="registration-sheet join-message"><AlertCircle size={28}/><h2>ما فينا نفتح الاستمارة</h2><p>{error}</p></section>}
   {state==='done'&&login&&<section className="registration-sheet join-message" role="status">
    <Check size={30}/><h2>أهلا وسهلا بـ{mosque?.name}!</h2>
    <p>صار عندك حساب {kind==='teacher'?'معلّم ':''}على سراج. صوّر هالشاشة أو انسخ المعلومات، لأنها ما رح تبيّن مرّة تانية.</p>
    <div className="join-login">
     <div><span>اسم الدخول</span><strong dir="ltr">{login.username}</strong><button type="button" className="btn secondary" onClick={()=>copy(login.username,'u')}>{copied==='u'?<Check size={15}/>:<Copy size={15}/>}انسخ</button></div>
     <div><span>كلمة السر</span><strong dir="ltr">{login.password}</strong><button type="button" className="btn secondary" onClick={()=>copy(login.password,'p')}>{copied==='p'?<Check size={15}/>:<Copy size={15}/>}انسخ</button></div>
    </div>
    <p className="muted">إذا ضيّعتهن، المشرف الأساسي بالمسجد بيقدر يرجعلك ياهن.{kind==='teacher'?' الحلقات بيوزّعها المشرف بعدين.':''}</p>
    <a className="btn primary" href="/app?tab=me&signin=1"><LogIn size={16}/>ادخل على سراج</a>
   </section>}
   {state==='form'&&<form className="registration-sheet" onSubmit={submit} noValidate>
    <header className="registration-sheet-head">
     {mosque?.logo?<img src={mosque.logo} alt="" width={48} height={48} style={{borderRadius:12,objectFit:'contain'}}/>:<span className="tool-ico"><UserRoundPlus size={22}/></span>}
     <div><span className="eyebrow">{mosque?.name}</span><h3>{kind==='teacher'?'استمارة توظيف معلّمة':'استمارة تسجيل طالب'}</h3><small>عبّي معلوماتك وبيصير عندك حساب بسراج دغري{deadline?' · اللينك شغّال لحدّ الساعة '+clock(deadline):''}</small></div>
    </header>
    <p className="muted">الخانات اللي عليها <b className="req">*</b> لازم تتعبّى. الباقي إذا بتعرفه.</p>
    {FORMS[kind].map((s,i)=><section className="registration-section" key={s.title}>
     <h4><b>{i+1}</b>{s.title}</h4>
     <div className="registration-grid">{s.fields.filter(f=>fieldShown(f,values)).map(f=><FieldInput key={f.key} field={f} required={REQUIRED.has(f.key)} value={values[f.key]||''} onChange={v=>{setValues(c=>({...c,[f.key]:v}));setError('')}}/>)}</div>
    </section>)}
    {error&&<p className="error" role="alert">{error}</p>}
    <button type="submit" className="btn primary" disabled={busy}><UserRoundPlus size={16}/>{busy?'عم نسجّل…':'سجّلني'}</button>
   </form>}
  </main>
 </div>;
}
