'use client';
import {useCallback,useEffect,useState} from 'react';
import {GraduationCap} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {beirutDay} from '../lib/islamic-calendar';
import {nextRecitationDay} from '../lib/individual-recitation';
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
