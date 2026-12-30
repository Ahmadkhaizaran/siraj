'use client';
import {useState,useEffect} from 'react';
import {LogIn,LogOut,MapPin,LocateFixed,Trash2,ChevronLeft,ShieldCheck,Compass,Volume2,VolumeX,Languages,MailPlus,BadgeCheck,Settings} from 'lucide-react';
import {EmailSheet} from './email-account';
import {StudentRows,type StudentPage} from './student-space';
import {LangChips,pickLang,versionLabel} from './welcome';
import {fx,soundOn,setSoundOn} from './feedback';
import {CITIES} from '../../lib/prayer-calc';
import {type MeState} from '../../lib/siraj-me';
import {PasswordField} from './password-field';
import {SirajMark,type AppUser} from './shared';

const ROLE:Record<string,string>={student:'طالب',teacher:'معلّم',supervisor:'مشرف',primary:'المشرف الأساسي',admin:'مدير المنصّة',platform_supervisor:'مشرف المنصّة',member:'حساب شخصي'};
export function AccountTab({me,user,update,reset,openQibla,openSettings,openStudent}:{me:MeState;user:AppUser;update:(fn:(s:MeState)=>MeState)=>void;reset:()=>void;openQibla:()=>void;openSettings:()=>void;openStudent:(p:StudentPage)=>void}){
 const [locating,setLocating]=useState(''),[name,setName]=useState(me.name||''),[sure,setSure]=useState(false),[sheet,setSheet]=useState<'signup'|'login'|null>(null);
 const member=user?.role==='member',personal=!user||member;
 // A link with ?signin=1 (sent with someone's sign-in details) opens the one sign-in sheet.
 useEffect(()=>{const q=new URLSearchParams(location.search);if(q.get('signin')==='1'){q.delete('signin');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:''));if(!user||member)setSheet('login')}},[]);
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
  {member?<MemberCard/>:user?.role==='student'?<StudentRows onOpen={openStudent}/>:user?<a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><ShieldCheck size={20}/></span><span><b>لوحة سراج</b><small>حلقاتك وإدارة المسجد</small></span><ChevronLeft size={18}/></a>
  :<button type="button" className="sj-glass sj-card sj-join" onClick={()=>setSheet('login')}><span className="sj-join-icon"><LogIn size={20}/></span><span><b>ادخل بحسابك</b><small>حساب بالإيميل، أو حساب مسجدك لتتابع حلقتك.</small></span><ChevronLeft size={18}/></button>}
  {!user&&<section className="sj-glass sj-card"><div className="sj-card-head"><h3>شو منناديك؟</h3></div><label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onBlur={()=>update(s=>({...s,name:name.trim().slice(0,40)||undefined}))} placeholder="اسمك (اختياري)" aria-label="اسمك"/></label></section>}
  {personal&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>مواقيت الصلاة</h3><MapPin size={18}/></div>
   <div className="sj-chips">{CITIES.map(c=><button key={c.id} type="button" className={me.city===c.id?'on':''} onClick={()=>update(s=>({...s,city:c.id}))}>{c.name}</button>)}<button type="button" className={me.city==='here'?'on':''} onClick={locate}><LocateFixed size={15}/>موقعي</button></div>
   <p className="sj-hint">{locating||'المواقيت محسوبة على الجهاز وتقريبية. لما تدخل بحساب مسجدك بتطلعلك مواقيت مسجدك.'}</p>
  </section>}
  <section className="sj-glass sj-card"><div className="sj-card-head"><h3>اللغة</h3><Languages size={18}/></div><LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l)}/></section>
  {!user&&<button type="button" className="sj-glass sj-card sj-join" onClick={()=>setSheet('signup')}><span className="sj-join-icon"><MailPlus size={20}/></span><span><b>احفظ سجلّك بحساب</b><small>حساب بالإيميل وكلمة سر، وسجلّك بيضلّ معك على أي جهاز.</small></span><ChevronLeft size={18}/></button>}
  <SoundRow/>
  <button type="button" className="sj-glass sj-card sj-join" onClick={openSettings}><span className="sj-join-icon"><Settings size={20}/></span><span><b>الإعدادات</b><small>المظهر وحجم النص، الجهاز، وعن سراج</small></span><ChevronLeft size={18}/></button>
  <button type="button" className="sj-glass sj-card sj-join" onClick={openQibla}><span className="sj-join-icon"><Compass size={20}/></span><span><b>اتجاه القبلة</b><small>بوصلة بتدلّك عالكعبة من مكانك</small></span><ChevronLeft size={18}/></button>
  <button type="button" className="sj-btn danger wide" onClick={()=>{if(!sure){setSure(true);window.setTimeout(()=>setSure(false),4000);return}setSure(false);reset()}}><Trash2 size={16}/>{sure?'متأكد؟ كبوس كمان مرّة، ما بيرجع':'امسح سجلّي من هالجهاز'}</button>
  {member&&<MemberDanger/>}
  <p className="sj-source">{versionLabel()}</p>
  {sheet&&<EmailSheet start={sheet} name={me.name} onClose={()=>setSheet(null)}/>}
 </div>;
}

/** A personal account: its email, that the log is saved with it, and sign-out. */
function MemberCard(){
 const [email,setEmail]=useState('');
 useEffect(()=>{fetch('/api/account/me',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{if(d?.email)setEmail(d.email)}).catch(()=>{})},[]);
 const out=()=>fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}).finally(()=>location.replace('/app?tab=me'));
 return <section className="sj-glass sj-card sj-join is-member"><span className="sj-join-icon"><BadgeCheck size={20}/></span><span><b>سجلّك محفوظ بحسابك</b><small data-keep dir="ltr">{email}</small></span>
  <button type="button" className="sj-btn ghost" onClick={out}><LogOut size={16}/>اطلع</button></section>;
}

/** Deleting a personal account asks for its password; the log on the server goes with it. */
function MemberDanger(){
 const [open,setOpen]=useState(false),[pw,setPw]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const remove=async()=>{if(busy)return;setBusy(true);setError('');
  try{const r=await fetch('/api/account/delete',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})});
   if(!r.ok){const d:any=await r.json().catch(()=>({}));throw new Error(String(d?.error||'صار خطأ. جرّب كمان مرّة.'))}
   location.replace('/app?tab=me')}catch(e){setError((e as Error).message);setBusy(false)}};
 if(!open)return <button type="button" className="sj-btn ghost wide" onClick={()=>setOpen(true)}><Trash2 size={16}/>امسح حسابي</button>;
 return <section className="sj-glass sj-card"><div className="sj-card-head"><h3>امسح حسابي</h3></div>
  <p className="sj-hint">بينمسح الحساب وسجلّك المحفوظ فيه. اكتب كلمة السر لتأكّد.</p>
  <PasswordField value={pw} onChange={e=>setPw(e.target.value)} placeholder="كلمة السر" aria-label="كلمة السر" autoComplete="current-password"/>
  {error&&<p className="sj-email-error" role="alert">{error}</p>}
  <div className="sj-account-actions"><button type="button" className="sj-btn danger" disabled={busy||!pw} onClick={remove}>امسح الحساب نهائيًا</button><button type="button" className="sj-btn ghost" onClick={()=>{setOpen(false);setPw('');setError('')}}>رجوع</button></div>
 </section>;
}

function SoundRow(){
 const [on,setOn]=useState(()=>typeof window==='undefined'?true:soundOn());
 return <section className="sj-glass sj-card sj-sound-row">
  <span className="sj-join-icon">{on?<Volume2 size={20}/>:<VolumeX size={20}/>}</span>
  <span><b>الأصوات</b><small>رنّة لما تخلّص ذكر، أو تثبت عالقبلة</small></span>
  <button type="button" className={'sj-switch '+(on?'on':'')} role="switch" aria-checked={on} aria-label="الأصوات" onClick={()=>{const v=!on;setOn(v);setSoundOn(v);if(v)fx('done')}}><span/></button>
 </section>;
}
