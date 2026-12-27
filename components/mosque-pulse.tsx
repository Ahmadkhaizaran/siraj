'use client';
import {useMemo} from 'react';
import {AlertCircle,ArrowLeft,BookOpen,UserCheck,Users} from 'lucide-react';
import SirajLantern from './siraj-lantern';
import RankUpNotice from './rank-up-notice';
import DailyTimetable from './daily-timetable';
import PhaseTimetable from './phase-timetable';
import {MyStudentCard} from './staff-student';
import {arabicDigits,shiftDay} from '../lib/prayer-race';
type Row=Record<string,any>;
const DAYS=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
/** Read-only summary for staff, built only from data the page already loaded. */
export default function MosquePulse({data,role,onOpen}:{data:Row;role:string;onOpen:(page:string)=>void}){
 const today:string=data.date||new Date().toISOString().slice(0,10);
 const view=useMemo(()=>{
  const att:Row[]=Array.isArray(data.attendance)?data.attendance:[];
  const days=Array.from({length:7},(_,i)=>shiftDay(today,i-6)).map(day=>{const rows=att.filter(a=>a.day===day),came=rows.filter(a=>['present','late'].includes(a.status)).length;return {day,total:rows.length,came,rate:rows.length?came/rows.length:null}});
  const week=new Set(days.map(d=>d.day)),absences=new Map<string,number>();
  for(const a of att)if(week.has(a.day)&&a.status==='absent')absences.set(a.student_id,(absences.get(a.student_id)||0)+1);
  const students:Row[]=(data.students||[]).filter((s:Row)=>!s.status||s.status==='active');
  const names=new Map(students.map(s=>[s.id,s.name]));
  const repeat=[...absences.entries()].filter(([id,n])=>n>=2&&names.has(id)).sort((a,b)=>b[1]-a[1]).map(([id,n])=>({id,name:names.get(id) as string,n}));
  const tracked=days.filter(d=>d.total),weekRate=tracked.length?tracked.reduce((s,d)=>s+d.came,0)/tracked.reduce((s,d)=>s+d.total,0):null;
  return {days,repeat,students:students.length,circles:(data.circles||[]).length,weekRate,todayRow:days[6]};
 },[data,today]);
 const pct=(r:number|null)=>r===null?'—':arabicDigits(Math.round(r*100))+'٪';
 return <><section className="mosque-pulse" aria-label="نبض الأسبوع">
  <header className="mosque-pulse-head"><h2>نبض الأسبوع</h2><div className="mosque-pulse-week"><small>الحضور</small><strong>{pct(view.weekRate)}</strong></div></header>
  <ol className="mosque-pulse-days">{view.days.map(d=><li key={d.day} className={d.day===today?'is-today':''} title={d.total?arabicDigits(d.came)+' من '+arabicDigits(d.total):'ما في لقاءات مسجّلة'}><SirajLantern light={d.rate===null?0.08:0.2+d.rate*0.8}/><strong>{d.rate===null?'—':pct(d.rate)}</strong><small>{d.day===today?'اليوم':DAYS[new Date(d.day+'T12:00:00Z').getUTCDay()]}</small></li>)}</ol>
  <div className="mosque-pulse-tiles">
   <button type="button" onClick={()=>onOpen('students')}><Users size={18}/><strong>{arabicDigits(view.students)}</strong><small>طالب فعّال</small></button>
   <button type="button" onClick={()=>onOpen(role==='teacher'?'my-circles':'circles')}><BookOpen size={18}/><strong>{arabicDigits(view.circles)}</strong><small>حلقة</small></button>
   <div><UserCheck size={18}/><strong>{view.todayRow.total?arabicDigits(view.todayRow.came)+'/'+arabicDigits(view.todayRow.total):'—'}</strong><small>حضور اليوم</small></div>
  </div>
  {view.repeat.length>0&&<div className="mosque-pulse-alerts"><h3><AlertCircle size={17}/>يحتاج انتباهك</h3><ul>{view.repeat.slice(0,4).map(s=><li key={s.id}><span>{s.name}</span><small>غاب {arabicDigits(s.n)} مرّات هالأسبوع</small></li>)}</ul>{view.repeat.length>4&&<button className="text-button" onClick={()=>onOpen('students')}>كل الطلاب<ArrowLeft size={15}/></button>}</div>}
 </section>
 {data.mosque_id&&<RankUpNotice mosqueId={data.mosque_id}/>}
 </>;
}

/** Lower part of the staff overview: the timetables and «تسميعي كطالب» sit at the bottom of the page, after the day's work. */
export function MosquePulseBottom({data,role}:{data:Row;role:string}){
 if(!data.mosque_id)return null;
 return <div className="overview-bottom"><DailyTimetable mosqueId={data.mosque_id} circles={data.circles||[]} role={role}/><PhaseTimetable mosqueId={data.mosque_id} role={role} students={data.students||[]}/><MyStudentCard mosqueId={data.mosque_id}/></div>;
}
