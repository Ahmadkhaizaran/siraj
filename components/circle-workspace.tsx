'use client';
import {normalizeMarkInput,validMarkInput} from '../lib/mark-input';
import {fetchWithDeadline} from '../lib/client-request';
import {useEffect,useMemo,useRef,useState} from 'react';
import {BookOpen,ArrowRight,CalendarDays,Check,Plus,Settings,Users,LoaderCircle,X} from 'lucide-react';
import StudentAccountRecovery from './student-account-recovery';
import EncounterMemoryInput from './encounter-memory-input';
import CircleRing from './circle-ring';
import StudentLearning from './student-learning';
import {memoryDiff} from '../lib/memory-updates';
import {SURAHS} from '../lib/quran';
import {beirutDay} from '../lib/islamic-calendar';
const WEEKDAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
import {MARKS,earnedPoints,marksForCircle,circleScoreMaximum} from '../lib/student-ranks';
type Row=Record<string,any>;
const empty=()=>({status:'',quran:'',religion:'',conduct:'',activity:'',tajweed:'',performance:'',notes:''});
const perf=(kind:string,attending:boolean,value:any)=>kind==='quran'&&attending&&value!==''&&value!=null&&/^\d$/.test(String(value))&&Number(value)<=5?Number(value):null;
const statusNames:Record<string,string>={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر'};
async function request(path:string,body?:Row){
 const r=await fetchWithDeadline('/api/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر تحميل اللقاء');return d;
}
function CircleMaterials({mosque,circle,day,report,pdfName,canUpload}:{mosque:string;circle:string;day:string;report:{week:string;text:string;version:string}|null;pdfName:string|null;canUpload:boolean}){
 const [month,setMonth]=useState(day.slice(0,7));
 const [monthly,setMonthly]=useState<{weeks:{week:string;report:string;author:string}[];text:string;version:string}|null>(null);
 const [monthError,setMonthError]=useState(''),[monthRevision,setMonthRevision]=useState(0);
 useEffect(()=>{
  if(!report||!month)return;
  let live=true;setMonthly(null);setMonthError('');
  const query=new URLSearchParams({mosque,circle_id:circle,date:month+'-01'});
  request('circle-weekly-report?'+query).then(result=>{if(live)setMonthly(result)}).catch(e=>{if(live)setMonthError(e.message)});
  return()=>{live=false};
 },[mosque,circle,month,Boolean(report),monthRevision]);
 const [draft,setDraft]=useState(report?.text||''),[version,setVersion]=useState(report?.version||'');
 const [name,setName]=useState(pdfName),[file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const target={mosque_id:mosque,circle_id:circle,date:day};
 async function perform(task:()=>Promise<void>){
  setBusy(true);setError('');setNotice('');
  try{await task()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <>
  {report&&<form className="panel modal-form" style={{marginBottom:16}} onSubmit={e=>{e.preventDefault();void perform(async()=>{
   const result=await request('circle-weekly-report',{...target,report:draft,version});
   setVersion(result.version);setMonthRevision(value=>value+1);setNotice('تم حفظ التقرير الأسبوعي.');
  })}}>
   <h2>تقرير المشرف الأسبوعي</h2>
   <p>أسبوع {report.week}</p>
   <label className="field"><span>تقييم الحلقة وملاحظات المشرف</span><textarea rows={4} required maxLength={5000} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)}/></label>
   <button className="btn primary" disabled={busy||!draft.trim()}>حفظ التقرير الأسبوعي</button>
  </form>}
  {report&&<details className="panel modal-form" style={{marginBottom:16}}>
   <summary>ملخّص التقييمات الشهري</summary>
   <label className="field"><span>الشهر</span><input type="month" value={month} disabled={busy} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></label>
   {monthError&&<p className="error" role="alert">{monthError}</p>}
   {monthly&&<>
    {monthly.weeks.length?<ul>{monthly.weeks.map(entry=><li key={entry.week}><strong>{entry.week} · {entry.author}</strong><p style={{whiteSpace:'pre-wrap'}}>{entry.report}</p></li>)}</ul>:<p>ما في تقارير أسبوعية بهالشهر.</p>}
    <form onSubmit={e=>{e.preventDefault();void perform(async()=>{
     const result=await request('circle-weekly-report',{...target,date:month+'-01',report:monthly.text,version:monthly.version,monthly:true});
     setMonthly({...monthly,version:result.version});setNotice('تم حفظ الملخّص الشهري.');
    })}}>
     <label className="field"><span>ملخّص الشهر ومتابعة الطلاب</span><textarea rows={4} maxLength={5000} required value={monthly.text} disabled={busy} onChange={e=>setMonthly({...monthly,text:e.target.value})}/></label>
     <button className="btn primary" disabled={busy||!monthly.text.trim()}>حفظ الملخّص الشهري</button>
    </form>
   </>}
  </details>}
  {(name||canUpload)&&<form className="panel modal-form" style={{marginBottom:16}} onSubmit={e=>{
   e.preventDefault();const input=e.currentTarget;
   if(!file)return;
   void perform(async()=>{
    if(file.size>3*1024*1024)throw Error('الحد الأقصى للملف ٣ ميغابايت.');
    const data=await new Promise<string>((resolve,reject)=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(String(reader.result).split(',')[1]);
     reader.onerror=()=>reject(Error('تعذّرت قراءة الملف.'));
     reader.readAsDataURL(file);
    });
    const result=await request('circle-lesson-pdf',{...target,name:file.name,base64:data});
    setName(result.name);setFile(null);input.reset();setNotice('تم حفظ ملف الدرس.');
   });
  }}>
   <h2>ملف الدرس الديني</h2>
   {name&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>void perform(async()=>{
    const query=new URLSearchParams({mosque,circle_id:circle,date:day});
    const result=await request('circle-lesson-pdf?'+query);
    const bytes=Uint8Array.from(atob(result.base64),char=>char.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const link=document.createElement('a');link.href=url;link.download=result.name;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   })}>تنزيل {name}</button>}
   {canUpload&&<>
    <label className="field"><span>{name?'استبدال ملف الـ PDF':'إرفاق ملف PDF'}</span><input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>setFile(e.target.files?.[0]||null)}/><small>الحد الأقصى ٣ ميغابايت.</small></label>
    <button className="btn primary" disabled={busy||!file}>حفظ ملف الدرس</button>
   </>}
  </form>}
  {error&&<p className="error" role="alert">{error}</p>}
  {notice&&<p className="learning-notice" role="status">{notice}</p>}
 </>;
}
export default function CircleWorkspace({data,mineOnly=false,groupAll=false,onCreate,onEdit,onSaved}:{data:Row;mineOnly?:boolean;groupAll?:boolean;onCreate?:()=>void;onEdit?:(circle:Row)=>void;onSaved?:()=>void}){

 const [memoryErrors,setMemoryErrors]=useState<Record<string,string>>({}),[enrolling,setEnrolling]=useState(false),[enrollmentSearch,setEnrollmentSearch]=useState('');
 function closeEnrollment(){if(busy)return;setEnrolling(false);setEnrollmentSearch('');setMembers(session?.member_ids||[]);}
 const [category,setCategory]=useState<'quran'|'religion'|null>(null);
 const [selected,setSelected]=useState(''),[day,setDay]=useState(''),[session,setSession]=useState<Row|null>(null),[drafts,setDrafts]=useState<Record<string,Row>>({}),[members,setMembers]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [lessonTitle,setLessonTitle]=useState(''),[lessonContent,setLessonContent]=useState('');
 const [openStudent,setOpenStudent]=useState('');
 function openFile(id:string){setOpenStudent(id);setError('');setNotice('');if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'smooth'})}
 const [today,setToday]=useState(beirutDay);
 useEffect(()=>{const timer=setInterval(()=>setToday(beirutDay()),30000);return()=>clearInterval(timer)},[]);
 const [policy,setPolicy]=useState({weekday:1,weekdays:[1],mode:'day',time:'18:00',prayer:'Isha',delay:20,label:''});
 const assignedOnly=mineOnly||data.user.role==='teacher';
 const circles:Row[]=(data.circles||[]).filter((c:Row)=>!assignedOnly||c.teacher_id===data.user.id);
 const circle=circles.find(c=>c.id===selected),mid=data.mosque_id;
 const enrollmentStudents:Row[]=useMemo(()=>{
  if(!enrolling)return [];
  const normalize=(value:string)=>value.normalize('NFKC').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLocaleLowerCase('ar').trim();
  const terms=normalize(enrollmentSearch).split(/\s+/).filter(Boolean);
  return (data.students||[]).filter((s:Row)=>s.status==='active'&&terms.every(term=>normalize(s.name).includes(term))).slice().sort((a:Row,b:Row)=>a.name.localeCompare(b.name,'ar',{sensitivity:'base'})||a.id.localeCompare(b.id));
 },[data.students,enrollmentSearch,enrolling]);
 const active=useRef('');active.current=selected+'|'+day;
 const url='circle-session?mosque='+encodeURIComponent(mid)+'&circle_id='+encodeURIComponent(selected)+(day?'&date='+day:'');
 function apply(d:Row,preserve=false){setLessonTitle(d.lesson?.title||'');setLessonContent(d.lesson?.content||'');setSession(d);if(d.schedule)setPolicy(p=>({...p,...d.schedule,weekdays:d.schedule.weekdays??[d.schedule.weekday]}));setDrafts(current=>Object.fromEntries(d.students.map((s:Row)=>[s.id,preserve&&current[s.id]&&!s.record?current[s.id]:{...empty(),...(s.record||{}),tajweed:s.record?.tajweed??'',performance:s.record?.performance??'',memory:s.memory||[],memoryBaseline:s.memory||[]}])));setMembers(d.member_ids)}
 async function reload(preserve=false){const key=selected+'|'+day,d=await request(url);if(active.current===key)apply(d,preserve)}
 useEffect(()=>{
  let live=true;setMemoryErrors({});setEnrolling(false);setSession(null);setError('');setNotice('');setOpenStudent('');
  if(selected&&circle)request(url).then(d=>{if(live)apply(d)}).catch(e=>{if(live)setError(e.message)});
  return()=>{live=false};
 },[url,selected,!!circle]);
 useEffect(()=>{if(!selected||session?.can_record)return;const t=setInterval(()=>{reload().catch(()=>{})},60000);return()=>clearInterval(t)},[selected,url,session?.can_record]);
 useEffect(()=>{if(selected&&!day&&session?.date&&session.date<today)reload().catch(()=>{})},[today,session?.date,selected,day]);
 const queue=useRef<Promise<void>>(Promise.resolve()),sessionRef=useRef<Row|null>(null),draftsRef=useRef<Record<string,Row>>({});sessionRef.current=session;draftsRef.current=drafts;
 const [ringBusy,setRingBusy]=useState(0);
 /** A tap on the circle saves that student's attendance straight away, one save at a time; marks typed so far stay as they are. */
 function markAttendance(sid:string,status:string){
  if(!circle||!session)return;change(sid,'status',status);setError('');setNotice('');setRingBusy(n=>n+1);
  const kind=circle.kind,circleId=selected,sessionUrl=url;
  queue.current=queue.current.then(async()=>{
   const current=sessionRef.current;if(!current)return;
   const d={...empty(),...(draftsRef.current[sid]||{}),status} as Row,attending=['present','late'].includes(status);
   const marks=marksForCircle(kind).filter(([key])=>key!=='attendance');
   await request('circle-session',{individual:true,mosque_id:mid,circle_id:circleId,date:current.date,revision:current.revision,records:[{student_id:sid,status,notes:d.notes||'',...Object.fromEntries(marks.map(([key,,max])=>[key,attending&&validMarkInput(d[key],max)?Number(d[key]||0):0])),performance:perf(kind,attending,d.performance),memory_updates:[]}]});
   const fresh=await request(sessionUrl);setSession(fresh);sessionRef.current=fresh;
  }).catch(e=>setError((e as Error).message)).finally(()=>setRingBusy(n=>n-1));
 }
 function change(sid:string,key:string,value:any){setDrafts(all=>{const next={...empty(),...all[sid],[key]:value};if(key==='status'&&['absent','excused'].includes(value)){for(const [mark] of MARKS)if(mark!=='attendance')(next as Row)[mark]='';(next as Row).performance=''}return {...all,[sid]:next}});setNotice('')}
 async function saveStudent(sid:string){
  if(!session||!circle||busy||ringBusy)return;setError('');setNotice('');const d=drafts[sid]||empty();const status=d.status||'absent';const attending=['present','late'].includes(status);
  if(attending&&memoryErrors[sid]){setError(memoryErrors[sid]);return;}
  const marks=marksForCircle(circle.kind).filter(([key])=>key!=='attendance');
  for(const [key,label,max] of marks)if(attending&&!validMarkInput(d[key],max)){setError('تحقّق من علامة '+label+'؛ الحد الأعلى '+max);return;}
  if(status==='excused'&&!String(d.notes||'').trim()){setError('أضف سبب الاعتذار');return;}
  if(attending&&circle.kind==='quran'&&String(d.performance??'')!==''&&perf('quran',true,d.performance)==null){setError('علامة الأداء من صفر إلى خمسة');return;}
  const student=session.students.find((s:Row)=>s.id===sid);setBusy(true);
  try{await request('circle-session',{individual:true,mosque_id:mid,circle_id:selected,date:session.date,revision:session.revision,records:[{student_id:sid,status,notes:(d as Row).unprepared&&!String(d.notes||'').includes('لم يحضّر')?('لم يحضّر التسميع. '+(d.notes||'')).trim():d.notes,...Object.fromEntries(marks.map(([key])=>[key,attending?Number(d[key]||0):0])),performance:perf(circle.kind,attending,d.performance),memory_updates:circle.kind==='quran'&&attending?memoryDiff(d.memoryBaseline||student.memory||[],d.memory||student.memory||[]):[]}]});
   const fresh=await request(url);setSession(fresh);sessionRef.current=fresh;setDrafts(current=>{const saved=fresh.students.find((x:Row)=>x.id===sid);return saved?.record?{...current,[sid]:{...empty(),...saved.record,tajweed:saved.record.tajweed??'',performance:saved.record.performance??'',memory:saved.memory||[],memoryBaseline:saved.memory||[]}}:current});setNotice('تم حفظ '+student.name+' وحده. باقي الطلاب لم يتغيّروا.');onSaved?.();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function joinSelf(){setBusy(true);setError('');setNotice('');try{for(const body of [{mosque_id:mid,action:'self_link'},{mosque_id:mid,action:'join_circle',circle_id:selected}]){const r=await fetchWithDeadline('/api/staff-student',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const v:any=await r.json();if(!r.ok)throw Error(v.error||'تعذّر إضافتك كطالب')}await reload(true);setEnrolling(false);setNotice('انضافيت كطالب بهالحلقة. أستاذ الحلقة هو اللي بيقيّمك.');onSaved?.()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function saveMembers(){setBusy(true);setError('');setNotice('');try{await request('circle-enrollments',{mosque_id:mid,circle_id:selected,student_ids:members,append:true});await reload(true);setEnrolling(false);setNotice('تمت إضافة الطلاب للحلقة دون تغيير حلقاتهم الأخرى');onSaved?.()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 // The main supervisor's halaqat page: his own halaqat first, then every other teacher's, grouped by teacher.
 if(!circle&&groupAll&&!assignedOnly){
  const shown=circles.filter(c=>!category||(category==='quran'?c.kind==='quran':c.kind!=='quran'));
  const card=(c:Row)=><article className="panel circle-session-card" key={c.id}><BookOpen size={26}/><h2>{c.name}</h2><span className="badge neutral">{c.kind==='quran'?'حلقة قرآن':c.kind==='religion'?'حلقة دين':'حلقة أخرى'}</span><p>{c.level}{c.schedule?' · '+c.schedule:''}</p><small>{data.students.filter((s:Row)=>s.status==='active'&&(s.circle_id===c.id||s.circle_ids?.includes(c.id))).length} طالب منتظم</small><footer><button className="btn primary" onClick={()=>{setSelected(c.id);setDay('')}}>افتح الحلقة</button>{onEdit&&<button className="icon-btn" aria-label={'إعدادات '+c.name} onClick={()=>onEdit(c)}><Settings size={18}/></button>}</footer></article>;
  const mine=shown.filter(c=>c.teacher_id===data.user.id);
  const groups=new Map<string,Row[]>();for(const c of shown.filter(c=>c.teacher_id!==data.user.id)){const k=c.teacher_name||'بلا معلّم';groups.set(k,[...(groups.get(k)||[]),c])}
  const others=[...groups.entries()].sort((a,b)=>a[0]==='بلا معلّم'?1:b[0]==='بلا معلّم'?-1:a[0].localeCompare(b[0],'ar'));
  return <section className="circle-workspace halaqat-all"><div className="page-heading"><div><span className="eyebrow">حلقاتي</span><h1>الحلقات</h1><p>حلقاتك أوّلًا، وبعدها حلقات كل معلّم.</p></div>{onCreate&&<button className="btn primary" onClick={onCreate}><Plus size={17}/>إضافة حلقة</button>}</div><nav className="platform-section-tabs" aria-label="نوع الحلقات"><button type="button" className={'btn '+(!category?'primary':'secondary')} onClick={()=>setCategory(null)}>الكل ({circles.length})</button>{([['quran','القرآن'],['religion','الدين']] as const).map(([kind,label])=><button type="button" key={kind} className={'btn '+(category===kind?'primary':'secondary')} onClick={()=>setCategory(kind)}>{label} ({circles.filter(c=>kind==='quran'?c.kind==='quran':c.kind!=='quran').length})</button>)}</nav>
   {mine.length>0&&<section className="halaqat-group"><h2>حلقاتي <small>({mine.length})</small></h2><div className="cards-grid">{mine.map(card)}</div></section>}
   {others.map(([teacher,list])=><section className="halaqat-group" key={teacher}><h2>{teacher} <small>({list.length})</small></h2><div className="cards-grid">{list.map(card)}</div></section>)}
   {!shown.length&&<div className="panel empty"><BookOpen size={28}/><h2>ما في حلقات بعد</h2><p>{onCreate?'زيد أول حلقة وعيّن معلّمها.':'بس تنضاف حلقات بتبيّن هون.'}</p></div>}
  </section>;
 }
 if(!circle&&!assignedOnly&&!category)return <section className="circle-workspace"><div className="page-heading"><div><span className="eyebrow">تنظيم الحلقات</span><h1>الحلقات ولقاءاتها</h1><p>اختر نوع الحلقات للاطلاع على طلابها ولقاءاتها.</p></div>{onCreate&&<button className="btn primary" onClick={onCreate}><Plus size={17}/>إضافة حلقة</button>}</div><div className="tools-grid">{([['religion','حلقات الدين'],['quran','حلقات القرآن']] as const).map(([kind,label])=><button type="button" className="panel tool-card" key={kind} onClick={()=>setCategory(kind)}><BookOpen size={32}/><h2>{label}</h2><p>{circles.filter(c=>kind==='quran'?c.kind==='quran':c.kind!=='quran').length} حلقة</p><span>عرض الحلقات<ArrowRight size={17}/></span></button>)}</div></section>;
 if(!circle)return <section className="circle-workspace"><div className="page-heading"><div><span className="eyebrow">المساحة التعليمية</span><h1>{assignedOnly?'حلقاتي':category==='quran'?'حلقات القرآن':'حلقات الدين'}</h1><p>{mineOnly?'الحلقات المسندة إليك للتعليم، مهما كانت صفتك الإدارية.':'حلقات الجهة؛ افتح الحلقة للاطلاع على طلابها ولقاءاتها اليومية.'}</p></div>{onCreate&&<button className="btn primary" onClick={onCreate}><Plus size={17}/>إضافة حلقة</button>}</div>{!assignedOnly&&<button type="button" className="text-button" onClick={()=>setCategory(null)}><ArrowRight size={17}/>العودة إلى أنواع الحلقات</button>}{assignedOnly&&<nav className="platform-section-tabs" aria-label="أنواع حلقاتي"><button type="button" className={'btn '+(!category?'primary':'secondary')} onClick={()=>setCategory(null)}>كل حلقاتي ({circles.length})</button>{([['quran','حلقات القرآن'],['religion','حلقات الدين']] as const).map(([kind,label])=><button type="button" key={kind} className={'btn '+(category===kind?'primary':'secondary')} onClick={()=>setCategory(kind)}>{label} ({circles.filter(c=>kind==='quran'?c.kind==='quran':c.kind!=='quran').length})</button>)}</nav>}<div className="cards-grid">{circles.filter(c=>!category||(category==='quran'?c.kind==='quran':c.kind!=='quran')).map(c=><article className="panel circle-session-card" key={c.id}><BookOpen size={26}/><h2>{c.name}</h2><span className="badge neutral">{c.kind==='quran'?'حلقة قرآن':c.kind==='religion'?'حلقة دين':'حلقة أخرى'}</span><p>{c.teacher_name||'لم يُعيّن المدرّس'}</p><p>{c.level}{c.schedule?' · '+c.schedule:''}</p><small>{data.students.filter((s:Row)=>s.status==='active'&&(s.circle_id===c.id||s.circle_ids?.includes(c.id))).length} طالب منتظم</small><footer><button className="btn primary" onClick={()=>{setSelected(c.id);setDay('')}}>طلاب الحلقة واللقاء الأسبوعي</button>{onEdit&&<button className="icon-btn" aria-label={'إعدادات '+c.name} onClick={()=>onEdit(c)}><Settings size={18}/></button>}</footer></article>)}</div>{!circles.some(c=>assignedOnly||!category||(category==='quran'?c.kind==='quran':c.kind!=='quran'))&&<div className="panel empty"><BookOpen size={28}/><h2>{mineOnly?'لا توجد حلقات مسندة إليك بعد':'لم تُضف حلقات بعد'}</h2><p>{mineOnly?'يستطيع المشرف الأساسي إسناد حلقة إلى المدرّس أو المشرف أو إلى نفسه.':'ابدأ بإنشاء الحلقة وتعيين المسؤول عنها.'}</p></div>}</section>;
 const encounterDate=session?.date||day;
 const future=encounterDate>today,editable=!!session?.can_record&&encounterDate===today&&!busy;
 const schedule=session?.schedule;
 const clock=(time:string)=>{const [h,m]=time.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' صباحًا':' مساءً')};
 const prayerNames:Row={Fajr:'الفجر',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
 const weeklyLabel=schedule?'كل '+(schedule.weekdays??[schedule.weekday]).map((day:number)=>WEEKDAYS[day]).join('، ')+(schedule.mode==='clock'?' الساعة '+clock(schedule.time):schedule.mode==='prayer'?' بعد صلاة '+prayerNames[schedule.prayer]+' بـ '+schedule.delay+' دقيقة':schedule.mode==='text'?' · '+schedule.label:''):'بانتظار تحديد اليوم الأسبوعي';
 const title=encounterDate?new Date(encounterDate+'T12:00:00').toLocaleDateString('ar-LB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'جارٍ تحميل موعد الحلقة';
 return <section className="circle-workspace"><button className="text-button" disabled={busy} onClick={()=>setSelected('')}><ArrowRight size={17}/>العودة إلى {mineOnly?'حلقاتي':'الحلقات'}</button>{session?.can_enroll&&<button type="button" className="btn secondary" onClick={()=>{setEnrollmentSearch('');setEnrolling(true)}}>إضافة طلاب للحلقة</button>}{enrolling&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label="إضافة طلاب للحلقة"><header><h2>إضافة طلاب للحلقة</h2><button type="button" className="icon-btn" aria-label="إغلاق إضافة الطلاب للحلقة" disabled={busy} onClick={closeEnrollment}><X size={20}/></button></header><div className="modal-form"><p>يمكن إضافة الطالب حتى لو كان في حلقة أخرى؛ عضويته هناك تبقى كما هي.</p>{circle.teacher_id!==data.user.id&&['primary','supervisor','teacher'].includes(data.user.role)&&<button type="button" className="btn secondary self-join" disabled={busy} onClick={joinSelf}>ضيفني أنا كطالب بهالحلقة</button>}<label className="field"><span>البحث عن طالب بالاسم</span><input type="search" autoFocus aria-label="البحث عن طالب لإضافته للحلقة" placeholder="اكتب اسم الطالب أو جزءًا منه…" value={enrollmentSearch} onChange={e=>setEnrollmentSearch(e.target.value)}/></label><p role="status">{enrollmentStudents.length} نتيجة · {members.length} طالب محدّد</p>{!enrollmentStudents.length&&<p>لا يوجد طلاب مطابقون للبحث.</p>}<div className="encounter-member-list">{enrollmentStudents.map((s:Row)=><label key={s.id}><input type="checkbox" disabled={busy||session?.member_ids.includes(s.id)} checked={members.includes(s.id)} onChange={e=>setMembers(a=>e.target.checked?[...a,s.id]:a.filter(id=>id!==s.id))}/>{s.name}{session?.member_ids.includes(s.id)&&<small>مضاف مسبقًا</small>}</label>)}</div>{error&&<p className="error" role="alert">{error}</p>}<footer className="modal-footer"><button type="button" className="btn secondary" disabled={busy} onClick={closeEnrollment}>إغلاق</button><button type="button" className="btn primary" disabled={busy} onClick={saveMembers}>حفظ إضافة الطلاب</button></footer></div></section></div>}<div className="page-heading"><div><span className="eyebrow">{circle.teacher_name||'لم يُعيّن المدرّس'}</span><h1>{circle.name}</h1><p>لقاء {title} · بتوقيت لبنان</p></div></div><div className="panel encounter-toolbar"><CalendarDays size={23}/><div><strong>{weeklyLabel}</strong><p>التقييم متاح في يوم الحلقة فقط، من ١٢ منتصف الليل حتى نهاية اليوم بتوقيت بيروت. احفظ كل طالب من بطاقته بشكل مستقل.</p>{session?.next_date&&<small>موعد اللقاء الأسبوعي: {session.next_date}</small>}</div>{day&&<button type="button" className="btn secondary" disabled={busy} onClick={()=>setDay('')}>العودة إلى الموعد الأسبوعي</button>}</div>
 {session?.substitute&&session?.can_record&&<p className="info-strip substitute-strip">أنت تقيّم هذه الحلقة بالنيابة عن مدرّسها. يُسجَّل اسمك على التقييم.</p>}{future&&<p className="info-strip">لقاء قادم: يمكنك مراجعة قائمة الطلاب الآن، وتسجيل الحضور والعلامات في يوم اللقاء.</p>}
 {!future&&session&&(!session.can_record||encounterDate!==today)&&<p className="info-strip">{encounterDate!==today?'انتهى يوم الحلقة؛ هذا السجل للعرض فقط.':session.window?.reason||'هذا السجل للعرض فقط'}</p>}
 {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="learning-notice" role="status">{notice}</p>}
 {!session?<div className="panel empty"><p role="status">{error?'تعذّر تحميل سجل اللقاء':'جارٍ تحميل طلاب الحلقة…'}</p><button className="btn secondary" onClick={()=>reload().catch(e=>setError(e.message))}>إعادة التحميل</button></div>:<>
 {!openStudent&&<><CircleRing seats={session.students.map((s:Row)=>({id:s.id,name:String(s.name||''),status:(drafts[s.id]||empty()).status,editable:editable}))} saving={ringBusy>0} onStatus={(id,v)=>markAttendance(id,v)}/>
 <section className="panel student-tiles-panel" aria-label="طلاب الحلقة"><h3>طلاب الحلقة</h3><p className="muted">اضغط على الاسم لفتح ملفه وتقييمه.</p><div className="student-tiles">{session.students.map((s:Row)=>{const d=drafts[s.id]||empty(),st=s.record?.status||d.status||'';return <button type="button" key={s.id} className={'student-tile is-'+(st||'none')} onClick={()=>openFile(s.id)}><span className="student-tile-dot" aria-hidden="true"/><strong>{s.name}</strong><small>{st?statusNames[st]:'لم يُسجّل بعد'}{s.record?' · '+s.record.points+' نقطة':''}{s.record?.performance!=null?' · أداء '+s.record.performance+'/٥':''}</small></button>})}</div></section></>}
 {openStudent&&<button type="button" className="btn secondary student-file-back" disabled={busy} onClick={()=>setOpenStudent('')}><ArrowRight size={16}/>الرجوع إلى طلاب الحلقة</button>}
 <div className="encounter-students">{session.students.filter((s:Row)=>s.id===openStudent).map((s:Row)=>{const d=drafts[s.id]||empty(),attending=['present','late'].includes(d.status),attendance=d.status==='present'?3:d.status==='late'?2:0,studentEditable=editable&&!ringBusy,points=s.record&&!studentEditable?Number(s.record.points):earnedPoints({...d,attendance,...(circle.kind==='quran'?{religion:0,activity:0}:circle.kind==='religion'?{quran:0,tajweed:0}:{})});return <article className="panel encounter-student" key={s.id}><header><label className="encounter-check"><input type="checkbox" aria-label={'حاضر: '+s.name} checked={d.status==='present'} disabled={!studentEditable} onChange={e=>change(s.id,'status',e.target.checked?'present':'absent')}/><span><strong>{s.name}</strong><small>{s.student_code&&<bdi>{s.student_code}</bdi>}{s.student_status!=='active'?' · سجل سابق':''}</small></span></label><label className="field"><span>حالة الحضور</span><select aria-label={'حالة حضور '+s.name} value={d.status} disabled={!studentEditable} onChange={e=>change(s.id,'status',e.target.value)}><option value="" disabled={!!s.record}>لم يُسجّل بعد</option>{Object.entries(statusNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><strong className="encounter-points">{d.status?points:'—'} <small>من {s.record?(s.record.score_max||30):circleScoreMaximum(circle.kind)} نقطة لهذا اللقاء</small></strong></header>{['primary','supervisor'].includes(data.user.role)&&<StudentAccountRecovery student={s} mosqueId={mid}/>}{d.status==='excused'&&<label className="field"><span>{d.status==='excused'?'سبب الاعتذار (إلزامي)':'ملاحظات هذا اللقاء'}</span><textarea required={d.status==='excused'} placeholder={d.status==='excused'?'اكتب سبب اعتذار الطالب':''} maxLength={1000} disabled={!studentEditable} value={d.notes} onChange={e=>change(s.id,'notes',e.target.value)}/></label>}{circle.kind==='quran'&&s.quran_level&&<p>المحفوظ قبل التسجيل: {s.quran_level}</p>}{circle.kind==='quran'&&s.tajweed_level&&<p>مستوى التجويد: {s.tajweed_level}</p>}<details><summary>علامات اللقاء وملاحظاته</summary><p>خانات العلامات تبدأ فارغة. الخانة الفارغة تُحتسب صفرًا عند الاعتماد. الحضور محسوب تلقائيًا: حاضر ٣، متأخر ٢، غائب أو بعذر ٠. العلامات تخص هذا اللقاء فقط.</p><div className="rank-mark-grid"><div className="field"><span><i className="mark-dot mk-attendance" aria-hidden="true"/>الحضور / ٣</span><strong>{attendance}</strong></div>{circle.kind!=='religion'&&attending&&studentEditable&&<label className="unprepared-toggle"><input type="checkbox" checked={!!d.unprepared} onChange={e=>{const on=e.target.checked;change(s.id,'unprepared',on);if(on){change(s.id,'quran','0');change(s.id,'tajweed','0')}}}/>غير محضّر للتسميع: التسميع صفر، والحضور والدين والسلوك بينحسبوا</label>}{marksForCircle(circle.kind).filter(([key])=>key!=='attendance').map(([key,label,max])=><label className="field" key={key}><span><i className={'mark-dot mk-'+key} aria-hidden="true"/>{label} / {max}</span><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} aria-invalid={!validMarkInput(d[key],max)} onFocus={e=>e.currentTarget.select()} disabled={!studentEditable||!attending||(!!d.unprepared&&['quran','tajweed'].includes(key))} aria-label={label+' للطالب '+s.name} placeholder={key==='tajweed'?'لم يُقيّم سابقًا':undefined} value={key==='tajweed'&&!studentEditable&&s.record&&s.record.tajweed==null?'':d[key]??0} onChange={e=>{const raw=normalizeMarkInput(e.target.value);if(/^\d*$/.test(raw))change(s.id,key,raw)}}/></label>)}{circle.kind==='quran'&&<label className="field"><span><i className="mark-dot mk-performance" aria-hidden="true"/>الأداء / ٥ <small>(خارج مجموع النقاط)</small></span><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={1} onFocus={e=>e.currentTarget.select()} disabled={!studentEditable||!attending} aria-label={'الأداء للطالب '+s.name} placeholder="—" value={d.performance??''} onChange={e=>{const raw=normalizeMarkInput(e.target.value);if(/^[0-5]?$/.test(raw))change(s.id,'performance',raw)}}/></label>}</div>{session.circle.kind==='quran'&&<details className="encounter-memory"><summary>القرآن المحفوظ / المسمّع في هذا اللقاء</summary><p>يبدأ من الحفظ الحالي. حدّد السور كاملة أو آياتها؛ تُحفظ التغييرات مع اعتماد اللقاء دون نقاط إضافية.</p>{s.record?<p>{s.record.memory_updates?.length?'حالة السور عند اعتماد اللقاء: '+s.record.memory_updates.map((m:Row)=>(SURAHS.find(v=>v.id===m.surah)?.name||m.surah)+' ('+(m.ranges.length?m.ranges.map(([a,b]:number[])=>a===b?a:a+'–'+b).join('، '):'غير محفوظة')+')').join('؛ '):'لا يوجد تحديث حفظ مسجّل مع هذا اللقاء.'}</p>:<EncounterMemoryInput value={d.memory||s.memory||[]} baseline={d.memoryBaseline||s.memory||[]} onChange={value=>change(s.id,'memory',value)} disabled={!studentEditable||!attending} onValidityChange={message=>setMemoryErrors(all=>({...all,[s.id]:message}))}/>}</details>}{d.status!=='excused'&&<label className="field"><span>{d.status==='excused'?'سبب الاعتذار (إلزامي)':'ملاحظات هذا اللقاء'}</span><textarea required={d.status==='excused'} placeholder={d.status==='excused'?'اكتب سبب اعتذار الطالب':''} maxLength={1000} disabled={!studentEditable} value={d.notes} onChange={e=>change(s.id,'notes',e.target.value)}/></label>}</details>{session.can_record&&<footer><p>{s.record?'تم حفظ هذا الطالب لهذا اللقاء.':'ترك حالة الحضور فارغة ثم الحفظ يسجّل هذا الطالب غائبًا. العلامات الفارغة تُحتسب صفرًا.'}</p>{error&&<p role="alert" className="error">{error}</p>}<button type="button" className="btn primary" disabled={!studentEditable} onClick={()=>saveStudent(s.id)}>{busy?'جارٍ الحفظ…':s.record?'تحديث تقييم '+s.name:'حفظ تقييم '+s.name}</button></footer>}</article>})}</div>
 {openStudent&&session.students.some((s:Row)=>s.id===openStudent)&&<section className="panel student-file-history"><h3>ملف الطالب</h3><StudentLearning student={session.students.find((s:Row)=>s.id===openStudent)} mosqueId={mid} readOnly={data.user.role==='teacher'} compact/></section>}
 {!session.students.length&&<div className="panel empty"><Users size={28}/><h2>لا يوجد طلاب في قائمة الحلقة</h2><p>أضف الطلاب من توزيع الحلقة أو اطلب ذلك من المشرف الأساسي.</p></div>}
 {!openStudent&&<details className="panel encounter-details"><summary>تفاصيل اللقاء</summary><p className="muted">موعد الحلقة، الدرس وملفه، التقارير، واللقاءات السابقة.</p>
 {session?.can_enroll&&<details className="panel encounter-enrollment"><summary>موعد الحلقة الأسبوعي</summary><p>حدّد يوم الحلقة وموعدها الأسبوعي بتوقيت بيروت. يفتح التقييم طوال يوم الحلقة فقط، بغضّ النظر عن ساعة اللقاء، ويمكن تعديل تقييم كل طالب طوال يوم الحلقة، ثم يُقفل بانتهاء اليوم.</p><div className="rank-period"><fieldset className="circle-form-days"><legend>أيام الحلقة</legend><div>{WEEKDAYS.map((name,index)=><label key={name}><input type="checkbox" checked={policy.weekdays.includes(index)} onChange={e=>setPolicy(p=>({...p,weekdays:e.target.checked?[...p.weekdays,index]:p.weekdays.filter(day=>day!==index)}))}/>{name}</label>)}</div></fieldset><label className="field"><span>موعد اللقاء</span><select value={policy.mode} onChange={e=>setPolicy(p=>({...p,mode:e.target.value}))}><option value="day">دون ساعة محددة</option><option value="clock">ساعة محدّدة للقاء</option><option value="prayer">بعد أذان صلاة — صيدا</option><option value="text">توقيت مكتوب</option></select></label>{policy.mode==='text'&&<label className="field"><span>التوقيت المكتوب</span><input value={policy.label} maxLength={95} onChange={e=>setPolicy(p=>({...p,label:e.target.value}))}/></label>}{policy.mode==='clock'&&<label className="field"><span>ساعة اللقاء</span><input type="time" value={policy.time} onChange={e=>setPolicy(p=>({...p,time:e.target.value}))}/></label>}{policy.mode==='prayer'&&<><label className="field"><span>الصلاة</span><select value={policy.prayer} onChange={e=>setPolicy(p=>({...p,prayer:e.target.value}))}>{[['Fajr','الفجر'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label className="field"><span>دقائق بعد الأذان</span><input type="number" min={0} max={180} value={policy.delay} onChange={e=>setPolicy(p=>({...p,delay:Number(e.target.value)}))}/></label></>}</div><button className="btn secondary" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await request('circle-schedule',{mosque_id:mid,circle_id:selected,schedule:policy});await reload();onSaved?.();setNotice('حُفظ جدول الحلقة الأسبوعي')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>حفظ موعد الحلقة</button></details>}
 {session&&!openStudent&&<CircleMaterials key={selected+':'+encounterDate} mosque={mid} circle={selected} day={encounterDate} report={session.weekly_report} pdfName={session.lesson_pdf} canUpload={session.circle.kind==='religion'&&(circle.teacher_id===data.user.id||data.user.role==='primary')}/>}
 {!openStudent&&<section className="panel" style={{padding:20,marginBottom:16}}><h2>عنوان الدرس ومحتواه</h2><p>معلومات مستقلة عن العلامات، مرتبطة بهذا اللقاء وتاريخه.</p><label className="field"><span>عنوان الدرس</span><input value={lessonTitle} maxLength={180} disabled={busy||!session||(circle.teacher_id!==data.user.id&&data.user.role!=='primary')} onChange={e=>setLessonTitle(e.target.value)} placeholder="مثال: أحكام الطهارة"/></label><label className="field"><span>محتوى الدرس</span><textarea value={lessonContent} maxLength={3000} rows={3} disabled={busy||!session||(circle.teacher_id!==data.user.id&&data.user.role!=='primary')} onChange={e=>setLessonContent(e.target.value)} placeholder="ملخص الموضوع والنقاط التي تم شرحها"/></label>{(circle.teacher_id===data.user.id||data.user.role==='primary')&&<button className="btn secondary" disabled={busy||!session} onClick={async()=>{setBusy(true);setError('');try{await request('circle-lesson',{mosque_id:mid,circle_id:selected,date:encounterDate,title:lessonTitle,content:lessonContent});setNotice('حُفظ عنوان الدرس ومحتواه دون تغيير التقييمات')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>حفظ معلومات الدرس</button>}</section>}
 <div className="info-strip" id="encounter-save">احفظ كل طالب من الزر الموجود في بطاقته. يمكن تعديل التقييم وحفظه من جديد طوال يوم الحلقة.</div>
 <details className="panel encounter-history"><summary>لقاءات الحلقة السابقة ({session.encounters.length})</summary><div>{session.encounters.map((e:Row)=><button className="btn secondary" key={e.day} disabled={busy} onClick={()=>setDay(e.day)}>{new Date(e.day+'T12:00:00').toLocaleDateString('ar-LB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · {e.students_count} طالب</button>)}</div></details>
 </details>}
 </>}</section>;
}
