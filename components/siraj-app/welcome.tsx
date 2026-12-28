'use client';
import {useState} from 'react';
import {LogIn,MailPlus,ArrowLeft} from 'lucide-react';
import {LANGS,VERSION,type Lang} from '../../lib/i18n';
import {type MeState} from '../../lib/siraj-me';
import {SirajMark} from './shared';
import {EmailSheet} from './email-account';

/** Picking a language saves it and opens the app again in that language. */
export function pickLang(update:(fn:(s:MeState)=>MeState)=>void,l:Lang){update(s=>({...s,lang:l,trans:l!=='ar'}));window.setTimeout(()=>location.reload(),60)}

export function LangChips({value,onPick}:{value:Lang;onPick:(l:Lang)=>void}){
 return <div className="sj-lang-grid" data-keep>{LANGS.map(l=><button key={l.code} type="button" lang={l.code} dir={l.dir} className={value===l.code?'on':''} aria-pressed={value===l.code} onClick={()=>value!==l.code&&onPick(l.code)}>{l.name}</button>)}</div>;
}

export const versionLabel=()=>`سِراج ${VERSION.number} «${VERSION.name}»`;

/** First open without an account: pick a language, say your name, and start. Nothing here goes to the server. */
export function Welcome({me,update,onDone}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;onDone:()=>void}){
 const [name,setName]=useState(me.name||''),[sheet,setSheet]=useState<'signup'|'login'|null>(null);
 const start=()=>{update(s=>({...s,name:name.trim().slice(0,40)||undefined,onboarded:true}));onDone()};
 return <div className="sj-welcome" role="dialog" aria-modal="true" aria-label="أهلا فيك بسِراج">
  <div className="sj-welcome-card sj-glass">
   <span className="sj-welcome-mark"><SirajMark size={46}/></span>
   <h1>أهلا فيك بسِراج</h1>
   <p className="sj-welcome-lead">قرآنك وصلاتك وأذكارك وحلقتك، بمكان واحد.</p>
   <h3>اختار لغتك</h3>
   <LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l)}/>
   <h3>عرّفنا عن حالك</h3>
   <label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')start()}} placeholder="اسمك" aria-label="اسمك" autoComplete="given-name"/></label>
   <button type="button" className="sj-btn wide sj-welcome-go" onClick={start}>ابدأ بدون حساب<ArrowLeft size={17}/></button>
   <p className="sj-hint">بدون حساب، سجلّك بيضلّ محفوظ على هالجهاز بس.</p>
   <div className="sj-welcome-row">
    <button type="button" className="sj-btn ghost" onClick={()=>setSheet('login')}><LogIn size={16}/>ادخل بحسابك</button>
    <button type="button" className="sj-btn ghost" onClick={()=>setSheet('signup')}><MailPlus size={16}/>حساب بالإيميل</button>
   </div>
   <p className="sj-source">{versionLabel()}</p>
  </div>
  {sheet&&<EmailSheet start={sheet} name={name} onClose={()=>setSheet(null)}/>}
 </div>;
}
