'use client';
/**
 * «بيانات الدخول» for a mosque or platform account: the person changes their own username or password.
 * Both need the current password. The platform owner keeps seeing the new details in the credential views.
 */
import {useState} from 'react';
import {KeyRound,AtSign} from 'lucide-react';
import {PasswordField} from './password-field';

async function post(path:string,body:Record<string,string>){
 const r=await fetch('/api/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d:any=await r.json().catch(()=>({}));if(!r.ok)throw Error(String(d?.error||'حدث خطأ. حاول مرة أخرى.'));return d;
}

export function SignInDetails({username}:{username:string}){
 const [open,setOpen]=useState<''|'username'|'password'>(''),[login,setLogin]=useState(username),[current,setCurrent]=useState(''),[next,setNext]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState('');
 const close=()=>{setOpen('');setCurrent('');setNext('');setError('')};
 const save=async()=>{if(busy)return;setBusy(true);setError('');
  try{
   if(open==='username'){const d=await post('auth/username',{username:next.trim().toLowerCase(),current_password:current});setLogin(d.username||next.trim().toLowerCase());setDone('غُيّر اسم المستخدم.')}
   else{await post('auth/password',{current_password:current,new_password:next});setDone('غُيّرت كلمة المرور.')}
   close()}catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 return <section className="sj-glass sj-card">
  <div className="sj-card-head"><h3>بيانات الدخول</h3><KeyRound size={18}/></div>
  <dl className="sj-facts"><div><dt>اسم المستخدم</dt><dd>{/^m-/.test(login)?<span className="sj-hint">لم تختر اسم مستخدم بعد</span>:<bdi dir="ltr">{login}</bdi>}</dd></div></dl>
  {done&&!open&&<p className="sj-hint" role="status">{done}</p>}
  {!open?<div className="sj-account-actions">
   <button type="button" className="sj-btn ghost" onClick={()=>{setDone('');setNext('');setOpen('username')}}><AtSign size={16}/>غيّر اسم المستخدم</button>
   <button type="button" className="sj-btn ghost" onClick={()=>{setDone('');setNext('');setOpen('password')}}><KeyRound size={16}/>غيّر كلمة المرور</button>
  </div>:<div className="sj-reply">
   {open==='username'
    ?<label className="glass-input"><input value={next} onChange={e=>setNext(e.target.value)} placeholder="اسم المستخدم الجديد" aria-label="اسم المستخدم الجديد" dir="ltr" autoCapitalize="none" autoComplete="username" maxLength={40}/></label>
    :<PasswordField value={next} onChange={e=>setNext(e.target.value)} placeholder="كلمة المرور الجديدة (8 أحرف أو أكثر)" aria-label="كلمة المرور الجديدة" autoComplete="new-password"/>}
   <PasswordField value={current} onChange={e=>setCurrent(e.target.value)} placeholder="كلمة المرور الحالية" aria-label="كلمة المرور الحالية" autoComplete="current-password"/>
   {open==='username'&&<p className="sj-hint">أحرف إنجليزية وأرقام فقط، ويمكن استعمال النقطة. مثلًا: ahmad.k</p>}
   {error&&<p className="sj-email-error" role="alert">{error}</p>}
   <div className="sj-account-actions"><button type="button" className="sj-btn" disabled={busy||!current||(open==='username'?next.trim().length<3:next.length<8)} onClick={save}>احفظ</button><button type="button" className="sj-btn ghost" onClick={close}>تراجع</button></div>
  </div>}
 </section>;
}
