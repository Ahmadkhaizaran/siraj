'use client';
import {useState,useEffect} from 'react';
import {LogIn,LogOut,MapPin,LocateFixed,Trash2,ChevronLeft,ShieldCheck,Volume2,VolumeX,Languages,MailPlus,BadgeCheck,Settings,UserX} from 'lucide-react';
import {EmailSheet} from './email-account';
import {StudentProfile,type StudentPage} from './student-space';
import {SignOut} from './mosque-panel';
import {SignInDetails} from './sign-in-details';
import {LangChips,pickLang,versionLabel} from './welcome';
import {CITIES} from '../../lib/prayer-calc';
import {type MeState} from '../../lib/siraj-me';
import {PasswordField} from './password-field';
import {SirajMark,Sheet,type AppUser} from './shared';
import {LANGS} from '../../lib/i18n';

const ROLE:Record<string,string>={student:'طالب',teacher:'معلّم',supervisor:'مشرف',primary:'المشرف الأساسي',admin:'مدير المنصّة',platform_supervisor:'مشرف المنصّة',member:'حساب شخصي'};
export function AccountTab({me,user,update,reset,openQibla,openSettings,openStudent}:{me:MeState;user:AppUser;update:(fn:(s:MeState)=>MeState)=>void;reset:()=>void;openQibla:()=>void;openSettings:()=>void;openStudent:(p:StudentPage)=>void}){
 const [locating,setLocating]=useState(''),[name,setName]=useState(user?.name||me.name||''),[sheet,setSheet]=useState<'signup'|'login'|null>(null),[langOpen,setLangOpen]=useState(false);
 const member=user?.role==='member',personal=!user||member;
 // A link with ?signin=1 (sent with someone's sign-in details) opens the one sign-in sheet.
 useEffect(()=>{const q=new URLSearchParams(location.search);if(q.get('signin')==='1'){q.delete('signin');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:''));if(!user||member)setSheet('login')}},[]);
 const locate=()=>{if(!navigator.geolocation){setLocating('جهازك لا يدعم تحديد الموقع');return}setLocating('جارٍ تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(p=>{update(s=>({...s,city:'here',coords:{lat:+p.coords.latitude.toFixed(3),lng:+p.coords.longitude.toFixed(3)}}));setLocating('')},()=>setLocating('تعذّر تحديد موقعك. اختر مدينة.'),{timeout:12000,maximumAge:3600000})};
 const display=user?.name||me.name||'';
 return <div className="sj-page">
  <header className="sj-top"><div><h1>حسابي</h1></div></header>
  <section className="sj-hero sj-profile">
   <span className="sj-hero-rays" aria-hidden="true"/>
   <span className="sj-profile-mark">{display?display.trim()[0]:<SirajMark size={34} light/>}</span>
   <div><h2>{display||'زائر'}</h2><p>{user?ROLE[user.role]||'حساب سراج':'تتصفّح سراج زائرًا. سجلّك محفوظ على هذا الجهاز.'}</p></div>
  </section>
  {member?<MemberCard/>:user?.role==='student'?<StudentProfile onOpen={openStudent}/>:user&&['admin','platform_supervisor'].includes(user.role)?<a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><ShieldCheck size={20}/></span><span><b>إدارة المنصّة</b><small>المساجد والحسابات والتواصل</small></span><ChevronLeft size={18}/></a>:user?<SignOut/>
  :<button type="button" className="sj-glass sj-card sj-join" onClick={()=>setSheet('login')}><span className="sj-join-icon"><LogIn size={20}/></span><span><b>ادخل بحسابك</b><small>حساب بالبريد الإلكتروني، أو حساب مسجدك لتتابع حلقتك.</small></span><ChevronLeft size={18}/></button>}
  {personal&&<section className="sj-glass sj-card"><div className="sj-card-head"><h3>الاسم</h3></div><label className="glass-input"><input value={name} onChange={e=>setName(e.target.value)} onBlur={()=>{const n=name.trim().slice(0,60);update(s=>({...s,name:n||undefined}));if(member&&n&&n!==user?.name)fetch('/api/account/name',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:n})}).catch(()=>{})}} placeholder="أدخل اسمك" aria-label="الاسم" autoComplete="name"/></label></section>}
  {personal&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>مواقيت الصلاة</h3><MapPin size={18}/></div>
   <div className="sj-chips">{CITIES.map(c=><button key={c.id} type="button" className={me.city===c.id?'on':''} onClick={()=>update(s=>({...s,city:c.id}))}>{c.name}</button>)}<button type="button" className={me.city==='here'?'on':''} onClick={locate}><LocateFixed size={15}/>موقعي</button></div>
   <p className="sj-hint">{locating||'المواقيت محسوبة على الجهاز وتقريبية. إذا دخلت بحساب مسجدك تظهر لك مواقيت مسجدك.'}</p>
  </section>}
  <button type="button" className="sj-glass sj-card sj-join" onClick={()=>setLangOpen(true)}><span className="sj-join-icon"><Languages size={20}/></span><span><b>اللغة</b><small data-keep>{LANGS.find(l=>l.code===(me.lang||'ar'))?.name}</small></span><ChevronLeft size={18}/></button>
  {!user&&<button type="button" className="sj-glass sj-card sj-join" onClick={()=>setSheet('signup')}><span className="sj-join-icon"><MailPlus size={20}/></span><span><b>احفظ سجلّك بحساب</b><small>بالبريد الإلكتروني وكلمة المرور، ويبقى سجلّك معك على كل أجهزتك.</small></span><ChevronLeft size={18}/></button>}
  <button type="button" className="sj-glass sj-card sj-join" onClick={openSettings}><span className="sj-join-icon"><Settings size={20}/></span><span><b>الإعدادات</b><small>المظهر وحجم النص والأصوات والجهاز</small></span><ChevronLeft size={18}/></button>
  {user&&!member&&<SignInDetails username={user.username||''}/>}
  {!user&&<ClearDevice reset={reset}/>}
  {member&&<MemberDanger reset={reset}/>}
  <p className="sj-source">{versionLabel()}</p>
  {sheet&&<EmailSheet start={sheet} name={me.name} onClose={()=>setSheet(null)}/>}
  {langOpen&&<Sheet title="اللغة" onClose={()=>setLangOpen(false)}><div className="sj-tool-body"><LangChips value={me.lang||'ar'} onPick={l=>pickLang(update,l)}/><p className="sj-hint">يبقى القرآن والأذكار بالعربية.</p></div></Sheet>}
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

const REASONS=['لم أعد أرغب في استخدام سراج','أريد أن أبدأ من جديد','سأستخدم حسابًا','سبب آخر'];
/** A guest clears this device's record: an explicit confirmation, with an optional reason (kept nowhere, it only helps the person decide). */
function ClearDevice({reset}:{reset:()=>void}){
 const [open,setOpen]=useState(false),[why,setWhy]=useState('');
 if(!open)return <button type="button" className="sj-btn ghost wide sj-danger-text" onClick={()=>setOpen(true)}><Trash2 size={16}/>مسح سجلي من هذا الجهاز</button>;
 return <section className="sj-glass sj-card sj-danger-card"><div className="sj-card-head"><h3>مسح سجلك من هذا الجهاز</h3></div>
  <p className="sj-hint">ما سبب المسح؟</p>
  <div className="sj-chips">{REASONS.map(r=><button key={r} type="button" className={why===r?'on':''} aria-pressed={why===r} onClick={()=>setWhy(r)}>{r}</button>)}</div>
  <p className="sj-hint">سيُمسح سجل صلاتك وصيامك ووردك ونقاطك من هذا الجهاز، ولا يمكن استرجاعه.</p>
  <div className="sj-account-actions"><button type="button" className="sj-btn danger" disabled={!why} onClick={()=>{reset();setOpen(false);setWhy('')}}>نعم، امسح سجلي</button><button type="button" className="sj-btn ghost" onClick={()=>{setOpen(false);setWhy('')}}>تراجع</button></div>
 </section>;
}

/** A personal account: «مسح سجلي» empties the record (here and in the account); «حذف حسابي» asks for the password. */
function MemberDanger({reset}:{reset:()=>void}){
 const [open,setOpen]=useState<''|'clear'|'delete'>(''),[pw,setPw]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const remove=async()=>{if(busy)return;setBusy(true);setError('');
  try{const r=await fetch('/api/account/delete',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})});
   if(!r.ok){const d:any=await r.json().catch(()=>({}));throw new Error(String(d?.error||'حدث خطأ. حاول مرة أخرى.'))}
   location.replace('/app?tab=me')}catch(e){setError((e as Error).message);setBusy(false)}};
 const close=()=>{setOpen('');setPw('');setError('')};
 if(!open)return <div className="sj-account-actions"><button type="button" className="sj-btn ghost sj-danger-text" onClick={()=>setOpen('clear')}><Trash2 size={16}/>مسح سجلي</button><button type="button" className="sj-btn ghost sj-danger-text" onClick={()=>setOpen('delete')}><UserX size={16}/>حذف حسابي</button></div>;
 if(open==='clear')return <section className="sj-glass sj-card sj-danger-card"><div className="sj-card-head"><h3>مسح سجلي</h3></div>
  <p className="sj-hint">سيُمسح سجل صلاتك وصيامك ووردك ونقاطك من حسابك ومن هذا الجهاز، ويبقى حسابك.</p>
  <div className="sj-account-actions"><button type="button" className="sj-btn danger" onClick={()=>{reset();close()}}>نعم، امسح سجلي</button><button type="button" className="sj-btn ghost" onClick={close}>تراجع</button></div></section>;
 return <section className="sj-glass sj-card sj-danger-card"><div className="sj-card-head"><h3>حذف حسابي</h3></div>
  <p className="sj-hint">سيُحذف حسابك وسجلّك المحفوظ فيه. اكتب كلمة المرور للتأكيد.</p>
  <PasswordField value={pw} onChange={e=>setPw(e.target.value)} placeholder="كلمة المرور" aria-label="كلمة المرور" autoComplete="current-password"/>
  {error&&<p className="sj-email-error" role="alert">{error}</p>}
  <div className="sj-account-actions"><button type="button" className="sj-btn danger" disabled={busy||!pw} onClick={remove}>احذف حسابي</button><button type="button" className="sj-btn ghost" onClick={close}>تراجع</button></div>
 </section>;
}

