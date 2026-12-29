'use client';
import {useState} from 'react';
import {LogIn,MailPlus,ArrowLeft,ArrowRight,Building2,MapPin} from 'lucide-react';
import {LANGS,VERSION,type Lang} from '../../lib/i18n';
import {type MeState} from '../../lib/siraj-me';
import {CITIES} from '../../lib/prayer-calc';
import {SirajMark,ar} from './shared';
import {EmailSheet} from './email-account';

/** Picking a language saves it and opens the app again in that language. */
export function pickLang(update:(fn:(s:MeState)=>MeState)=>void,l:Lang,extra?:Partial<MeState>){update(s=>({...s,...extra,lang:l,trans:l!=='ar'}));window.setTimeout(()=>location.reload(),60)}

export function LangChips({value,onPick}:{value:Lang;onPick:(l:Lang)=>void}){
 return <div className="sj-lang-grid" data-keep>{LANGS.map(l=><button key={l.code} type="button" lang={l.code} dir={l.dir} className={value===l.code?'on':''} aria-pressed={value===l.code} onClick={()=>value!==l.code&&onPick(l.code)}>{l.name}</button>)}</div>;
}

export const versionLabel=()=>`سِراج ${VERSION.number} «${VERSION.name}»`;

const STEPS=4;
/**
 * First open: name and age, city, language, then the choice to go on without an account
 * or with one (a mosque account, or a new personal account that takes these details with it).
 * Nothing here goes to the server until the person makes an account.
 */
export function Welcome({me,update,onDone}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;onDone:()=>void}){
 const [step,setStep]=useState(Math.min(STEPS-1,me.welcomeStep||0)),[name,setName]=useState(me.name||''),[age,setAge]=useState(me.age?String(me.age):'');
 const [city,setCity]=useState(me.city&&me.city!=='here'?me.city:'saida'),[sheet,setSheet]=useState<'signup'|'login'|null>(null),[error,setError]=useState('');
 const details=():Partial<MeState>=>{const n=Number(age);return {name:name.trim().slice(0,60)||undefined,age:n>=4&&n<=110?Math.round(n):undefined,city}};
 const save=(extra:Partial<MeState>={})=>update(s=>({...s,...details(),...extra}));
 const next=()=>{
  if(step===0&&!name.trim()){setError('اكتب اسمك لنناديك فيه.');return}
  if(step===0&&age&&!(Number(age)>=4&&Number(age)<=110)){setError('اكتب عمرك بالأرقام.');return}
  setError('');save({welcomeStep:step+1});setStep(step+1)};
 const back=()=>{setError('');setStep(Math.max(0,step-1))};
 const start=()=>{save({onboarded:true,welcomeStep:undefined});onDone()};
 return <div className="sj-welcome" role="dialog" aria-modal="true" aria-label="أهلا فيك بسِراج">
  <div className="sj-welcome-card sj-glass">
   <span className="sj-welcome-mark"><SirajMark size={46}/></span>
   <ol className="sj-steps" aria-label={`الخطوة ${ar(step+1)} من ${ar(STEPS)}`}>{Array.from({length:STEPS},(_,i)=><li key={i} className={i<=step?'on':''}/>)}</ol>
   {step===0&&<>
    <h1>بماذا نناديك؟</h1>
    <p className="sj-welcome-lead">قرآنك وصلاتك وأذكارك وحلقتك، بمكان واحد.</p>
    <label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')next()}} placeholder="اسمك الكامل" aria-label="اسمك الكامل" autoComplete="name" autoFocus/></label>
    <label className="glass-input"><input value={age} onChange={e=>setAge(e.target.value.replace(/\D/g,'').slice(0,3))} onKeyDown={e=>{if(e.key==='Enter')next()}} placeholder="عمرك" aria-label="عمرك" inputMode="numeric"/></label>
   </>}
   {step===1&&<>
    <h1>وين ساكن؟</h1>
    <p className="sj-welcome-lead">منحسب أوقات الصلاة على مدينتك.</p>
    <div className="sj-city-grid">{CITIES.map(c=><button key={c.id} type="button" className={city===c.id?'on':''} aria-pressed={city===c.id} onClick={()=>setCity(c.id)}><MapPin size={15}/>{c.name}</button>)}</div>
   </>}
   {step===2&&<>
    <h1>اختار لغتك</h1>
    <p className="sj-welcome-lead">القرآن والأذكار بيضلّوا بالعربي.</p>
    <LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l,{...details(),welcomeStep:3})}/>
   </>}
   {step===3&&<>
    <h1>كيف بدّك تكمّل؟</h1>
    <p className="sj-welcome-lead">بالحساب، صلاتك ووردك ونقاطك بيضلّوا محفوظين على أي جهاز.</p>
    <button type="button" className="sj-choice" onClick={()=>setSheet('signup')}><MailPlus size={22}/><span><b>اعمل حساب شخصي</b><small>بالإيميل، واسمك ومدينتك بينضافوا لحالهم.</small></span><ArrowLeft size={17}/></button>
    <a className="sj-choice" href="/?login=1"><Building2 size={22}/><span><b>عندي حساب من المسجد</b><small>اسم المستخدم وكلمة السر اللي عطاك ياهن المسجد.</small></span><ArrowLeft size={17}/></a>
    <button type="button" className="sj-btn wide sj-welcome-go" onClick={start}>تابع بدون حساب<ArrowLeft size={17}/></button>
    <p className="sj-hint">بدون حساب، سجلّك بيضلّ محفوظ على هالجهاز بس.</p>
    <button type="button" className="sj-hint sj-email-link" onClick={()=>setSheet('login')}><LogIn size={14}/>عندي حساب شخصي</button>
   </>}
   {error&&<p className="sj-email-error" role="alert">{error}</p>}
   {step<3&&<div className={'sj-welcome-row'+(step===0?' one':'')}>
    {step>0&&<button type="button" className="sj-btn ghost" onClick={back}><ArrowRight size={16}/>رجوع</button>}
    <button type="button" className="sj-btn sj-welcome-go" onClick={next}>{step===2?'كمّل بالعربي':'التالي'}<ArrowLeft size={16}/></button>
   </div>}
   {step===3&&<button type="button" className="sj-btn ghost sj-welcome-back" onClick={back}><ArrowRight size={16}/>رجوع</button>}
   <p className="sj-source">{versionLabel()}</p>
  </div>
  {sheet&&<EmailSheet start={sheet} name={name} onClose={()=>setSheet(null)}/>}
 </div>;
}
