'use client';
import {useState,type InputHTMLAttributes} from 'react';
import {Eye,EyeOff} from 'lucide-react';

/** A password box in the app's glass style, with an eye to show or hide what was typed. */
export function PasswordField(props:Omit<InputHTMLAttributes<HTMLInputElement>,'type'>){
 const [shown,setShown]=useState(false);
 return <label className="glass-input sj-password"><input {...props} type={shown?'text':'password'} dir="ltr"/>
  <button type="button" className="sj-eye" aria-label={shown?'إخفاء كلمة المرور':'إظهار كلمة المرور'} aria-pressed={shown} onClick={()=>setShown(v=>!v)}>{shown?<EyeOff size={18}/>:<Eye size={18}/>}</button></label>;
}
