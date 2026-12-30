'use client';
import {useState,type KeyboardEvent} from 'react';
import {X,MailCheck,LogIn,UserPlus} from 'lucide-react';
import {lang} from '../../lib/i18n';
import {PasswordField} from './password-field';
import {Layer,useScrollLock} from './shared';

type Mode='signup'|'code'|'login';

async function post(path:string,body:Record<string,unknown>){
 const r=await fetch('/api/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d:any=await r.json().catch(()=>({}));
 if(!r.ok){throw new Error(String(d?.error||'حدث خطأ. حاول مرة أخرى.').split('\n')[0])}
 return d;
}

/**
 * Personal account by email: sign up (name, email, own password) and confirm with the
 * six-digit code that comes by email, or sign in. After either, the page opens again
 * signed in, and the device's log is saved to the account.
 */
export function EmailSheet({start,name:initialName,onClose}:{start:Mode;name?:string;onClose:()=>void}){
 useScrollLock();
 const [mode,setMode]=useState<Mode>(start),[name,setName]=useState(initialName||''),[handle,setHandle]=useState(''),[email,setEmail]=useState(''),[pw,setPw]=useState(''),[code,setCode]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('');
 const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');try{await fn()}catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 const signup=()=>run(async()=>{await post('account/register',{name:name.trim(),username:handle.trim().toLowerCase(),email:email.trim(),password:pw,lang:lang()});setNote('');setMode('code')});
 const verify=()=>run(async()=>{await post('account/verify',{email:email.trim(),code});location.replace('/app?tab=me')});
 const resend=()=>run(async()=>{await post('account/resend',{email:email.trim()});setNote('أرسلنا إليك رمزًا جديدًا.')});
 const login=()=>run(async()=>{await post('auth/login',{username:email.trim(),password:pw});location.replace('/app?tab=me')});
 const enter=(fn:()=>void)=>(e:KeyboardEvent)=>{if(e.key==='Enter')fn()};
 return <Layer><div className="sj-welcome sj-email" role="dialog" aria-modal="true" aria-label="حساب بالبريد الإلكتروني" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}} onKeyDown={e=>{if(e.key==="Escape"&&!busy){e.stopPropagation();onClose()}}}>
  <div className="sj-welcome-card sj-glass">
   <button type="button" className="sj-email-close" aria-label="إغلاق" onClick={onClose}><X size={18}/></button>
   <span className="sj-welcome-mark">{mode==='code'?<MailCheck size={30}/>:mode==='login'?<LogIn size={28}/>:<UserPlus size={28}/>}</span>
   {mode!=='code'&&<div className="sj-seg sj-email-tabs" role="tablist">
    <button type="button" role="tab" aria-selected={mode==='signup'} className={mode==='signup'?'on':''} onClick={()=>{setMode('signup');setError('')}}>أنشئ حسابًا</button>
    <button type="button" role="tab" aria-selected={mode==='login'} className={mode==='login'?'on':''} onClick={()=>{setMode('login');setError('')}}>ادخل</button>
   </div>}
   {mode==='signup'&&<>
    <h1>حساب بالبريد الإلكتروني</h1>
    <p className="sj-welcome-lead">يُحفظ سجلّك على هذا الجهاز في حسابك، ويبقى معك على أي جهاز.</p>
    <label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} placeholder="اسمك" aria-label="اسمك" autoComplete="name"/></label>
    <label className="glass-input"><input value={handle} onChange={e=>setHandle(e.target.value.replace(/\s/g,''))} placeholder="اسم المستخدم (اختياري)" aria-label="اسم المستخدم" dir="ltr" autoCapitalize="none" autoComplete="username" maxLength={30}/></label>
    <label className="glass-input"><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="الإيميل" aria-label="الإيميل" type="email" inputMode="email" autoComplete="email" dir="ltr"/></label>
    <PasswordField value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={enter(signup)} placeholder="كلمة المرور (8 أحرف أو أكثر)" aria-label="كلمة السر" autoComplete="new-password"/>
    <button type="button" className="sj-btn wide sj-welcome-go" disabled={busy} onClick={signup}>{busy?'لحظة…':'أرسل لي رمز التأكيد'}</button>
   </>}
   {mode==='code'&&<>
    <h1>رمز التأكيد</h1>
    <p className="sj-welcome-lead">أرسلنا إليك رمزًا من 6 أرقام على بريدك الإلكتروني.</p>
    <p className="sj-email-to" data-keep dir="ltr">{email.trim()}</p>
    <label className="glass-input"><input className="sj-code-input" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} onKeyDown={enter(verify)} placeholder="000000" aria-label="رمز التأكيد" inputMode="numeric" autoComplete="one-time-code" dir="ltr"/></label>
    <button type="button" className="sj-btn wide sj-welcome-go" disabled={busy||code.length!==6} onClick={verify}>{busy?'لحظة…':'أكّد الحساب'}</button>
    <div className="sj-welcome-row">
     <button type="button" className="sj-btn ghost" disabled={busy} onClick={resend}>أرسل رمزًا جديدًا</button>
     <button type="button" className="sj-btn ghost" disabled={busy} onClick={()=>{setMode('signup');setCode('');setError('')}}>رجوع</button>
    </div>
    <p className="sj-hint">لم يصلك؟ تحقّق من مجلد الرسائل غير المرغوب فيها (Spam).</p>
   </>}
   {mode==='login'&&<>
    <h1>تسجيل الدخول</h1>
    <p className="sj-welcome-lead">حسابك الشخصي أو حساب المسجد، من هنا.</p>
    <label className="glass-input"><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="البريد الإلكتروني أو اسم المستخدم" aria-label="البريد الإلكتروني أو اسم المستخدم" autoComplete="username" dir="ltr"/></label>
    <PasswordField value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={enter(login)} placeholder="كلمة المرور" aria-label="كلمة المرور" autoComplete="current-password"/>
    <button type="button" className="sj-btn wide sj-welcome-go" disabled={busy} onClick={login}>{busy?'لحظة…':'دخول'}</button>
    <p className="sj-hint">لحساب المسجد، اكتب اسم المستخدم وكلمة المرور اللذين أعطاك إياهما المسجد.</p>
   </>}
   {note&&<p className="sj-hint" role="status">{note}</p>}
   {error&&<p className="sj-email-error" role="alert">{error}</p>}
  </div>
 </div></Layer>;
}
