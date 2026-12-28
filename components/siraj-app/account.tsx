'use client';
import {useState} from 'react';
import {LogIn,MapPin,LocateFixed,Trash2,ChevronLeft,ShieldCheck,Compass,Volume2,VolumeX,Languages,MailPlus} from 'lucide-react';
import {LangChips,pickLang,versionLabel} from './welcome';
import {fx,soundOn,setSoundOn} from './feedback';
import {CITIES} from '../../lib/prayer-calc';
import {type MeState} from '../../lib/siraj-me';
import {SirajMark,type AppUser} from './shared';

const ROLE:Record<string,string>={student:'طالب',teacher:'معلّم',supervisor:'مشرف',primary:'المشرف الأساسي',admin:'مدير المنصّة',platform_supervisor:'مشرف المنصّة'};
export function AccountTab({me,user,update,reset,openQibla}:{me:MeState;user:AppUser;update:(fn:(s:MeState)=>MeState)=>void;reset:()=>void;openQibla:()=>void}){
 const [locating,setLocating]=useState(''),[name,setName]=useState(me.name||''),[sure,setSure]=useState(false);
 const locate=()=>{if(!navigator.geolocation){setLocating('جهازك ما بيدعم تحديد الموقع');return}setLocating('عم نحدّد موقعك…');
  navigator.geolocation.getCurrentPosition(p=>{update(s=>({...s,city:'here',coords:{lat:+p.coords.latitude.toFixed(3),lng:+p.coords.longitude.toFixed(3)}}));setLocating('')},()=>setLocating('ما قدرنا نحدّد موقعك. اختار مدينة.'),{timeout:12000,maximumAge:3600000})};
 const display=user?.name||me.name||'';
 return <div className="sj-page">
  <header className="sj-top"><div><h1>حسابي</h1></div></header>
  <section className="sj-hero sj-profile">
   <span className="sj-hero-rays" aria-hidden="true"/>
   <span className="sj-profile-mark">{display?display.trim()[0]:<SirajMark size={34} light/>}</span>
   <div><h2>{display||'زائر'}</h2><p>{user?ROLE[user.role]||'حساب سراج':'عم تتصفّح سراج زائر. سجلّك محفوظ على هالجهاز.'}</p></div>
  </section>
  {user?<a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><ShieldCheck size={20}/></span><span><b>لوحة سراج</b><small>حلقاتك وإدارة المسجد</small></span><ChevronLeft size={18}/></a>
  :<a className="sj-glass sj-card sj-join" href="/?login=1"><span className="sj-join-icon"><LogIn size={20}/></span><span><b>ادخل بحساب مسجدك</b><small>لتتابع حلقتك وتسميعك وتاخد مواقيت مسجدك.</small></span><ChevronLeft size={18}/></a>}
  {!user&&<section className="sj-glass sj-card"><div className="sj-card-head"><h3>شو منناديك؟</h3></div><label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onBlur={()=>update(s=>({...s,name:name.trim().slice(0,40)||undefined}))} placeholder="اسمك (اختياري)" aria-label="اسمك"/></label></section>}
  {!user&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>مواقيت الصلاة</h3><MapPin size={18}/></div>
   <div className="sj-chips">{CITIES.map(c=><button key={c.id} type="button" className={me.city===c.id?'on':''} onClick={()=>update(s=>({...s,city:c.id}))}>{c.name}</button>)}<button type="button" className={me.city==='here'?'on':''} onClick={locate}><LocateFixed size={15}/>موقعي</button></div>
   <p className="sj-hint">{locating||'المواقيت محسوبة على الجهاز وتقريبية. لما تدخل بحساب مسجدك بتطلعلك مواقيت مسجدك.'}</p>
  </section>}
  <section className="sj-glass sj-card"><div className="sj-card-head"><h3>اللغة</h3><Languages size={18}/></div><LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l)}/></section>
  {!user&&<div className="sj-glass sj-card sj-join is-soon" aria-disabled="true"><span className="sj-join-icon"><MailPlus size={20}/></span><span><b>احفظ سجلّك بحساب</b><small>حساب بالإيميل وكلمة سر، وسجلّك بيضلّ معك على أي جهاز. قريبًا.</small></span></div>}
  <SoundRow/>
  <button type="button" className="sj-glass sj-card sj-join" onClick={openQibla}><span className="sj-join-icon"><Compass size={20}/></span><span><b>اتجاه القبلة</b><small>بوصلة بتدلّك عالكعبة من مكانك</small></span><ChevronLeft size={18}/></button>
  <button type="button" className="sj-btn danger wide" onClick={()=>{if(!sure){setSure(true);window.setTimeout(()=>setSure(false),4000);return}setSure(false);reset()}}><Trash2 size={16}/>{sure?'متأكد؟ كبوس كمان مرّة، ما بيرجع':'امسح سجلّي من هالجهاز'}</button>
  <p className="sj-source">{versionLabel()}</p>
 </div>;
}

function SoundRow(){
 const [on,setOn]=useState(()=>typeof window==='undefined'?true:soundOn());
 return <section className="sj-glass sj-card sj-sound-row">
  <span className="sj-join-icon">{on?<Volume2 size={20}/>:<VolumeX size={20}/>}</span>
  <span><b>الأصوات</b><small>رنّة لما تخلّص ذكر، أو تثبت عالقبلة</small></span>
  <button type="button" className={'sj-switch '+(on?'on':'')} role="switch" aria-checked={on} aria-label="الأصوات" onClick={()=>{const v=!on;setOn(v);setSoundOn(v);if(v)fx('done')}}><span/></button>
 </section>;
}
