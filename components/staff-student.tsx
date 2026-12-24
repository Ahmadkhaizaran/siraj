'use client';
import {useCallback,useEffect,useState} from 'react';
import {GraduationCap} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {beirutDay} from '../lib/islamic-calendar';
import {nextRecitationDay} from '../lib/individual-recitation';
import {TimeField} from './daily-timetable';
type Row=Record<string,any>;
async function api(path:string,body?:Row){const r=await fetchWithDeadline('/api/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});if(r.status===404&&!body)return null;const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر التحميل');return d}

/** Main supervisor: which staff accounts also study as students (user id -> student id). */
export function useStaffStudentLinks(mosqueId:string){
 const [links,setLinks]=useState<Record<string,string>>({});
 const reload=useCallback(async()=>{if(!mosqueId)return;try{const d=await api('staff-student?mosque='+encodeURIComponent(mosqueId));setLinks(d?.links||{})}catch{}},[mosqueId]);
 useEffect(()=>{reload()},[reload]);
 return {links,reload};
}

/** On the teaching team list: make this person a student too (keeps their role), or undo it. */
export function StaffStudentButton({mosqueId,account,linked,onChange}:{mosqueId:string;account:Row;linked:boolean;onChange:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(action:'link'|'unlink'){
  if(action==='unlink'&&!window.confirm('بدك توقّف '+account.name+' كطالب؟ ملفه كطالب وتقييماته بيضلّوا محفوظين.'))return;
  setBusy(true);setError('');try{await api('staff-student',{mosque_id:mosqueId,user_id:account.id,action});onChange()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <>{linked?<button type="button" className="btn secondary staff-student-on" disabled={busy} onClick={()=>run('unlink')} title="بيسمّع كطالب كمان"><GraduationCap size={16}/>طالب كمان ✓</button>:<button type="button" className="btn secondary" disabled={busy} onClick={()=>run('link')}><GraduationCap size={16}/>خلّيه طالب كمان</button>}{error&&<small className="error" role="alert">{error}</small>}</>;
}

const clock=(m:number)=>`${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')} ${m<720?'ص':'م'}`;
const shortDate=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});
const STATUS:Record<string,string>={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر'};
/** For a staff member who also studies: his own appointments and ratings as a student. Shows nothing otherwise. */
export function MyStudentCard({mosqueId}:{mosqueId:string}){
 const [d,setD]=useState<Row|null>(null);
 useEffect(()=>{let live=true;api('staff-student?me=1&mosque='+encodeURIComponent(mosqueId)).then(v=>{if(live)setD(v)}).catch(()=>{});return()=>{live=false}},[mosqueId]);
 if(!d?.student)return null;
 const today=beirutDay();
 const next=(d.slots||[]).map((s:Row)=>({slot:s,day:nextRecitationDay(s as any)})).sort((a:Row,b:Row)=>(a.day+String(a.slot.minute).padStart(4,'0')).localeCompare(b.day+String(b.slot.minute).padStart(4,'0')));
 const rated=Object.entries(d.evaluations||{}).map(([k,e])=>({day:k.slice(-10),e:e as Row})).filter(x=>x.day<=today).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,5);
 return <section className="panel my-student-card" aria-label="تسميعي كطالب">
  <header><GraduationCap size={20}/><div><h3>تسميعي كطالب</h3><small>{d.student.circle_name||'التسميع الفردي'}</small></div></header>
  {next.length?<ul className="my-student-next">{next.map(({slot,day}:Row)=><li key={slot.id}><strong>{day===today?'اليوم':shortDate(day)} · {clock(slot.minute)}</strong><small>مع {slot.teacher_name}</small></li>)}</ul>:<p className="muted">ما في موعد تسميع محدّد لك بعد. المشرف الأساسي بيحدّده مع أستاذك.</p>}
  {rated.length>0&&<><h4>آخر تقييماتي</h4><ul className="my-student-rated">{rated.map(({day,e})=><li key={day}><span>{shortDate(day)}</span><strong>{e.no_show?'لم أحضر':Object.entries(e.scores||{}).map(([,v])=>v).join(' · ')+' / ٥'}</strong>{e.recited&&<small>{e.recited}</small>}</li>)}</ul></>}
  {(d.circles||[]).length>0&&<><h4>حضوري بالحلقات</h4><ul className="my-student-rated">{d.circles.slice(0,5).map((c:Row)=><li key={c.day+c.circle_name}><span>{shortDate(c.day)} · {c.circle_name}</span><strong>{STATUS[c.status]||c.status}{c.points!=null?' · '+c.points+' نقطة':''}</strong></li>)}</ul></>}
 </section>;
}

const DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
/**
 * «أنا كطالب» in حسابي: any member of the teaching team signs himself up as a student, joins any
 * halaqa he doesn't teach, and books his own individual recitation with another teacher. Keeps his role.
 */
export function StaffAsStudent({mosqueId,recitation=true}:{mosqueId:string;recitation?:boolean}){
 const [d,setD]=useState<Row|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [join,setJoin]=useState(''),[teacher,setTeacher]=useState(''),[weekday,setWeekday]=useState(String(new Date().getDay())),[time,setTime]=useState('17:00'),[duration,setDuration]=useState('30');
 const load=useCallback(async()=>{try{setD(await api('staff-student?me=1&mosque='+encodeURIComponent(mosqueId)))}catch(e){setError((e as Error).message)}},[mosqueId]);
 useEffect(()=>{load()},[load]);
 async function act(fn:()=>Promise<any>,done:string){setBusy(true);setError('');setNotice('');try{await fn();await load();setNotice(done)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!d)return null;
 if(!d.student)return <section className="panel my-student-card" aria-label="أنا كطالب"><header><GraduationCap size={20}/><div><h3>أنا كطالب</h3><small>إذا بتسمّع عند أستاذ أو بتحضر حلقة، سجّل حالك كطالب. بتضل بصفتك بفريق التعليم.</small></div></header><button type="button" className="btn primary" disabled={busy} onClick={()=>act(()=>api('staff-student',{mosque_id:mosqueId,action:'self_link'}),'صرت مسجّل كطالب')}>سجّلني كطالب</button>{error&&<p className="error" role="alert">{error}</p>}</section>;
 const joined=(d.halaqat||[]).filter((c:Row)=>c.joined),others=(d.halaqat||[]).filter((c:Row)=>!c.joined&&!c.mine);
 const [h,m]=time.split(':').map(Number);
 return <section className="panel my-student-card" aria-label="أنا كطالب">
  <header><GraduationCap size={20}/><div><h3>أنا كطالب</h3><small>أستاذ الحلقة أو أستاذ التسميع بيقيّمك، وما فيك تقيّم حالك.</small></div></header>
  <h4>حلقاتي كطالب</h4>
  {joined.length?<ul className="my-student-next">{joined.map((c:Row)=><li key={c.id} className="my-student-row"><span><strong>{c.name}</strong><small>{c.teacher_name?'مع '+c.teacher_name:''}</small></span><button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(window.confirm('بدك تطلع من حلقة '+c.name+' كطالب؟'))act(()=>api('staff-student',{mosque_id:mosqueId,action:'leave_circle',circle_id:c.id}),'طلعت من الحلقة')}}>اطلع</button></li>)}</ul>:<p className="muted">مش منضمّ لأي حلقة كطالب.</p>}
  {others.length>0&&<div className="my-student-form"><select value={join} onChange={e=>setJoin(e.target.value)} aria-label="اختار حلقة"><option value="">اختار حلقة</option>{others.map((c:Row)=><option key={c.id} value={c.id}>{c.name}{c.teacher_name?' · '+c.teacher_name:''}</option>)}</select><button type="button" className="btn primary" disabled={busy||!join} onClick={()=>act(()=>api('staff-student',{mosque_id:mosqueId,action:'join_circle',circle_id:join}),'انضمّيت للحلقة')}>ضيفني عالحلقة</button></div>}
  {recitation&&<><h4>تسميعي الفردي</h4>
  {(d.slots||[]).length?<ul className="my-student-next">{d.slots.map((s:Row)=><li key={s.id} className="my-student-row"><span><strong>{DAYS[s.weekday]} · {clock(s.minute)}</strong><small>مع {s.teacher_name}</small></span><button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(window.confirm('بدك تلغي هالموعد الأسبوعي؟'))act(()=>api('individual-recitation',{mosque_id:mosqueId,action:'delete',id:s.id,self:true}),'انلغى الموعد')}}>إلغاء</button></li>)}</ul>:<p className="muted">ما عندك موعد تسميع بعد.</p>}
  <div className="my-student-form">
   <select value={teacher} onChange={e=>setTeacher(e.target.value)} aria-label="الأستاذ"><option value="">اختار الأستاذ</option>{(d.teachers||[]).map((t:Row)=><option key={t.id} value={t.id} disabled={!t.has_phone}>{t.name}{t.has_phone?'':' (ما إله رقم)'}</option>)}</select>
   <select value={weekday} onChange={e=>setWeekday(e.target.value)} aria-label="اليوم">{DAYS.map((n,i)=><option key={i} value={i}>{n}</option>)}</select>
   <TimeField label="الساعة" value={time} onChange={setTime}/>
   <label className="field"><span>المدة بالدقائق</span><input type="text" inputMode="numeric" maxLength={3} value={duration} onChange={e=>{const v=e.target.value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));if(/^\d{0,3}$/.test(v))setDuration(v)}}/></label>
   <button type="button" className="btn primary" disabled={busy||!teacher||!time||!Number(duration)} onClick={()=>act(()=>api('individual-recitation',{mosque_id:mosqueId,action:'save',self:true,student_id:d.student.id,teacher_id:teacher,weekday:Number(weekday),minute:h*60+m,duration:Number(duration)}),'انحجز موعدك')}>احجز موعد التسميع</button>
  </div></>}
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="learning-notice" role="status">{notice}</p>}
 </section>;
}
