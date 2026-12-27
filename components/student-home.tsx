'use client';
import {usePageAccess,useServiceAccess} from './service-access';
import {useEffect,useRef,useState} from 'react';
import useStudentNavigationSpace from './use-student-navigation-space';
import {Library,BookOpen,Trophy,UserRound,Award,Sun,CalendarCheck,Gift,Sunrise,Grid2X2,CalendarDays,ArrowRight} from 'lucide-react';
import PrayerRace from './prayer-race';
import NourStore from './nour-store';
import {StudentLamp,PrayerThread} from './student-lamp';
import RanksBoard from './ranks-board';
import SirajHomeHeader from './siraj-home-header';
import type {useCommunityFeed} from './community-calendar';
import IslamicTools from './islamic-tools';
import SirajAssistant from './siraj-assistant';
import StudentLearning from './student-learning';
import StudentAccount from './student-account';
import StudentOverview from './student-overview';
import StudentCircles from './student-circles';
import BinaaPage from './binaa-page';
import StudentTimetable from './student-timetable';
export default function StudentHome({data,onLogout,community,onSeen}:{data:any;onLogout:()=>void;community:ReturnType<typeof useCommunityFeed>;onSeen:()=>void}){
 const pageAllowed=usePageAccess(),serviceAllowed=useServiceAccess();
 const schedulesAllowed=serviceAllowed('circles')||serviceAllowed('individual');
 const [tab,setTab]=useState('overview');
 const homeRef=useRef<HTMLDivElement>(null),navigationRef=useRef<HTMLElement>(null);
 useStudentNavigationSpace(homeRef,navigationRef);
 const student=data.students[0],mosque=data.mosques.find((m:any)=>m.id===data.mosque_id)||data.mosques[0];
 const active=['learning','race','calendar','quran','about'].includes(tab)?'tools':tab==='appointments'?'overview':tab;
 useEffect(()=>{if(!pageAllowed(tab)||tab==='appointments'&&!schedulesAllowed)setTab('overview')},[tab,pageAllowed,schedulesAllowed]);
 function go(page:string){if(page==='circles')page='appointments';if(page==='appointments'&&!schedulesAllowed)return;if(page==='about'){setTab('about');window.scrollTo({top:0,behavior:'instant'});return;}if(!pageAllowed(page))return;setTab(page==='password'?'account':page==='achievement'?'learning':page);window.scrollTo({top:0,behavior:'instant'})}
 return <div className="student-home" ref={homeRef} dir="rtl"><SirajHomeHeader account={{...data.user,name:student.name}} mosque={mosque} page={tab} isOverview={tab==='overview'} feed={community.feed} notificationsEnabled={pageAllowed('calendar')} loading={community.loading} error={community.error} onHome={()=>go('overview')} onCalendar={()=>go('calendar')} onSeen={onSeen}/><main id="siraj-main" tabIndex={-1}>{tab==='learning'&&<><button type="button" className="text-button tools-back" onClick={()=>go('tools')}><ArrowRight size={16}/>الأدوات</button><h2>إنجازي</h2><p>سماء حفظي، تقييماتي، ورتبتي.</p><div className="panel student-learning-panel"><StudentLearning student={student} mosqueId={data.mosque_id} readOnly/></div></>}{tab==='overview'&&<><StudentLamp uid={data.user.id} name={student.name} onOpen={go}/><PrayerThread uid={data.user.id} onOpen={go}/></>}{tab==='prayer'&&<PrayerRace uid={data.user.id}/>}{tab==='store'&&pageAllowed('store')&&<NourStore uid={data.user.id}/>}{(tab==='overview'||tab==='appointments')&&<StudentCircles key={data.mosque_id+':'+student.id} mosqueId={data.mosque_id} home={tab==='overview'} onOpen={()=>go('appointments')}/>}{tab==='overview'&&<StudentOverview student={student} mosqueId={data.mosque_id} onOpen={go}/>}{tab==='overview'&&(serviceAllowed('circles')||serviceAllowed('individual'))&&<StudentTimetable mosqueId={data.mosque_id}/>} {tab==='account'&&<StudentAccount student={student} user={data.user} mosque={mosque} mosqueId={data.mosque_id} onLogout={onLogout}/>}{tab==='race'&&<RanksBoard studentView/>}{tab==='tools'&&<><section className="tools-hub" aria-label="الأدوات">{pageAllowed('achievement')&&<button type="button" className="tools-hub-card is-main" onClick={()=>go('achievement')}><Award size={26}/><strong>إنجازي</strong><small>سماء حفظي، تقييماتي ورتبتي</small></button>}{pageAllowed('calendar')&&<button type="button" className="tools-hub-card" onClick={()=>go('calendar')}><CalendarDays size={24}/><strong>التقويم</strong><small>المواعيد والنشاطات</small></button>}{pageAllowed('race')&&<button type="button" className="tools-hub-card" onClick={()=>go('race')}><Trophy size={24}/><strong>سباق الاجتهاد</strong><small>ترتيبك بين الطلاب</small></button>}</section><IslamicTools userId={data.user.id}/></>}{tab==='quran'&&<IslamicTools userId={data.user.id} initialTool="quran" onBack={()=>go('tools')}/>}{tab==='calendar'&&<IslamicTools userId={data.user.id} initialTool="calendar" onBack={()=>go('tools')}/>}{tab==='binaa'&&data.user?.profile?.books&&<BinaaPage profile={data.user.profile}/>}{tab==='about'&&<IslamicTools userId={data.user.id} initialTool="about" onBack={()=>go('tools')}/>}</main><nav ref={navigationRef} className="student-bottom-nav siraj-dock" aria-label="قائمة الطالب">{[['overview','يومي',Sun],['prayer','صلاتي',Sunrise],['tools','الأدوات',Grid2X2],...(data.user?.profile?.books?[['binaa','البناء المنهجي',Library]]:[]),['store','المتجر',Gift],['account','حسابي',UserRound]].filter(([key])=>key==='appointments'?schedulesAllowed:pageAllowed(String(key))).map(([key,label,Icon]:any)=><button type="button" key={key} className={active===key?'active':''} aria-current={active===key?'page':undefined} onClick={()=>go(key)}><Icon size={23}/><span>{label}</span></button>)}</nav><SirajAssistant role="student" onAction={a=>go(a.page)}/></div>
}
