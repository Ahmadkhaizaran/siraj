'use client';

import {useEffect,useState} from 'react';
import {ArrowLeft,BookOpen,Mic} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {scheduledCircleDay,validateSchedule} from '../lib/circle-window';
import {addDays,beirutDay,TIMEZONE} from '../lib/islamic-calendar';
import {beirutStart,nextRecitationDay,type Slot} from '../lib/individual-recitation';

type Circle={id:string;name:string;teacher_id?:string;start_date?:string;schedule?:string;schedule_config?:string|null};
const dateFormat=new Intl.DateTimeFormat('ar-LB',{timeZone:TIMEZONE,weekday:'long',day:'numeric',month:'long'});
const clockFormat=new Intl.DateTimeFormat('ar-LB',{timeZone:TIMEZONE,hour:'numeric',minute:'2-digit',hour12:true});
const dateLabel=(day:string)=>dateFormat.format(new Date(day+'T12:00:00Z'));

function circleAppointment(circle:Circle,now:number){
 const today=beirutDay(new Date(now));
 const first=circle.start_date&&circle.start_date>today?circle.start_date:today;
 try{
  const schedule=validateSchedule(JSON.parse(circle.schedule_config||'null'));
  const weekdays=schedule.weekdays??[schedule.weekday];
  let day=scheduledCircleDay(weekdays,first);
  if(schedule.mode==='clock'&&schedule.time){
   const [hour,minute]=schedule.time.split(':').map(Number);
   const start=hour*60+minute;
   if(beirutStart(day,start)<=now)day=scheduledCircleDay(weekdays,addDays(day,1));
   return {circle,day,time:clockFormat.format(beirutStart(day,start))};
  }
  return {circle,day,time:schedule.label||''};
 }catch{return {circle,day:'',time:circle.schedule||''}}
}

export default function StaffUpcoming({mosqueId,userId,circles,recitationEnabled,circlesEnabled,onRecitation,onCircles}:{
 mosqueId:string;userId:string;circles:Circle[];recitationEnabled:boolean;circlesEnabled:boolean;
 onRecitation:(day?:string)=>void;onCircles:()=>void;
}){
 const [slots,setSlots]=useState<Slot[]|null>(null);
 const [error,setError]=useState(false);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
  const timer=setInterval(()=>setNow(Date.now()),30000);
  return()=>clearInterval(timer);
 },[]);
 useEffect(()=>{
  if(!recitationEnabled||!mosqueId)return;
  let live=true;
  async function load(){
   try{
    const response=await fetchWithDeadline('/api/individual-recitation?mosque='+encodeURIComponent(mosqueId),{cache:'no-store'});
    if(!response.ok)throw Error();
    const result=await response.json() as {slots:Slot[];students?:{id:string;status?:string}[]};
    const inactive=new Set((result.students||[]).filter(student=>student.status==='inactive').map(student=>student.id));
    if(live){setSlots(result.slots.filter(slot=>slot.teacher_id===userId&&!inactive.has(slot.student_id)));setError(false)}
   }catch{if(live)setError(true)}
  }
  void load();window.addEventListener('focus',load);
  return()=>{live=false;window.removeEventListener('focus',load)};
 },[mosqueId,recitationEnabled,userId]);

 const next=(slots||[]).map(slot=>{
  const day=nextRecitationDay(slot,now);
  return {day,start:beirutStart(day,slot.minute)};
 }).sort((a,b)=>a.start-b.start)[0];
 const appointments=circles.filter(circle=>circle.teacher_id===userId).map(circle=>circleAppointment(circle,now)).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999')).slice(0,2);
 if(!recitationEnabled&&!circlesEnabled)return null;
 return <section className="staff-upcoming" aria-label="مواعيدي القريبة">
  {recitationEnabled&&<button type="button" className="panel staff-upcoming-card" onClick={()=>onRecitation(next?.day)}>
   <span className="staff-upcoming-title"><Mic size={20} aria-hidden="true"/><strong>التسميع الفردي</strong><ArrowLeft size={17} aria-hidden="true"/></span>
   <span>{next?<><span>أقرب موعد</span> · <time dateTime={next.day}>{dateLabel(next.day)}، {clockFormat.format(next.start)}</time></>:error?'تعذّر تحميل أقرب موعد.':slots?'لا يوجد موعد تسميع مسند إليك.':'جارٍ تحميل الموعد…'}</span>
  </button>}
  {circlesEnabled&&<button type="button" className="panel staff-upcoming-card" onClick={onCircles}>
   <span className="staff-upcoming-title"><BookOpen size={20} aria-hidden="true"/><strong>حلقاتك القريبة</strong><ArrowLeft size={17} aria-hidden="true"/></span>
   {appointments.length?appointments.map(({circle,day,time})=><span key={circle.id}>{circle.name}{day&&<> · <time dateTime={day}>{dateLabel(day)}</time></>}{time&&' · '+time}{!day&&!time&&' · الموعد غير محدّد'}</span>):<span>لا توجد حلقات مسندة إليك.</span>}
  </button>}
 </section>;
}
