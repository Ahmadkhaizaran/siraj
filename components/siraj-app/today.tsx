'use client';
import {useEffect,useMemo,useState} from 'react';
import {BookOpen,Sun,Moon,ChevronLeft,Users,AlertCircle,CalendarCheck,GraduationCap,LogIn,Flame,Check} from 'lucide-react';
import {beirutToday,dailyTarget,FARD,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {fastingPlan} from '../siraj-tools';
import {addDays} from '../../lib/islamic-calendar';
import {SURAHS} from '../../lib/quran';
import {ar,gregLabel,hijriShort,wait,Ring,SirajMark,type DayPrayers,type AppUser,type Row} from './shared';
import StudentTimetable from '../student-timetable';
import {RecitationSession} from './session';
import {fx} from './feedback';

export function Today({me,user,prayers,now,onDay,open}:{me:MeState;user:AppUser;prayers:DayPrayers|null;now:number;onDay:(fn:(d:DayLog)=>DayLog)=>void;open:(what:string,arg?:string)=>void}){
 const today=beirutToday(),day=me.days[today]||{};
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',hourCycle:'h23'}).format(new Date(now)));
 const greeting=hour<12?'صباح الخير':'مساء الخير';
 const first=(user?.name||me.name||'').trim().split(' ')[0];
 return <div className="sj-page sj-today">
  <header className="sj-top">
   <div><p className="sj-eyebrow">{greeting}{first?'، '+first:''}</p><h1>السلام عليكم</h1><p className="sj-date">{gregLabel(today)} · {hijriShort(today)}</p></div>
   <span className="sj-top-mark"><SirajMark size={30}/></span>
  </header>
  <NextPrayer prayers={prayers} now={now}/>
  <PrayerChecklist day={day} prayers={prayers} now={now} onDay={onDay}/>
  <div className="sj-duo">
   <WirdTile me={me} day={day} onOpen={()=>open('reader')}/>
   <AdhkarTile day={day} hour={hour} onOpen={cat=>open('adhkar',cat)}/>
  </div>
  <FastingCard day={day} today={today} onDay={onDay}/>
  <MosqueCard user={user} now={now}/>
 </div>;
}

function NextPrayer({prayers,now}:{prayers:DayPrayers|null;now:number}){
 if(!prayers)return <section className="sj-hero sj-skeleton" aria-busy="true"/>;
 const fard=prayers.prayers.filter(p=>p.key!=='sunrise');
 const next=fard.find(p=>p.at>now)||{...prayers.tomorrowFajr,name:'الفجر'};
 const tomorrow=!fard.find(p=>p.at>now);
 const left=Math.max(0,Math.round((next.at-now)/60000));
 return <section className="sj-hero" aria-label="الصلاة القادمة">
  <span className="sj-hero-rays" aria-hidden="true"/>
  <div className="sj-hero-head"><span>الصلاة القادمة{tomorrow?' · بكرا':''}</span><small>{prayers.source}</small></div>
  <div className="sj-hero-main"><h2>{next.name}</h2><strong><bdi>{next.time}</bdi></strong></div>
  <p className="sj-hero-wait">{wait(left)}</p>
  <ol className="sj-hero-strip">{prayers.prayers.map(p=>{const isNext=!tomorrow&&p.key===next.key,past=p.at<=now;return <li key={p.key} className={(isNext?'is-next ':'')+(past?'is-past':'')}><span>{p.name}</span><bdi>{p.time.replace(/ [صم]$/,'')}</bdi></li>})}</ol>
 </section>;
}

function PrayerChecklist({day,prayers,now,onDay}:{day:DayLog;prayers:DayPrayers|null;now:number;onDay:(fn:(d:DayLog)=>DayLog)=>void}){
 const marks=day.prayers||{};
 const done=FARD.filter(([k])=>marks[k]).length,together=FARD.filter(([k])=>marks[k]===2).length;
 const cycle=(k:string)=>{const next=(((day.prayers||{})[k]||0)+1)%3;if(next)fx(next===2?'done':'mark');onDay(d=>{const p={...(d.prayers||{})};p[k]=(((p[k]||0)+1)%3) as PrayerMark;return {...d,prayers:p}})};
 return <section className="sj-glass sj-card">
  <div className="sj-card-head"><h3>صلواتي اليوم</h3><span className="sj-pills"><span className="sj-pill">{ar(done)} من 5</span>{together>0&&<span className="sj-pill gold">{ar(together)} بجماعة</span>}</span></div>
  <div className="sj-prayer-row">{FARD.map(([k,name])=>{const at=prayers?.prayers.find(p=>p.key===k)?.at,due=at?at<=now:true,m=marks[k]||0;
   return <button key={k} type="button" className={'sj-prayer m'+m+(due?'':' later')} onClick={()=>cycle(k)} aria-label={name+(m===2?': صليتها بجماعة':m===1?': صليتها':': ما سجّلتها')}>
    <span className="sj-prayer-dot">{m?<Check size={18} strokeWidth={2.6}/>:null}</span><b>{name}</b><small>{m===2?'بجماعة':m===1?'صلّيت':due?'سجّل':'لسّا'}</small>
   </button>})}</div>
  <p className="sj-hint">كبسة وحدة: صلّيت · كبستين: بجماعة</p>
 </section>;
}

function WirdTile({me,day,onOpen}:{me:MeState;day:DayLog;onOpen:()=>void}){
 const target=dailyTarget(me.plan),read=day.ayahs||0;
 const surah=SURAHS[me.pos.surah-1];
 return <button type="button" className="sj-glass sj-tile" onClick={onOpen}>
  <Ring value={read} max={target} size={58} stroke={6}><BookOpen size={20}/></Ring>
  <span className="sj-tile-text"><b>وِردي</b><small>{ar(read)} من {ar(target)} آية</small><em>تابع من {surah.name} · {ar(me.pos.ayah)}</em></span>
 </button>;
}
function AdhkarTile({day,hour,onOpen}:{day:DayLog;hour:number;onOpen:(cat:string)=>void}){
 const evening=hour>=15||hour<3,cat=evening?'evening':'morning';
 const a=day.adhkar||{},both=(a.morning?1:0)+(a.evening?1:0);
 return <button type="button" className="sj-glass sj-tile" onClick={()=>onOpen(cat)}>
  <Ring value={both} max={2} size={58} stroke={6}>{evening?<Moon size={20}/>:<Sun size={20}/>}</Ring>
  <span className="sj-tile-text"><b>{evening?'أذكار المساء':'أذكار الصباح'}</b><small>{a[cat]?'خلّصتها اليوم':'ما خلّصتها بعد'}</small><em>{a.morning?'✓ الصباح':'○ الصباح'} · {a.evening?'✓ المساء':'○ المساء'}</em></span>
 </button>;
}

function FastingCard({day,today,onDay}:{day:DayLog;today:string;onDay:(fn:(d:DayLog)=>DayLog)=>void}){
 const plan=useMemo(()=>fastingPlan(today,30),[today]);
 const now=plan[0]?.day===today?plan[0]:undefined,next=plan.find(d=>d.day>today&&d.tags.length&&!d.forbidden);
 if(now?.forbidden)return <section className="sj-glass sj-card sj-fast"><div className="sj-card-head"><h3>الصيام</h3></div><p>{now.forbidden}</p></section>;
 const suggested=!!now?.tags.length;
 return <section className="sj-glass sj-card sj-fast">
  <div className="sj-card-head"><h3>الصيام</h3>{suggested&&now&&<span className="sj-pill gold">{now.tags.map(t=>t.label).join(' · ')}</span>}</div>
  <div className="sj-fast-row">
   <p>{suggested?'اليوم من الأيام اللي يُستحبّ صيامها.':next?`أقرب يوم يُستحبّ صيامه: ${next.day===addDays(today,1)?'بكرا':new Date(next.day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long'})} (${next.tags.map(t=>t.label).join(' · ')})`:'ما في يوم مستحبّ قريب.'}</p>
   <button type="button" className={'sj-switch '+(day.fast?'on':'')} role="switch" aria-checked={!!day.fast} onClick={()=>{if(!day.fast)fx('mark');onDay(d=>({...d,fast:!d.fast}))}}><span/>{day.fast?'صايم اليوم':'صايم؟'}</button>
  </div>
 </section>;
}

/* ───────── المسجد والحلقة ───────── */
function MosqueCard({user,now}:{user:AppUser;now:number}){
 if(!user)return <a className="sj-glass sj-card sj-join" href="/?login=1">
  <span className="sj-join-icon"><GraduationCap size={22}/></span>
  <span><b>إنت طالب أو معلّم بمسجد؟</b><small>ادخل بحساب مسجدك لتتابع حلقتك وتسميعك من نفس التطبيق.</small></span>
  <LogIn size={18}/>
 </a>;
 if(user.role==='student')return <><a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><GraduationCap size={22}/></span><span><b>حلقتي</b><small>مواعيدك، تسميعك، وإنجازك بالحلقة.</small></span><ChevronLeft size={18}/></a>{user.mosque_id&&<div className="sj-legacy-block"><StudentTimetable mosqueId={user.mosque_id}/></div>}</>;
 if(['primary','supervisor','teacher'].includes(user.role))return <TeacherToday user={user} now={now}/>;
 return <a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><Users size={22}/></span><span><b>إدارة المنصّة</b><small>افتح لوحة سراج.</small></span><ChevronLeft size={18}/></a>;
}

const wd=(day:string)=>new Date(day+'T12:00:00Z').getUTCDay();
const clock=(minute:number)=>`${Math.floor(minute/60)%12||12}:${String(minute%60).padStart(2,'0')} ${minute<720?'ص':'م'}`;
function beirutMinute(at:number){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(at));return Number(p.find(x=>x.type==='hour')?.value)*60+Number(p.find(x=>x.type==='minute')?.value)}
/** The teacher's recitation day, read from the schedule that already exists. Sessions open in the glass sheet. */
function TeacherToday({user,now}:{user:NonNullable<AppUser>;now:number}){
 const [data,setData]=useState<Row|null|false>(null),[tick,setTick]=useState(0),[open,setOpen]=useState<{id:string;day:string}|null>(null),[toast,setToast]=useState('');
 useEffect(()=>{if(!user.mosque_id){setData(false);return}let live=true;
  fetch('/api/individual-recitation?mosque='+encodeURIComponent(user.mosque_id),{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{if(live)setData(d&&Array.isArray(d.slots)?d:false)}).catch(()=>{if(live)setData(prev=>prev||false)});
  return()=>{live=false}},[user.mosque_id,tick]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2600);return()=>clearTimeout(t)},[toast]);
 const today=beirutToday(),minute=beirutMinute(now);
 if(data===null)return <section className="sj-hero sj-teacher sj-skeleton" aria-busy="true"/>;
 if(!data)return <a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><Users size={22}/></span><span><b>حلقاتي</b><small>افتح لوحة المسجد: الحلقات والطلاب.</small></span><ChevronLeft size={18}/></a>;
 const slots:Row[]=data.slots||[],students:Row[]=data.students||[],evals:Row=data.evaluations||{},replies:Row=data.responses||{};
 const studentOf=(id:string)=>students.find(s=>s.id===id);
 const active=(id:string)=>studentOf(id)?.status!=='inactive';
 const name=(id:string)=>studentOf(id)?.name?.trim()||'طالب';
 const todays=slots.filter(s=>s.weekday===wd(today)&&(!s.starts_on||s.starts_on<=today)&&active(s.student_id)).sort((a,b)=>a.minute-b.minute);
 const next=todays.find(s=>s.minute+(s.duration??30)>minute&&replies[s.id+':'+today]?.status!=='excused'&&!evals[s.id+':'+today]);
 const follow:{slot:Row;day:string}[]=[];
 for(const s of slots){if(!active(s.student_id)||!s.can_evaluate)continue;for(let i=7;i>=1;i--){const d=addDays(today,-i);if(wd(d)!==s.weekday||(s.starts_on&&s.starts_on>d))continue;const k=s.id+':'+d;if(!evals[k]&&replies[k]?.status!=='excused')follow.push({slot:s,day:d})}}
 const people=new Set(slots.map(s=>s.student_id).filter(active)).size;
 const dueNow=todays.find(s=>s.can_evaluate&&s.minute<=minute&&!evals[s.id+':'+today]&&replies[s.id+':'+today]?.status!=='excused');
 const heroSlot=dueNow||next;
 const state=(s:Row,d:string)=>{const e=evals[s.id+':'+d],r=replies[s.id+':'+d];return e?.no_show?['ما حضر','warn']:e?.approved?['معتمد','ok']:e?['مقيّم','ok']:r?.status==='excused'?['اعتذر','warn']:d===today&&s.minute>minute?(r?.status==='confirmed'?['✓ أكّد الحضور','ok']:['ما ردّ بعد','']):['بدها تقييم','due']};
 const session=open&&slots.find(s=>s.id===open.id);
 return <>
  <section className="sj-hero sj-teacher" aria-label="موعدك القادم">
   <span className="sj-hero-rays" aria-hidden="true"/>
   <div className="sj-hero-head"><span>{dueNow?'جلسة هلّق':next?'موعد التسميع القادم · اليوم':'التسميع الفردي'}</span><small>{ar(todays.length)} مواعيد اليوم</small></div>
   {heroSlot?<><div className="sj-hero-main"><h2>{name(heroSlot.student_id)}</h2><strong><bdi>{clock(heroSlot.minute)}</bdi></strong></div><p className="sj-hero-wait">{heroSlot.minute<=minute?'هلّق':wait(heroSlot.minute-minute)}</p></>
    :<div className="sj-hero-main"><h2>ما في مواعيد باقية اليوم</h2></div>}
   {heroSlot?<button type="button" className="sj-hero-btn" onClick={()=>setOpen({id:heroSlot.id,day:today})}><CalendarCheck size={18}/>{dueNow?'سجّل الجلسة':'افتح الجلسة'}</button>
    :<a className="sj-hero-btn" href="/?go=individual-recitation"><CalendarCheck size={18}/>كل المواعيد</a>}
  </section>
  {todays.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>جلسات اليوم</h3><CalendarCheck size={18}/></div>
   {(()=>{const st=(s:Row)=>replies[s.id+':'+today]?.status;const ok=todays.filter(s=>st(s)==='confirmed').length,no=todays.filter(s=>st(s)==='excused').length;return <div className="sj-replies" aria-label="ردود الطلاب على مواعيد اليوم"><span className="ok"><b>{ar(ok)}</b>أكّدوا</span><span className="warn"><b>{ar(no)}</b>اعتذروا</span><span><b>{ar(todays.length-ok-no)}</b>ما ردّوا</span></div>})()}
   <ul className="sj-list">{todays.map(s=>{const [label,tone]=state(s,today);const why=replies[s.id+':'+today]?.status==='excused'?replies[s.id+':'+today]?.reason:'';return <li key={s.id}><button type="button" onClick={()=>setOpen({id:s.id,day:today})}><span className="sj-avatar">{name(s.student_id)[0]}</span><span><b>{name(s.student_id)}</b><small><bdi>{clock(s.minute)}</bdi>{why?' · '+why:''}</small></span><em className={'sj-tag '+tone}>{label}</em><ChevronLeft size={16}/></button></li>})}</ul>
  </section>}
  {follow.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>جلسات بلا تقييم</h3><AlertCircle size={18}/></div>
   <ul className="sj-list">{follow.slice(0,5).map(({slot,day})=><li key={slot.id+day}><button type="button" onClick={()=>setOpen({id:slot.id,day})}><span className="sj-avatar">{name(slot.student_id)[0]}</span><span><b>{name(slot.student_id)}</b><small>{new Date(day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long'})} · <bdi>{clock(slot.minute)}</bdi></small></span><em className="sj-tag due">قيّم</em><ChevronLeft size={16}/></button></li>)}</ul>
  </section>}
  <div className="sj-duo">
   <a className="sj-glass sj-stat" href="/?go=individual-recitation"><strong>{ar(people)}</strong><span>طلابي</span></a>
   <div className={'sj-glass sj-stat '+(follow.length?'warn':'')}><strong>{ar(follow.length)}</strong><span>بلا تقييم</span></div>
  </div>
  <a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><Flame size={20}/></span><span><b>لوحة المسجد</b><small>الحلقات، الطلاب، والمواعيد.</small></span><ChevronLeft size={18}/></a>
  {session&&open&&user.mosque_id&&<RecitationSession mosque={user.mosque_id} role={user.role} slot={session} day={open.day} student={studentOf(session.student_id)||{name:'طالب'}} data={data} onClose={()=>setOpen(null)} onSaved={msg=>{setToast(msg);setTick(n=>n+1)}}/>}
  {toast&&<div className="sj-toast" role="status">{toast}</div>}
 </>;
}
