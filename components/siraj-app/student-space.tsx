'use client';
/**
 * A mosque student has no dashboard: everything of theirs opens from the app itself. Each page here is the
 * same page the dashboard had, shown in a full sheet of the glass app.
 */
import {useEffect,useState} from 'react';
import {Award,Trophy,Gift,CalendarDays,Library,KeyRound,ChevronLeft} from 'lucide-react';
import {ServiceProvider,usePageAccess} from '../service-access';
import {fetchWithDeadline} from '../../lib/client-request';
import StudentLearning from '../student-learning';
import RanksBoard from '../ranks-board';
import NourStore from '../nour-store';
import CommunityCalendar from '../community-calendar';
import BinaaPage from '../binaa-page';
import StudentAccount from '../student-account';
import {Sheet} from './shared';

export type StudentPage='learning'|'race'|'store'|'calendar'|'binaa'|'account';
const PAGES:[StudentPage,string,string,any][]=[
 ['learning','إنجازي','سماء حفظي، تقييماتي ورتبتي',Award],
 ['race','سباق الاجتهاد','ترتيبك بين الطلاب',Trophy],
 ['store','المتجر','نقاطك وجوائز المسجد',Gift],
 ['calendar','التقويم والنشاطات','مواعيد اللقاءات والنشاطات',CalendarDays],
 ['binaa','البناء المنهجي','كتب الشيخ ودروسه',Library],
 ['account','حساب المسجد','اسم المستخدم وكلمة السر',KeyRound],
];
const PAGE_KEY:Record<StudentPage,string>={learning:'achievement',race:'race',store:'store',calendar:'calendar',binaa:'binaa',account:'account'};

let cache:Promise<any>|null=null;
const loadData=()=>{if(!cache)cache=fetchWithDeadline('/api/data',{credentials:'same-origin',cache:'no-store'}).then(async r=>{const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر التحميل');return d}).catch(e=>{cache=null;throw e});return cache};

/** The student's own pages, as rows in «حسابي». */
export function StudentRows({onOpen}:{onOpen:(p:StudentPage)=>void}){return <ServiceProvider><Rows onOpen={onOpen}/></ServiceProvider>}
function Rows({onOpen}:{onOpen:(p:StudentPage)=>void}){
 const allowed=usePageAccess();const [books,setBooks]=useState(false);
 useEffect(()=>{loadData().then(d=>setBooks(!!d?.user?.profile?.books)).catch(()=>{})},[]);
 return <section className="sj-glass sj-card sj-set-card"><div className="sj-card-head"><h3>حلقتي بالمسجد</h3></div>
  {PAGES.filter(([k])=>(k!=='binaa'||books)&&allowed(PAGE_KEY[k])).map(([k,t,s,Icon])=><button key={k} type="button" className="sj-set-row" onClick={()=>onOpen(k)}><span className="sj-set-icon"><Icon size={20}/></span><span><b>{t}</b><small>{s}</small></span><ChevronLeft size={18}/></button>)}
 </section>;
}

export function StudentSheet({page,onClose}:{page:StudentPage;onClose:()=>void}){
 const [data,setData]=useState<any>(null),[error,setError]=useState('');
 useEffect(()=>{loadData().then(setData).catch(e=>setError(e.message))},[]);
 const title=PAGES.find(([k])=>k===page)![1];
 const student=data?.students?.[0],mosque=data?.mosques?.find((m:any)=>m.id===data?.mosque_id)||data?.mosques?.[0];
 const logout=()=>fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}).finally(()=>location.replace('/app?tab=me'));
 return <Sheet full title={title} onClose={onClose}>
  <div className="sj-student-space" dir="rtl">
   {error&&<p className="sj-error">{error}</p>}
   {!data&&!error&&<p className="sj-hint">عم نحمّل…</p>}
   {data&&student&&<ServiceProvider>
    {page==='learning'&&<StudentLearning student={student} mosqueId={data.mosque_id} readOnly/>}
    {page==='race'&&<RanksBoard studentView/>}
    {page==='store'&&<NourStore uid={data.user.id}/>}
    {page==='calendar'&&<CommunityCalendar/>}
    {page==='binaa'&&data.user?.profile?.books&&<BinaaPage profile={data.user.profile}/>}
    {page==='account'&&<StudentAccount student={student} user={data.user} mosque={mosque} mosqueId={data.mosque_id} onLogout={logout}/>}
   </ServiceProvider>}
  </div>
 </Sheet>;
}
