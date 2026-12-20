'use client';

import {useEffect,useId,useRef,useState} from 'react';
import {Bell,X,LayoutDashboard,Flower2,ExternalLink} from 'lucide-react';
import {safeLink,type UserProfile} from '../lib/user-profile';
import SayedBooksShelf from './sayed-books-shelf';
import SayedVideos from './sayed-videos';
import {CommunityNotices,useCommunityFeed} from './community-calendar';
import MosqueLogo from './mosque-logo';
import ThemeSwitcher from './theme-switcher';

type Feed=ReturnType<typeof useCommunityFeed>['feed'];
type Account={name:string;role:string;staff_gender?:'female'|'male';profile?:UserProfile};
type Institution={name?:string;logo?:string|null};

const SEEN_KEY='siraj-notes-seen';
/** Private notes the platform owner wrote for this one person. Dismissing hides a note on this device only. */
export function PrivateNotes({account}:{account:Account}){
 const notes=account.profile?.messages||[];
 const [seen,setSeen]=useState<string[]>([]);
 useEffect(()=>{try{setSeen(JSON.parse(localStorage.getItem(SEEN_KEY)||'[]'))}catch{}},[]);
 const shown=notes.filter(n=>!seen.includes(n.id)).slice(-3);
 const link=account.profile?.link,href=safeLink(link?.url);
 const books=!!account.profile?.books;
 if(!shown.length&&!href&&!books)return null;
 const hide=(id:string)=>{const next=[...seen,id].slice(-60);setSeen(next);try{localStorage.setItem(SEEN_KEY,JSON.stringify(next))}catch{}};
 return <div className="private-notes">{href&&<a className="btn primary private-link" href={href} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true"/>{link?.label||'افتح الرابط'}</a>}{books&&<SayedBooksShelf/>}{books&&<SayedVideos/>}{shown.map(n=><section key={n.id} className="private-note" aria-label="رسالة خاصة إلك">
  <Flower2 size={18} aria-hidden="true"/><div><strong>رسالة خاصة إلك</strong><p>{n.text}</p></div>
  <button type="button" className="icon-btn" aria-label="إخفاء الرسالة" onClick={()=>hide(n.id)}><X size={16} aria-hidden="true"/></button>
 </section>)}</div>;
}

function Welcome({account}:{account:Account}){
 const special=account.profile?.display_name;
 const firstName=account.name.trim().split(/\s+/)[0];
 const feminine=account.staff_gender==='female';
 const teacher=account.role==='teacher';
 const title=teacher?(feminine?'أستاذة ':account.staff_gender==='male'?'أستاذ ':''):'';
 const line=account.role==='student'?'بارك الله في حفظك.':teacher?'بارك الله في تعليمك.':'بارك الله في جهودك.';
 return <div className="siraj-header-welcome">
  <h1>{account.role==='student'?'مرحبًا يا ':'أهلًا '}{special||<>{title}{firstName}</>}</h1>
  <p>{line}</p>
 </div>;
}

export default function SirajHomeHeader({account,mosque,isOverview,page,feed,notificationsEnabled,loading,error,onHome,onCalendar,onSeen,onPlatform}:{
 onPlatform?:()=>void;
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
    {onPlatform&&<button type="button" className="btn secondary siraj-header-platform" onClick={onPlatform}><LayoutDashboard size={16} aria-hidden="true"/><span>إدارة المنصّة</span></button>}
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
  {isOverview&&<PrivateNotes account={account}/>}
 </header>;
}
