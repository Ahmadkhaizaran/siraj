'use client';
import {useState} from 'react';
import {LogIn,MailPlus,ArrowLeft,ArrowRight,MapPin,LocateFixed} from 'lucide-react';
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
 * First open: the account question comes first («هل لديك حساب؟»). A new personal account or any existing
 * account (personal or the mosque's) signs in from the same sheet. Going on without an account asks for the
 * name and age, the language, then where the person lives (a Lebanese city, or the phone's location abroad).
 * Nothing here goes to the server until the person makes an account.
 */
export function Welcome({me,update,onDone}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;onDone:()=>void}){
 const [step,setStep]=useState(Math.min(STEPS-1,me.welcomeStep||0)),[name,setName]=useState(me.name||''),[age,setAge]=useState(me.age?String(me.age):'');
 const [city,setCity]=useState(me.city||'saida'),[coords,setCoords]=useState(me.coords),[sheet,setSheet]=useState<'signup'|'login'|null>(null),[error,setError]=useState(''),[locating,setLocating]=useState('');
 const details=():Partial<MeState>=>{const n=Number(age);return {name:name.trim().slice(0,60)||undefined,age:n>=4&&n<=110?Math.round(n):undefined,city,...(city==='here'&&coords?{coords}:{})}};
 const save=(extra:Partial<MeState>={})=>update(s=>({...s,...details(),...extra}));
 const next=()=>{
  if(step===1&&!name.trim()){setError('اكتب اسمك لنناديك به.');return}
  if(step===1&&age&&!(Number(age)>=4&&Number(age)<=110)){setError('اكتب عمرك بالأرقام.');return}
  setError('');save({welcomeStep:step+1});setStep(step+1)};
 const back=()=>{setError('');setStep(Math.max(0,step-1))};
 const start=()=>{if(city==='here'&&!coords){setError('حدّد موقعك أولًا، أو اختر مدينة.');return}save({onboarded:true,welcomeStep:undefined});onDone()};
 const locate=()=>{if(!navigator.geolocation){setLocating('جهازك لا يدعم تحديد الموقع.');return}setLocating('نحدّد موقعك…');
  navigator.geolocation.getCurrentPosition(p=>{setCoords({lat:+p.coords.latitude.toFixed(3),lng:+p.coords.longitude.toFixed(3)});setCity('here');setLocating('');setError('')},()=>setLocating('لم نتمكّن من تحديد موقعك. اسمح لسراج باستخدام الموقع من إعدادات المتصفح.'),{timeout:15000,maximumAge:600000})};
 return <div className="sj-welcome" role="dialog" aria-modal="true" aria-label="أهلًا بك في سِراج">
  <div className="sj-welcome-card sj-glass">
   <span className="sj-welcome-mark"><SirajMark size={46}/></span>
   {step>0&&<ol className="sj-steps" aria-label={`الخطوة ${ar(step)} من ${ar(STEPS-1)}`}>{Array.from({length:STEPS-1},(_,i)=><li key={i} className={i<step?'on':''}/>)}</ol>}
   {step===0&&<>
    <h1>هل لديك حساب؟</h1>
    <p className="sj-welcome-lead">قرآنك وصلاتك وأذكارك وحلقتك، في مكان واحد.</p>
    <button type="button" className="sj-choice" onClick={()=>setSheet('signup')}><MailPlus size={22}/><span><b>أنشئ حسابًا شخصيًا</b><small>بالبريد الإلكتروني وكلمة المرور، ويبقى سجلك معك على كل أجهزتك.</small></span><ArrowLeft size={17}/></button>
    <button type="button" className="sj-choice" onClick={()=>setSheet('login')}><LogIn size={22}/><span><b>لدي حساب شخصي أو حساب من المسجد</b><small>بالبريد الإلكتروني، أو باسم المستخدم الذي أعطاك إياه المسجد.</small></span><ArrowLeft size={17}/></button>
    <button type="button" className="sj-btn wide sj-welcome-go" onClick={()=>{setError('');save({welcomeStep:1});setStep(1)}}>تابع بدون حساب<ArrowLeft size={17}/></button>
    <p className="sj-hint">يُحفظ سجلك على هذا الجهاز فقط.</p>
   </>}
   {step===1&&<>
    <h1>بماذا نناديك؟</h1>
    <p className="sj-welcome-lead">اكتب اسمك بالعربية أو بالأحرف اللاتينية.</p>
    <label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')next()}} placeholder="اسمك" aria-label="اسمك" autoComplete="name" autoFocus/></label>
    <label className="glass-input"><input value={age} onChange={e=>setAge(e.target.value.replace(/\D/g,'').slice(0,3))} onKeyDown={e=>{if(e.key==='Enter')next()}} placeholder="عمرك" aria-label="عمرك" inputMode="numeric"/></label>
   </>}
   {step===2&&<>
    <h1>اختر لغتك</h1>
    <p className="sj-welcome-lead">يبقى القرآن والأذكار بالعربية.</p>
    <LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l,{...details(),welcomeStep:3})}/>
   </>}
   {step===3&&<>
    <h1>أين تسكن؟</h1>
    <p className="sj-welcome-lead">نحسب مواقيت الصلاة على منطقتك.</p>
    <h3>في لبنان</h3>
    <div className="sj-city-grid">{CITIES.map(c=><button key={c.id} type="button" className={city===c.id?'on':''} aria-pressed={city===c.id} onClick={()=>{setCity(c.id);setError('')}}><MapPin size={15}/>{c.name}</button>)}</div>
    <h3>خارج لبنان</h3>
    <button type="button" className={'sj-choice'+(city==='here'?' on':'')} onClick={locate}><LocateFixed size={22}/><span><b>{city==='here'&&coords?'تمّ تحديد موقعك':'استخدم موقعي'}</b><small>{locating||'نحسب مواقيت الصلاة على موقعك وتوقيت هاتفك.'}</small></span></button>
    <button type="button" className="sj-btn wide sj-welcome-go" onClick={start}>ابدأ<ArrowLeft size={17}/></button>
   </>}
   {error&&<p className="sj-email-error" role="alert">{error}</p>}
   {(step===1||step===2)&&<div className="sj-welcome-row">
    <button type="button" className="sj-btn ghost" onClick={back}><ArrowRight size={16}/>رجوع</button>
    <button type="button" className="sj-btn sj-welcome-go" onClick={next}>{step===2?'تابع بالعربية':'التالي'}<ArrowLeft size={16}/></button>
   </div>}
   {step===3&&<button type="button" className="sj-btn ghost sj-welcome-back" onClick={back}><ArrowRight size={16}/>رجوع</button>}
   <p className="sj-source">{versionLabel()}</p>
  </div>
  {sheet&&<EmailSheet start={sheet} name={name} onClose={()=>setSheet(null)}/>}
 </div>;
}
