'use client';

import {useEffect,useId,useRef,useState} from 'react';
import {Bell,BookOpen,X} from 'lucide-react';
import {CommunityNotices,useCommunityFeed} from './community-calendar';
import MosqueLogo from './mosque-logo';
import ThemeSwitcher from './theme-switcher';

type Feed=ReturnType<typeof useCommunityFeed>['feed'];
type Account={name:string;role:string;staff_gender?:'female'|'male'};
type Institution={name?:string;logo?:string|null};

function Welcome({account}:{account:Account}){
 const firstName=account.name.trim().split(/\s+/)[0];
 const feminine=account.staff_gender==='female';
 const teacher=account.role==='teacher';
 const title=teacher?(feminine?'أستاذة ':account.staff_gender==='male'?'أستاذ ':''):'';
 const addressed=feminine?'عليكِ':'عليك';
 const prayer=account.role==='student'
  ? 'نسأل الله أن يفتح عليك ويرزقك حفظ كتابه الكريم والعمل به.'
  : teacher
   ? 'نسأل الله أن يفتح '+addressed+' أبواب العلم، ويبارك في تعليمك وتدريس القرآن الكريم، ويجعل لك أثرًا طيّبًا في قلوب طلابك.'
   : account.role==='primary'
    ? 'نسأل الله أن يوفّقك في قيادة فريق التعليم، ويبارك في جهودك في رعاية الحلقات والطلاب.'
    : 'نسأل الله أن يبارك في جهودك في متابعة الحلقات ومساندة المعلّمين، ويجعل لرعايتك أثرًا طيّبًا في طلابك.';
 return <div className="siraj-header-welcome">
  {account.role!=='student'&&<span className="eyebrow">نظرة عامة</span>}
  <h1>{account.role==='student'?'مرحبًا يا ':'أهلًا '}{title}{firstName}</h1>
  <p>{prayer}</p>
  <div className="siraj-header-note"><BookOpen size={19} aria-hidden="true"/><span>القرآن والعلوم الدينية ربيع قلوبنا.</span></div>
 </div>;
}

export default function SirajHomeHeader({account,mosque,isOverview,page,feed,notificationsEnabled,loading,error,onHome,onCalendar,onSeen}:{
 account:Account;
 mosque?:Institution;
 isOverview:boolean;
 page:string;
 feed:Feed;
 notificationsEnabled:boolean;
 loading:boolean;
 error:string;
 onHome:()=>void;
 onCalendar:()=>void;
 onSeen:()=>void;
}){
 const [open,setOpen]=useState(false);
 const panelId=useId();
 const bell=useRef<HTMLButtonElement>(null);
 const count=feed?.unread_count||0;
 useEffect(()=>setOpen(false),[page,notificationsEnabled]);
 useEffect(()=>{
  if(!open)return;
  function closeOnEscape(event:KeyboardEvent){
   if(event.key!=='Escape')return;
   setOpen(false);bell.current?.focus();
  }
  document.addEventListener('keydown',closeOnEscape);
  return()=>document.removeEventListener('keydown',closeOnEscape);
 },[open]);

 return <header className={'siraj-home-header'+(isOverview?' siraj-home-header-overview':'')} dir="rtl">
  <div className="siraj-header-top">
   <button type="button" onClick={()=>{setOpen(false);onHome()}} className="siraj-header-brand" aria-label={'سراج، الرئيسية'+(mosque?.name?'، '+mosque.name:'')}>
    <span className="siraj-header-logo"><MosqueLogo name={mosque?.name} customLogo={mosque?.logo} size={27}/></span>
    <span>{mosque?.name?<strong className="siraj-header-mosque-name">{mosque.name}</strong>:<strong className="siraj-word">سِراج</strong>}</span>
   </button>
   <div className="siraj-header-actions">
    <ThemeSwitcher compact/>
    {notificationsEnabled&&<div className="siraj-header-notifications">
     <button ref={bell} type="button" className="icon-btn siraj-header-bell" aria-label={count?'الإشعارات، '+count+' غير مقروءة':'الإشعارات'} aria-expanded={open} aria-controls={open?panelId:undefined} onClick={()=>setOpen(value=>!value)}>
      <Bell size={20} aria-hidden="true"/>
      {count>0&&<span aria-hidden="true" className="notification-count">{count>99?'٩٩+':count.toLocaleString('ar-LB')}</span>}
     </button>
     {open&&<section id={panelId} className="notification-panel siraj-header-notice-panel" aria-label="الإشعارات">
      <div className="siraj-header-notice-heading"><h2>الإشعارات</h2><button type="button" className="icon-btn" aria-label="إغلاق الإشعارات" onClick={()=>{setOpen(false);bell.current?.focus()}}><X size={18} aria-hidden="true"/></button></div>
      {feed?<CommunityNotices feed={feed} onOpen={()=>{setOpen(false);onCalendar()}} onSeen={onSeen}/>
       :<p role="status">{error?'تعذّر تحميل الإشعارات.':loading?'جارٍ تحميل الإشعارات…':'لا توجد إشعارات جديدة الآن.'}</p>}
     </section>}
    </div>}
    {mosque?.name&&<span className="siraj-header-mark" title="سِراج"><img src="/favicon.svg" alt="" width={30} height={30}/><strong className="siraj-word">سِراج</strong></span>}
   </div>
  </div>
  {isOverview&&<Welcome account={account}/>}
 </header>;
}
