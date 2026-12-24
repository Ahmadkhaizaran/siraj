'use client';
import {SURAHS} from '../lib/quran';
import {useEffect,useState} from 'react';
import {CalendarDays,ChevronDown,CircleCheck,CircleX,Clock3} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {addDays,beirutDay,TIMEZONE} from '../lib/islamic-calendar';
import {beirutStart,canExcuse,nextRecitationDay,withinRecitationWindow,RECITATION_REPLY_CHANGES,type Slot} from '../lib/individual-recitation';
import {useServiceAccess} from './service-access';

type Row=Record<string,any>;
type Lesson={title:string;content:string};
type Circle={id:string;name:string;schedule:string;teacher_name:string|null;day:string|null;minute:number|null;lesson:Lesson|null};
type CircleEntry={circle_id:string;circle_name:string;day:string;status:string|null;lesson:Lesson|null;pdf_name?:string|null};
type RecitationSlot=Slot&{teacher_name:string};
type Reply='confirmed'|'excused';
type AppointmentReply={status:Reply;changes_used?:number;reason?:string};
type Recitations={slots:RecitationSlot[];responses:Record<string,AppointmentReply>;reminders:Record<string,unknown>;evaluations:Record<string,Row>};
type CircleData={appointments:Circle[];history:CircleEntry[]};
type Appointment={key:string;day:string;minute:number|null;circle?:Circle;slot?:RecitationSlot};
const appointmentDate=new Intl.DateTimeFormat('ar-LB-u-ca-islamic-umalqura',{timeZone:TIMEZONE,weekday:'long',day:'numeric',month:'long'});
const clock=new Intl.DateTimeFormat('ar-LB',{timeZone:TIMEZONE,hour:'numeric',minute:'2-digit',hour12:true});
const attendance:Record<string,string>={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر'};
const replyLabel:Record<Reply,string>={confirmed:'تم تأكيد الحضور',excused:'لقد اعتذرت عن الموعد'};
async function request<T>(url:string,options?:RequestInit):Promise<T>{
 const response=await fetchWithDeadline(url,{cache:'no-store',...options});
 const data=await response.json() as T&{error?:string};
 if(!response.ok)throw Error(data.error||'تعذّر تحميل المواعيد');
 return data;
}
function AppointmentDate({day}:{day:string}){
 const parts=appointmentDate.formatToParts(new Date(day+'T12:00:00Z'));
 const part=(type:string)=>parts.find(item=>item.type===type)?.value;
 return <p><time className="student-appointment-date" dateTime={day}><strong>{part('weekday')}</strong> <small>({part('day')} {part('month')})</small></time></p>;
}
function remainingTime(milliseconds:number){
 const minutes=Math.ceil(milliseconds/60000);
 const [value,unit]=minutes>=2880?[Math.floor(minutes/1440),'day']:minutes>=60?[Math.ceil(minutes/60),'hour']:[minutes,'minute'];
 return new Intl.NumberFormat('ar-LB',{style:'unit',unit:String(unit),unitDisplay:'long'}).format(Number(value));
}
export default function StudentCircles({mosqueId,home=false,onOpen}:{mosqueId:string;home?:boolean;onOpen:()=>void}){
 const allowed=useServiceAccess(),circlesOn=allowed('circles'),recitationOn=allowed('individual');
 const [circles,setCircles]=useState<CircleData|null>(null),[recitation,setRecitation]=useState<Recitations|null>(null);
 const [circleError,setCircleError]=useState(''),[recitationError,setRecitationError]=useState(''),[replyError,setReplyError]=useState<{key:string;message:string}|null>(null);
 const [excuse,setExcuse]=useState<{key:string;reason:string}|null>(null);
 const [busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[now,setNow]=useState(Date.now);
 const recitationUrl='/api/individual-recitation?mosque='+encodeURIComponent(mosqueId);
 const today=beirutDay(new Date(now));
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{
  let live=true;
  setCircles(null);setCircleError('');
  if(circlesOn)request<CircleData>('/api/student-circle-appointments').then(d=>{if(live)setCircles(d)}).catch(e=>{if(live)setCircleError(e.message)});
  return()=>{live=false};
 },[circlesOn,mosqueId,retry,today]);
 useEffect(()=>{
  let live=true;
  setRecitation(null);setRecitationError('');
  if(recitationOn)request<Recitations>(recitationUrl).then(d=>{if(live)setRecitation(d)}).catch(e=>{if(live)setRecitationError(e.message)});
  return()=>{live=false};
 },[recitationOn,recitationUrl,retry]);
 useEffect(()=>{
  if(!recitationOn||busy)return;
  let live=true;
  let refreshing=false;
  async function refresh(){
   if(refreshing)return;
   refreshing=true;
   try{const data=await request<Recitations>(recitationUrl);if(live){setRecitation(data);setRecitationError('')}}catch{}finally{refreshing=false}
  }
  const timer=setInterval(refresh,20000);
  window.addEventListener('focus',refresh);
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[recitationOn,recitationUrl,busy]);
 const circleData=circlesOn?circles:null,recitationData=recitationOn?recitation:null;
 const upcoming:Appointment[]=(circleData?.appointments||[]).flatMap(circle=>circle.day?[{key:'circle:'+circle.id,day:circle.day,minute:circle.minute,circle}]:[]);
 for(const slot of recitationData?.slots||[]){
  const day=nextRecitationDay(slot,now);
  upcoming.push({key:slot.id+':'+day,day,minute:slot.minute,slot});
 }
 upcoming.sort((a,b)=>a.day.localeCompare(b.day)||(a.minute??1440)-(b.minute??1440));
 const historyKeys=Object.keys(recitationData?.evaluations||{})
  .map(key=>({key,day:key.slice(-10),slot:recitationData?.slots.find(slot=>slot.id===key.slice(0,-11))}))
  .filter(item=>item.day<today||item.day===today&&(!item.slot||beirutStart(item.day,item.slot.minute)+(item.slot.duration??30)*60000<=now))
  .sort((a,b)=>b.day.localeCompare(a.day));
 const pending=(circlesOn&&!circles&&!circleError)||(recitationOn&&!recitation&&!recitationError);
 const errors=[circlesOn?circleError:'',recitationOn?recitationError:''].filter(Boolean);
 const [pdfBusy,setPdfBusy]=useState(false),[pdfError,setPdfError]=useState('');
 async function downloadLesson(entry:CircleEntry){
  setPdfBusy(true);setPdfError('');
  try{
   const query=new URLSearchParams({circle_id:entry.circle_id,date:entry.day});
   const result=await request<{name:string;base64:string}>('/api/circle-lesson-pdf?'+query);
   const bytes=Uint8Array.from(atob(result.base64),char=>char.charCodeAt(0));
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
   const link=document.createElement('a');link.href=url;link.download=result.name;link.click();
   window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){setPdfError((e as Error).message)}finally{setPdfBusy(false)}
 }
 const awaiting=upcoming.filter(({key,day,slot})=>slot&&withinRecitationWindow(day,now)&&!recitationData?.responses[key]).length;
 const hasNearAppointment=upcoming.some(({day})=>withinRecitationWindow(day,now));
 async function respond(slot:RecitationSlot,day:string,status:Reply,reason=''){
  const key=slot.id+':'+day;
  if(busy)return;
  if(status==='excused'&&!reason.trim()){
   setReplyError({key,message:'اكتب سبب الاعتذار عن الموعد.'});
   return;
  }
  setBusy(true);setReplyError(null);
  try{
   const result=await request<{reply?:AppointmentReply}>('/api/individual-recitation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mosque_id:mosqueId,action:'respond',id:slot.id,day,status,reason:reason.trim()})});
   setRecitation(data=>data?{...data,responses:{...data.responses,[key]:{...(result.reply??{status,changes_used:(data.responses[key]?.changes_used??0)+(data.responses[key]?1:0)}),reason:reason.trim()}}}:data);
   setExcuse(null);
  }catch(e){setReplyError({key,message:(e as Error).message})}finally{setBusy(false)}
 }
 if(home&&!circlesOn&&!recitationOn)return null;
 return <section className="student-circles" style={{marginBottom:16}}>
  <details className="panel student-appointments-panel" open>
   <summary className="student-appointments-heading">
    <CalendarDays size={23} aria-hidden="true"/>
    <h2>{home?'مواعيدي الأسبوعية':'مواعيدي'}</h2>
    {hasNearAppointment&&<span className="student-appointments-near">موعد قريب</span>}
    {awaiting>0&&<span className="student-appointments-count">{awaiting.toLocaleString('ar-LB')} بانتظار ردّك</span>}
    <ChevronDown size={20} className="student-appointments-chevron" aria-hidden="true"/>
   </summary>
   <div className="student-appointments-body">
  {errors.length>0&&<div className="error" role="alert">{errors.join(' · ')} <button type="button" className="btn secondary" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></div>}
  {pending&&<p role="status">جارٍ تحميل المواعيد…</p>}
  {!pending&&!upcoming.length&&!errors.length&&<p>ما عندك مواعيد قريبة حاليًا.</p>}
  {upcoming.map(({key,day,minute,circle,slot},index)=>{
   const start=minute===null?null:beirutStart(day,minute),response=slot?recitationData?.responses[key]:undefined;
   const remainingChanges=Math.max(0,RECITATION_REPLY_CHANGES-(response?.changes_used??0));
   const replyOpen=withinRecitationWindow(day,now);
   const beforeDeadline=slot&&replyOpen&&canExcuse(day,slot.minute,now);
   const mayChange=Boolean(response&&remainingChanges>0&&beforeDeadline);
   const canConfirm=slot&&replyOpen&&(!response||mayChange&&response.status==='excused')&&start!==null&&now<start;
   const canCancel=slot&&(!response||mayChange&&response.status==='confirmed')&&beforeDeadline;
   return <article className={'panel student-appointment'+(home&&index===0?' student-appointment-next':'')} key={key}>
    <div className="student-appointment-top">
     <div>
      <h3>{circle?.name||'التسميع الفردي'}</h3>
      <AppointmentDate day={day}/>
     </div>
     {slot&&<p className={'student-appointment-status '+(response?.status??'waiting')} role="status">
      {response?.status==='confirmed'?<CircleCheck size={16} aria-hidden="true"/>:response?.status==='excused'?<CircleX size={16} aria-hidden="true"/>:<Clock3 size={16} aria-hidden="true"/>}
      {response?replyLabel[response.status]:replyOpen?'بانتظار تأكيدك':'موعد مسجّل'}
     </p>}
    </div>
    {circle?.lesson?.title&&<p><strong>{circle.lesson.title}</strong></p>}
    <p className="student-appointment-meta"><Clock3 size={16} aria-hidden="true"/>
     {start!==null?'الساعة '+clock.format(start).replace(/ ص$/,' صباحًا').replace(/ م$/,' مساءً'):circle?.schedule||'الساعة غير محدّدة'}
     {(slot?.teacher_name||circle?.teacher_name)&&' · المعلّم/ة '+(slot?.teacher_name||circle?.teacher_name)}
    </p>
    {start!==null&&start>now&&<p className="student-appointment-remaining">المتبقّي {remainingTime(start-now)}</p>}
    {slot?.notes&&<p>{slot.notes}</p>}
    {slot&&!response&&Boolean(recitationData?.reminders[key])&&<p className="learning-notice">تنبيه من الإدارة لتأكيد الحضور أو الاعتذار.</p>}
    {response?.status==='excused'&&response.reason&&<p className="student-appointment-meta">سبب الاعتذار: {response.reason}</p>}
    {slot&&!replyOpen&&<div className="student-appointment-policy">
     <small>يفتح التأكيد والاعتذار قبل الموعد بـ٣ أيام، ابتداءً من</small>
     <AppointmentDate day={addDays(day,-3)}/>
    </div>}
    {slot&&replyOpen&&start!==null&&now<start&&<p className="student-appointment-policy"><small>
     {response?(remainingChanges===0?'استُخدمت فرص التعديل الثلاث.':'التغييرات المتبقية: '+remainingChanges.toLocaleString('ar-LB')+' من ٣.'):'لديك ٣ فرص لتغيير ردّك بعد تسجيله.'} يتوقّف التعديل قبل الموعد بـ٣٠ دقيقة.
    </small></p>}
    {slot&&start!==null&&now<start&&<div className="student-appointment-actions">
     <button type="button" className="btn primary" disabled={busy||!canConfirm} onClick={()=>respond(slot,day,'confirmed')}><CircleCheck size={18} aria-hidden="true"/>{response?.status==='confirmed'?'الحضور مؤكّد':'تأكيد الحضور'}</button>
     <button type="button" className="btn student-excuse-button" disabled={busy||!canCancel} aria-expanded={excuse?.key===key} onClick={()=>{setReplyError(null);setExcuse(excuse?.key===key?null:{key,reason:''})}}><CircleX size={18} aria-hidden="true"/>أعتذر عن الموعد</button>
    </div>}
    {slot&&canCancel&&excuse?.key===key&&<form className="student-excuse-form" onSubmit={event=>{event.preventDefault();void respond(slot,day,'excused',excuse.reason)}}>
     <label className="field"><span>سبب الاعتذار</span><textarea rows={3} required maxLength={500} value={excuse.reason} onChange={event=>setExcuse({key,reason:event.target.value})}/></label>
     <div className="student-appointment-actions">
      <button type="submit" className="btn student-excuse-button" disabled={busy||!excuse.reason.trim()}>إرسال الاعتذار</button>
      <button type="button" className="btn secondary" disabled={busy} onClick={()=>{setExcuse(null);setReplyError(null)}}>إلغاء</button>
     </div>
    </form>}
    {replyError?.key===key&&<p className="error" role="alert">{replyError.message}</p>}
   </article>;
  })}
   {home&&<button type="button" className="btn secondary student-appointments-all" onClick={onOpen}>عرض كل المواعيد</button>}
   </div>
  </details>
  {!home&&(circleData?.appointments||[]).filter(circle=>!circle.day).map(circle=><article className="panel" key={circle.id} style={{padding:16,marginTop:12}}><h3>{circle.name}</h3><p>المعلّم: {circle.teacher_name||'غير محدّد'}</p><p>{circle.schedule||'الموعد غير محدّد'}</p></article>)}
  {!home&&<section aria-labelledby="student-appointment-history" style={{marginTop:24}}>
   <h2 id="student-appointment-history">سجل اللقاءات والدروس</h2>{pdfError&&<p className="error" role="alert">{pdfError}</p>}
   {!pending&&!errors.length&&!circleData?.history.length&&!historyKeys.length&&<p>ما في لقاءات سابقة مسجّلة بعد.</p>}
   {circleData?.history.map(entry=><article className="panel" key={entry.circle_id+':'+entry.day} style={{padding:16,marginTop:12}}>
    <h3>{entry.circle_name}</h3><AppointmentDate day={entry.day}/><small>{entry.day.split('-').reverse().join('-')}</small>
    {entry.lesson?.title&&<p><strong>{entry.lesson.title}</strong></p>}
    {entry.lesson?.content&&<p style={{whiteSpace:'pre-wrap'}}>{entry.lesson.content}</p>}
    {entry.pdf_name&&<button type="button" className="btn secondary" disabled={pdfBusy} onClick={()=>void downloadLesson(entry)}>تنزيل {entry.pdf_name}</button>}
    {entry.status&&<p>الحضور: {attendance[entry.status]||entry.status}</p>}
   </article>)}
   {historyKeys.map(({key,day,slot})=>{
    const evaluation=recitationData?.evaluations[key];
    return <article className="panel" key={key} style={{padding:16,marginTop:12}}>
     <h3>التسميع الفردي</h3><AppointmentDate day={day}/>
     {slot?.teacher_name&&<p>المعلّم: {slot.teacher_name}</p>}
     {evaluation&&<RecitationEvaluation evaluation={evaluation}/>}
    </article>;
   })}
  </section>}
 </section>;
}
const AXES:[string,string][]=[['memorization','الحفظ والثبات'],['retention','الثبات'],['tajweed','أحكام التجويد'],['performance','جودة الأداء']];
export function RecitationEvaluation({evaluation}:{evaluation:Row}){
 const scores=AXES.filter(([key])=>evaluation.scores?.[key]!==undefined);
 if(evaluation.no_show)return <div className="recitation-evaluation"><p><strong>لم يحضر</strong>{evaluation.confirmed?' (بعد تأكيد الحضور)':''}</p>{evaluation.notes&&<p><strong>ملاحظة المعلّم:</strong> {evaluation.notes}</p>}</div>;
 return <div className="recitation-evaluation">{SURAHS[evaluation.best_surah-1]&&<p><strong>أفضل أداء</strong> · سورة {SURAHS[evaluation.best_surah-1].name}</p>}{evaluation.recited&&<p><strong>ما تم تسميعه:</strong> {evaluation.recited}</p>}{scores.length>0&&<ul className="recitation-scores">{scores.map(([key,label])=><li key={key}><span>{key==='memorization'&&evaluation.scores.retention!==undefined?'الحفظ':label}</span><strong>{evaluation.scores[key]} / ٥</strong></li>)}</ul>}{evaluation.notes&&<p><strong>ملاحظة المعلّم:</strong> {evaluation.notes}</p>}</div>;
}
