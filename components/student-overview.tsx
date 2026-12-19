'use client';
import {fetchWithDeadline} from '../lib/client-request';
import {useServiceAccess} from './service-access';
import {useEffect,useState} from 'react';
import {Award,BookOpen,GraduationCap,ArrowLeft,Sunrise,BookMarked} from 'lucide-react';
import {rangeCount} from '../lib/quran';
import {RankBadge} from './student-motivation';

type Row=Record<string,any>;
export default function StudentOverview({student,mosqueId,onOpen}:{student:Row;mosqueId:string;onOpen:(page:string)=>void}){
 const allowed=useServiceAccess(),learning=allowed('learning'),competition=allowed('competition'),circles=allowed('circles');
 const [summary,setSummary]=useState<Row|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;setSummary(null);setError('');const suffix='?mosque='+encodeURIComponent(mosqueId)+'&student_id='+encodeURIComponent(student.id);Promise.all(['student-profile','motivation'].map(async path=>{if(path==='student-profile'&&!learning)return {memory:[],circles:[]};if(path==='motivation'&&!competition)return {points:0,rank:{remaining:0}};const r=await fetchWithDeadline('/api/'+path+suffix,{cache:'no-store'});const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر تحميل إنجازك');return d})).then(([profile,motivation])=>{if(live)setSummary({profile,motivation})}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[student.id,mosqueId,retry,learning,competition]);
 const verses=summary?.profile.memory.reduce((total:number,m:Row)=>total+rangeCount(m.ranges),0)||0;
 return <div className="student-overview"><div className="cards-grid" style={{margin:'16px 0'}}><button className="panel tool-card tone-violet" onClick={()=>onOpen('learning')}><span className="tool-ico" aria-hidden="true"><BookMarked size={26}/></span><h3>رحلة إنجازي</h3></button></div>{error?<div className="error" role="alert">{error}<button className="btn secondary" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></div>:!summary?<p role="status">جارٍ تحميل لمحة إنجازك…</p>:<><div className="student-summary-grid">{[{Icon:Award,label:'نقاط اجتهادك',value:summary.motivation.points,tone:'amber'},{Icon:BookOpen,label:'آيات معتمدة في حفظك',value:verses,tone:'emerald'},{Icon:GraduationCap,label:'حلقاتي',value:summary.profile.circles?.length||0,tone:'indigo'}].filter((_,i)=>i===0?competition:i===1?learning:circles&&learning).map(({Icon,label,value,tone})=><button className={'panel student-summary-card tone-'+tone} key={label} onClick={()=>onOpen('learning')}><span className="tool-ico" aria-hidden="true"><Icon size={22}/></span><strong>{value}</strong><span>{label}</span></button>)}</div>{competition&&<section className="panel student-rank-preview"><div><span className="eyebrow">رحلة الاجتهاد</span><h3>رتبتك الحالية</h3><RankBadge points={summary.motivation.points}/><p>{summary.motivation.rank.remaining?'بقي '+summary.motivation.rank.remaining+' نقطة لرتبتك التالية. واصل بخطوات ثابتة.':'واصل اجتهادك وكن قدوة لزملائك.'}</p></div><button className="btn secondary" onClick={()=>onOpen('race')}>المتميّزون في مسجدي<ArrowLeft size={17}/></button></section>}</>}</div>;
}
