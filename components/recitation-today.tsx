'use client';
import {useMemo,useState} from 'react';
import {Clock,AlertCircle,Users,CalendarCheck,ChevronLeft,X,MessageCircle,BellRing} from 'lucide-react';
import {addDays,hijriLabel} from '../lib/islamic-calendar';
import {whatsappLink} from '../lib/whatsapp';
type Row=Record<string,any>;
const DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const ar=(n:number)=>new Intl.NumberFormat('ar-LB').format(n);
const clock=(minute:number)=>`${Math.floor(minute/60)%12||12}:${String(minute%60).padStart(2,'0')} ${minute<720?'ص':'م'}`;
const wd=(day:string)=>new Date(day+'T12:00:00Z').getUTCDay();
const shortDate=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});
function beirutMinute(){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());return Number(p.find(x=>x.type==='hour')?.value)*60+Number(p.find(x=>x.type==='minute')?.value)}
const average=(e:Row)=>{const v=Object.values(e?.scores||{}).filter(x=>typeof x==='number') as number[];return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
/** Planned sessions of a slot on the days in [from,to): its weekday, from its start date on. */
function sessions(slot:Row,from:string,to:string){const out:string[]=[];for(let d=from;d<to;d=addDays(d,1))if(wd(d)===slot.weekday&&(!slot.starts_on||slot.starts_on<=d))out.push(d);return out}

/** The teacher's day at a glance, built only from what the schedule already holds. Nothing new is stored. */
export default function RecitationToday({data,today,role,onOpen}:{data:Row;today:string;role:string;onOpen:(day:string,slotId?:string)=>void}){
 const [file,setFile]=useState('');
 const now=beirutMinute(),manager=role!=='teacher';
 const slots:Row[]=data?.slots||[],students:Row[]=data?.students||[],evals:Row=data?.evaluations||{},replies:Row=data?.responses||{};
 const name=(id:string)=>students.find(s=>s.id===id)?.name?.trim()||'طالب';
 const active=(id:string)=>students.find(s=>s.id===id)?.status!=='inactive';
 const todays=slots.filter(s=>s.weekday===wd(today)&&(!s.starts_on||s.starts_on<=today)&&active(s.student_id)).sort((a,b)=>a.minute-b.minute);
 const next=todays.find(s=>s.minute+(s.duration??30)>now&&replies[s.id+':'+today]?.status!=='excused');
 const missed=useMemo(()=>{const out:{slot:Row;day:string}[]=[];for(const s of slots){if(!active(s.student_id))continue;for(const d of sessions(s,addDays(today,-7),addDays(today,1))){if(d===today&&s.minute>now)continue;const k=s.id+':'+d;if(!evals[k]&&replies[k]?.status!=='excused')out.push({slot:s,day:d})}}return out.sort((a,b)=>(b.day+String(b.slot.minute).padStart(4,'0')).localeCompare(a.day+String(a.slot.minute).padStart(4,'0')))},[data,today]);
 const weekStart=addDays(today,-wd(today));
 const week=DAYS.map((label,i)=>{const day=addDays(weekStart,i),list=slots.filter(s=>s.weekday===i&&(!s.starts_on||s.starts_on<=day)&&active(s.student_id));return {label,day,count:list.length,done:list.filter(s=>evals[s.id+':'+day]).length}});
 const mine=[...new Set(slots.filter(s=>active(s.student_id)).map(s=>s.student_id))];
 const stats=(sid:string)=>{const own=slots.filter(s=>s.student_id===sid),from=addDays(today,-30);let planned=0,held=0,excused=0,absent=0;const done:{day:string;e:Row}[]=[];
  for(const s of own){for(const d of sessions(s,from,addDays(today,1))){if(d===today&&s.minute>now)continue;const k=s.id+':'+d;if(replies[k]?.status==='excused'){excused++;continue}planned++;if(evals[k]&&!evals[k].no_show)held++;else if(evals[k]?.no_show)absent++}
   for(const [k,e] of Object.entries(evals))if(k.startsWith(s.id+':'))done.push({day:k.slice(s.id.length+1),e:e as Row})}
  done.sort((a,b)=>b.day.localeCompare(a.day));
  const lastDay=done[0]?.day,since=lastDay?Math.round((Date.parse(today)-Date.parse(lastDay))/86400000):null;
  return {planned,held,excused,absent,rate:planned?Math.round(held/planned*100):null,since,done:done.slice(0,5),slots:own}};
 const nextFor=(sid:string)=>{let best:{slot:Row;day:string}|null=null;for(const sl of slots.filter(x=>x.student_id===sid)){for(let i=0;i<7;i++){const d=addDays(today,i);if(wd(d)!==sl.weekday||(sl.starts_on&&sl.starts_on>d))continue;if(d===today&&sl.minute+(sl.duration??30)<=now)continue;if(!best||d+String(sl.minute).padStart(4,'0')<best.day+String(best.slot.minute).padStart(4,'0'))best={slot:sl,day:d};break}}return best};
 const upcoming=useMemo(()=>{const out:{slot:Row;day:string}[]=[];for(const sl of slots){if(!active(sl.student_id))continue;for(let i=0;i<7;i++){const d=addDays(today,i);if(wd(d)!==sl.weekday||(sl.starts_on&&sl.starts_on>d))continue;if(d===today&&sl.minute+(sl.duration??30)<=now)continue;out.push({slot:sl,day:d})}}return out.sort((a,b)=>(a.day+String(a.slot.minute).padStart(4,'0')).localeCompare(b.day+String(b.slot.minute).padStart(4,'0')))},[data,today,now]);
 const soon=upcoming.find(u=>u.day===today&&u.slot.minute>now&&u.slot.minute-now<=30&&replies[u.slot.id+':'+today]?.status!=='excused');
 const open=file?stats(file):null,student=students.find(s=>s.id===file),wa=whatsappLink(student?.contact);
 return <section className="rt-today" aria-label="يومي في التسميع الفردي">
  <header className="rt-head"><div><span className="eyebrow">{manager?'لمحة اليوم':'يومي'}</span><h2>{shortDate(today)}</h2><small>{hijriLabel(today)}</small></div></header>
  {soon&&<button type="button" className="rt-soon" role="status" onClick={()=>setFile(soon.slot.student_id)}><BellRing size={18} aria-hidden="true"/><span>بعد {ar(soon.slot.minute-now)} دقيقة: موعد <strong>{name(soon.slot.student_id)}</strong></span><ChevronLeft size={18} aria-hidden="true"/></button>}
  {mine.length>0&&<div className="rt-students"><h3>طلابي</h3><div className="student-tiles">{mine.map(id=><button type="button" key={id} className={'student-tile'+(file===id?' is-on':'')} onClick={()=>setFile(f=>f===id?'':id)}><strong>{name(id)}</strong><small>{nextFor(id)?shortDate(nextFor(id)!.day)+' · '+clock(nextFor(id)!.slot.minute):'لا موعد قادم'}</small></button>)}</div></div>}
  {open&&<article className="panel rt-file" aria-label={'ملف '+name(file)}>
   <header><div><h3>{name(file)}</h3>{student?.student_number&&<bdi className="badge neutral">SRG-{student.student_number}</bdi>}</div><button type="button" className="icon-btn" onClick={()=>setFile('')} aria-label="إغلاق الملف"><X size={18}/></button></header>
   <div className="rt-file-stats"><div><strong>{open.rate==null?'—':ar(open.rate)+'٪'}</strong><small>الالتزام آخر ٣٠ يومًا</small></div><div><strong>{open.since==null?'—':ar(open.since)}</strong><small>{open.since==null?'لم يُقيَّم بعد':'يوم منذ آخر لقاء'}</small></div><div><strong>{ar(open.excused)}</strong><small>اعتذار</small></div><div><strong>{ar(open.absent)}</strong><small>غياب</small></div></div>
   <p className="rt-file-slots">{open.slots.map(s=>DAYS[s.weekday]+' '+clock(s.minute)).join(' · ')}</p>
   {nextFor(file)&&<p className="rt-file-next"><strong>الموعد القادم:</strong> {shortDate(nextFor(file)!.day)} · {clock(nextFor(file)!.slot.minute)} · {replies[nextFor(file)!.slot.id+':'+nextFor(file)!.day]?.status==='confirmed'?'أكّد الحضور':replies[nextFor(file)!.slot.id+':'+nextFor(file)!.day]?.status==='excused'?'معتذر':'لم يؤكّد بعد'}</p>}
   {missed.filter(m=>m.slot.student_id===file).slice(0,1).map(({slot,day})=><button key={slot.id+day} type="button" className="btn primary" onClick={()=>onOpen(day,slot.id)}>قيّم لقاء {day===today?'اليوم':shortDate(day)}</button>)}
   {open.done.length?<ol className="rt-file-sessions">{open.done.map(({day,e})=>{const avg=average(e);return <li key={day}><span>{shortDate(day)}</span><strong>{e.no_show?(e.confirmed?'أكّد الحضور ولم يحضر':'لم يحضر'):e.recited||'لم يُذكر ما سُمّع'}</strong>{avg!=null&&<em>{ar(Math.round(avg*10)/10)} / ٥</em>}{e.approved&&<small>معتمد</small>}</li>})}</ol>:<p className="muted">لا تقييمات مسجّلة بعد.</p>}
   {wa&&<a className="btn secondary" target="_blank" rel="noopener noreferrer" href={wa}><MessageCircle size={16}/>تواصل على واتساب</a>}
  </article>}
  {next?<button type="button" className="rt-next" onClick={()=>onOpen(today)}>
   <span className="rt-next-time"><Clock size={18} aria-hidden="true"/>{clock(next.minute)}</span>
   <span className="rt-next-body"><small>{next.minute<=now?'اللقاء الجاري الآن':'اللقاء القادم · بعد '+(next.minute-now>=60?ar(Math.floor((next.minute-now)/60))+' س ':'')+ar((next.minute-now)%60)+' د'}</small><strong>{name(next.student_id)}</strong><em>{replies[next.id+':'+today]?.status==='confirmed'?'أكّد الحضور':'لم يؤكّد بعد'}{next.notes?' · '+next.notes:''}</em></span>
   <ChevronLeft size={20} aria-hidden="true"/>
  </button>:<div className="rt-next is-free"><span className="rt-next-body"><strong>{todays.length?'انتهت لقاءات اليوم':'لا لقاءات اليوم'}</strong><em>{todays.length?'بارك الله في جهدك.':'يومك فاضٍ من التسميع الفردي.'}</em></span></div>}
  <div className="rt-stats">
   <div><Users size={18} aria-hidden="true"/><strong>{ar(mine.length)}</strong><small>{manager?'طالبًا':'من طلابي'}</small></div>
   <div><CalendarCheck size={18} aria-hidden="true"/><strong>{ar(week.reduce((a,d)=>a+d.done,0))}<small>/{ar(week.reduce((a,d)=>a+d.count,0))}</small></strong><small>قُيّمت هذا الأسبوع</small></div>
   <div className={missed.length?'is-warn':''}><AlertCircle size={18} aria-hidden="true"/><strong>{ar(missed.length)}</strong><small>بلا تقييم</small></div>
  </div>
  {upcoming.length>0&&<div className="rt-upcoming"><h3>مواعيد هالأسبوع</h3><ul>{upcoming.slice(0,12).map(({slot,day})=>{const r=replies[slot.id+':'+day]?.status;return <li key={slot.id+day}><button type="button" onClick={()=>setFile(slot.student_id)}><strong>{name(slot.student_id)}</strong><small>{day===today?'اليوم':shortDate(day)} · {clock(slot.minute)}</small><em className={r==='confirmed'?'is-ok':r==='excused'?'is-off':''}>{r==='confirmed'?'أكّد':r==='excused'?'معتذر':'لم يؤكّد'}</em></button></li>})}</ul>{upcoming.length>12&&<small className="muted">و{ar(upcoming.length-12)} غيرها.</small>}</div>}
  <nav className="rt-week" aria-label="أيام هذا الأسبوع">{week.map(d=><button type="button" key={d.day} className={(d.day===today?'is-today ':'')+(d.count?'':'is-empty')} onClick={()=>onOpen(d.day)}><small>{d.label}</small><strong>{ar(Number(d.day.slice(8)))}</strong><span className="rt-dots" aria-label={ar(d.count)+' لقاء'}>{Array.from({length:Math.min(d.count,5)}).map((_,i)=><i key={i} className={i<d.done?'on':''}/>)}</span></button>)}</nav>
  {missed.length>0&&<div className="rt-missed"><h3>فاتت دون تقييم <small>آخر سبعة أيام</small></h3><ul>{missed.slice(0,6).map(({slot,day})=><li key={slot.id+day}><div><strong>{name(slot.student_id)}</strong><small>{day===today?'اليوم':shortDate(day)} · {clock(slot.minute)}</small></div><button type="button" className="btn primary" onClick={()=>onOpen(day,slot.id)}>قيّم الآن</button></li>)}</ul>{missed.length>6&&<small className="muted">و{ar(missed.length-6)} غيرها.</small>}</div>}
 </section>;
}
