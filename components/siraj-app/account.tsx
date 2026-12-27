'use client';
import {useState} from 'react';
import {useTheme} from 'next-themes';
import {LogIn,MapPin,LocateFixed,Trash2,ChevronLeft,ShieldCheck,Compass} from 'lucide-react';
import {CITIES} from '../../lib/prayer-calc';
import {type MeState} from '../../lib/siraj-me';
import {Segmented,SirajMark,type AppUser} from './shared';

const ROLE:Record<string,string>={student:'طالب',teacher:'معلّم',supervisor:'مشرف',primary:'المشرف الأساسي',admin:'مدير المنصّة',platform_supervisor:'مشرف المنصّة'};
export function AccountTab({me,user,update,reset,openQibla}:{me:MeState;user:AppUser;update:(fn:(s:MeState)=>MeState)=>void;reset:()=>void;openQibla:()=>void}){
 const {theme,setTheme}=useTheme();
 const [locating,setLocating]=useState(''),[name,setName]=useState(me.name||'');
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
  {user?<a className="sj-glass sj-card sj-join" href="/"><span className="sj-join-icon"><ShieldCheck size={20}/></span><span><b>لوحة سراج</b><small>حلقاتك وإدارة المسجد</small></span><ChevronLeft size={18}/></a>
  :<a className="sj-glass sj-card sj-join" href="/"><span className="sj-join-icon"><LogIn size={20}/></span><span><b>ادخل بحساب مسجدك</b><small>لتتابع حلقتك وتسميعك وتاخد مواقيت مسجدك.</small></span><ChevronLeft size={18}/></a>}
  {!user&&<section className="sj-glass sj-card"><div className="sj-card-head"><h3>شو منناديك؟</h3></div><label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onBlur={()=>update(s=>({...s,name:name.trim().slice(0,40)||undefined}))} placeholder="اسمك (اختياري)" aria-label="اسمك"/></label></section>}
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>المظهر</h3></div>
   <Segmented label="المظهر" value={(theme as 'light'|'dark'|'system')||'system'} onChange={v=>setTheme(v)} options={[['light','نهاري'],['dark','ليلي'],['system','تلقائي']]}/>
  </section>
  {!user&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>مواقيت الصلاة</h3><MapPin size={18}/></div>
   <div className="sj-chips">{CITIES.map(c=><button key={c.id} type="button" className={me.city===c.id?'on':''} onClick={()=>update(s=>({...s,city:c.id}))}>{c.name}</button>)}<button type="button" className={me.city==='here'?'on':''} onClick={locate}><LocateFixed size={15}/>موقعي</button></div>
   <p className="sj-hint">{locating||'المواقيت محسوبة على الجهاز وتقريبية. لما تدخل بحساب مسجدك بتطلعلك مواقيت مسجدك.'}</p>
  </section>}
  <button type="button" className="sj-glass sj-card sj-join" onClick={openQibla}><span className="sj-join-icon"><Compass size={20}/></span><span><b>اتجاه القبلة</b><small>بالبوصلة أو بالخريطة</small></span><ChevronLeft size={18}/></button>
  <button type="button" className="sj-btn danger wide" onClick={()=>{if(window.confirm('تمسح سجلّ صلواتك وورْدك وصيامك من هالجهاز؟ ما بيرجع.'))reset()}}><Trash2 size={16}/>امسح سجلّي من هالجهاز</button>
  <p className="sj-source">سِراج · نسخة تجريبية</p>
 </div>;
}
