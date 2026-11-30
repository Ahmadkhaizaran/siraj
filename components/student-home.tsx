'use client';
import {usePageAccess,useServiceAccess} from './service-access';
import {useEffect,useRef,useState} from 'react';
import useStudentNavigationSpace from './use-student-navigation-space';
import {BookOpen,Trophy,UserRound,Award,LayoutDashboard,CalendarCheck} from 'lucide-react';
import RanksBoard from './ranks-board';
import SirajHomeHeader from './siraj-home-header';
import type {useCommunityFeed} from './community-calendar';
import AboutSiraj from './about-siraj';
import IslamicTools from './islamic-tools';
import SirajAssistant from './siraj-assistant';
import StudentLearning from './student-learning';
import StudentAccount from './student-account';
import StudentOverview from './student-overview';
import StudentCircles from './student-circles';
export default function StudentHome({data,onLogout,community,onSeen}:{data:any;onLogout:()=>void;community:ReturnType<typeof useCommunityFeed>;onSeen:()=>void}){
 const pageAllowed=usePageAccess(),serviceAllowed=useServiceAccess();
 const schedulesAllowed=serviceAllowed('circles')||serviceAllowed('individual');
 const [tab,setTab]=useState('overview');
 const homeRef=useRef<HTMLDivElement>(null),navigationRef=useRef<HTMLElement>(null);
 useStudentNavigationSpace(homeRef,navigationRef);
 const student=data.students[0],mosque=data.mosques.find((m:any)=>m.id===data.mosque_id)||data.mosques[0];
 const active=['quran','calendar','about','race'].includes(tab)?'tools':tab==='learning'?'achievement':tab;
 useEffect(()=>{if(!pageAllowed(tab)||tab==='appointments'&&!schedulesAllowed)setTab('overview')},[tab,pageAllowed,schedulesAllowed]);
 function go(page:string){if(page==='circles')page='appointments';if(page==='appointments'&&!schedulesAllowed)return;if(page==='about'){setTab('tools');setTimeout(()=>document.getElementById('siraj-about')?.scrollIntoView({block:'start',behavior:'instant'}),100);return;}if(!pageAllowed(page))return;setTab(page==='password'?'account':page==='achievement'?'learning':page);window.scrollTo({top:0,behavior:'instant'})}
 return <div className="student-home" ref={homeRef} dir="rtl"><SirajHomeHeader account={{...data.user,name:student.name}} mosque={mosque} page={tab} isOverview={tab==='overview'} feed={community.feed} notificationsEnabled={pageAllowed('calendar')} loading={community.loading} error={community.error} onHome={()=>go('overview')} onCalendar={()=>go('calendar')} onSeen={onSeen}/><main id="siraj-main" tabIndex={-1}>{tab==='learning'&&<><h2>إنجازي</h2><p>علاماتي، رحلة حفظي، وحلقاتي التعليمية.</p><div className="panel student-learning-panel"><StudentLearning student={student} mosqueId={data.mosque_id} readOnly/></div></>}{(tab==='overview'||tab==='appointments')&&<StudentCircles key={data.mosque_id+':'+student.id} mosqueId={data.mosque_id} home={tab==='overview'} onOpen={()=>go('appointments')}/>}{tab==='overview'&&<StudentOverview student={student} mosqueId={data.mosque_id} onOpen={go}/>} {tab==='account'&&<StudentAccount student={student} user={data.user} mosque={mosque} onLogout={onLogout}/>}{tab==='race'&&<RanksBoard studentView/>}{tab==='tools'&&<><section className="panel" style={{padding:16,marginBottom:16}}><button className="btn secondary" onClick={()=>go('race')}><Trophy size={18}/>سباق الاجتهاد</button></section><IslamicTools userId={data.user.id}/></>}{tab==='quran'&&<IslamicTools userId={data.user.id} initialTool="quran"/>}{tab==='calendar'&&<IslamicTools userId={data.user.id} initialTool="calendar"/>}{tab==='tools'&&<section id="siraj-about" className="overview-about"><AboutSiraj/></section>}</main><nav ref={navigationRef} className="student-bottom-nav" aria-label="قائمة الطالب">{[['overview','الرئيسية',LayoutDashboard],['account','حسابي',UserRound],['achievement','إنجازي',Award],['tools','الأدوات',BookOpen],['appointments','مواعيدي',CalendarCheck]].filter(([key])=>key==='appointments'?schedulesAllowed:pageAllowed(String(key))).map(([key,label,Icon]:any)=><button type="button" key={key} className={active===key?'active':''} aria-current={active===key?'page':undefined} onClick={()=>go(key)}><Icon size={23}/><span>{label}</span></button>)}</nav><SirajAssistant role="student" onAction={a=>go(a.page)}/></div>
}
