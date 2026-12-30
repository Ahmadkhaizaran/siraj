'use client';
import {dateLocale} from '../../lib/i18n';
import {useEffect,useMemo,useState} from 'react';
import {BookOpen,Sun,Moon,ChevronLeft,Users,AlertCircle,CalendarCheck,GraduationCap,LogIn,Flame,Check,HandHeart,CalendarX,CloudUpload,MailPlus,Mic,UsersRound} from 'lucide-react';
import {beirutToday,dailyTarget,FARD,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {fastingPlan} from '../siraj-tools';
import {addDays} from '../../lib/islamic-calendar';
import {SURAHS} from '../../lib/quran';
import {Layer,localDay,hijriFull,ar,gregLabel,hijriShort,wait,Ring,SirajMark,type DayPrayers,type AppUser,type Row} from './shared';
import {RecitationSession} from './session';
import {fx} from './feedback';
import {season} from './settings';
import {EmailSheet} from './email-account';
import {nextRecitationDay,beirutStart,type Slot} from '../../lib/individual-recitation';

export function Today({me,user,prayers,now,onDay,update,open}:{me:MeState;user:AppUser;prayers:DayPrayers|null;now:number;onDay:(fn:(d:DayLog)=>DayLog)=>void;update:(fn:(s:MeState)=>MeState)=>void;open:(what:string,arg?:string)=>void}){
 const today=beirutToday(),day=me.days[today]||{};
 const first=(user?.name||me.name||'').trim().split(' ')[0];
 // Abroad (the phone's location), the date shown is the phone's own day.
 const shown=me.city==='here'&&me.coords?localDay():today;
 return <div className="sj-page sj-today">
  <header className="sj-top">
   <div><h1>{first?<>السلام عليكم يا <bdi>{first}</bdi></>:'السلام عليكم'}</h1><p className="sj-date">{gregLabel(shown)} · {hijriFull(shown)}</p></div>
   <span className="sj-top-mark"><SirajMark size={30}/></span>
  </header>
  {me.seasonal!==false&&<SeasonCard today={today}/>}
  <NextPrayer prayers={prayers} now={now}/>
  <PrayerChecklist day={day} prayers={prayers} now={now} onDay={onDay}/>
  <div className="sj-duo">
   <WirdTile me={me} day={day} onOpen={()=>open('reader')}/>
   <AdhkarTile day={day} prayers={prayers} now={now} onOpen={cat=>open('adhkar',cat)}/>
  </div>
  {(me.qada||0)>0&&me.qadaSeen!==today.slice(0,7)&&<section className="sj-glass sj-card sj-remind"><span className="sj-join-icon"><CalendarX size={20}/></span><span><b>{`عليك ${ar(me.qada!)} ${me.qada===1?'يوم':me.qada===2?'يومين':'أيام'} قضاء صيام`}</b><small>تذكير أول الشهر. فيك تسجّلهن من عباداتي.</small></span><button type="button" className="sj-btn ghost" onClick={()=>update(s=>({...s,qadaSeen:today.slice(0,7)}))}>تمام</button></section>}
  <FastingCard me={me} day={day} today={today} update={update}/>
  {user?.role==='student'&&<StudentWeek now={now}/>}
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

/** A prayer can be marked only once its time has come, then as prayed alone (فردًا) or in congregation (جماعة). */
function PrayerChecklist({day,prayers,now,onDay}:{day:DayLog;prayers:DayPrayers|null;now:number;onDay:(fn:(d:DayLog)=>DayLog)=>void}){
 const marks=day.prayers||{};
 const [pick,setPick]=useState<string|null>(null),[note,setNote]=useState('');
 const done=FARD.filter(([k])=>marks[k]).length,together=FARD.filter(([k])=>marks[k]===2).length;
 const set=(k:string,m:PrayerMark)=>{if(m)fx(m===2?'done':'mark');onDay(d=>{const p={...(d.prayers||{})};p[k]=m;return {...d,prayers:p}});setPick(null)};
 const tap=(k:string,name:string,due:boolean)=>{if(!due&&!marks[k]){setPick(null);setNote(`لم يدخل وقت ${name} بعد.`);window.setTimeout(()=>setNote(''),2600);return}setNote('');setPick(pick===k?null:k)};
 const picked=FARD.find(([k])=>k===pick);
 return <section className="sj-glass sj-card">
  <div className="sj-card-head"><h3>صلواتي اليوم</h3><span className="sj-pills"><span className="sj-pill">{ar(done)} من 5</span>{together>0&&<span className="sj-pill gold">{ar(together)} جماعة</span>}</span></div>
  <div className="sj-prayer-row">{FARD.map(([k,name])=>{const at=prayers?.prayers.find(p=>p.key===k)?.at,due=at?at<=now:true,m=marks[k]||0;
   return <button key={k} type="button" className={'sj-prayer m'+m+(due?'':' later')+(pick===k?' picking':'')} aria-expanded={pick===k} onClick={()=>tap(k,name,due)} aria-label={name+(m===2?': صلّيتها جماعة':m===1?': صلّيتها فردًا':due?': لم تسجّلها':': لم يدخل وقتها')}>
    <span className="sj-prayer-dot">{m?<Check size={18} strokeWidth={2.6}/>:null}</span><b>{name}</b><small>{m===2?'جماعة':m===1?'فردًا':due?'سجّل':'لم يحن'}</small>
   </button>})}</div>
  {picked&&<div className="sj-prayer-pick" role="group" aria-label={'تسجيل '+picked[1]}>
   <button type="button" className={'sj-btn'+(marks[picked[0]]===2?'':' ghost')} onClick={()=>set(picked[0],2)}><Users size={16}/>جماعة</button>
   <button type="button" className={'sj-btn'+(marks[picked[0]]===1?'':' ghost')} onClick={()=>set(picked[0],1)}><Check size={16}/>فردًا</button>
   {!!marks[picked[0]]&&<button type="button" className="sj-btn ghost" onClick={()=>set(picked[0],0)}>إلغاء</button>}
  </div>}
  <p className="sj-hint" role="status">{note||'اضغط على الصلاة بعد دخول وقتها لتسجّلها جماعة أو فردًا.'}</p>
 </section>;
}

function WirdTile({me,day,onOpen}:{me:MeState;day:DayLog;onOpen:()=>void}){
 const target=dailyTarget(me.plan),read=day.ayahs||0;
 const surah=SURAHS[me.pos.surah-1];
 return <button type="button" className="sj-glass sj-tile sj-tile-wird" onClick={onOpen}>
  <Ring value={read} max={target} size={58} stroke={6}><BookOpen size={20}/></Ring>
  <span className="sj-tile-text"><b>وِردي</b><small>{ar(read)} من {ar(target)} آية</small><em>تابع من {surah.name} · {ar(me.pos.ayah)}</em></span>
 </button>;
}
/** The adhkar card follows the time: morning from Fajr to Dhuhr, after-prayer adhkar until Asr, then evening. */
function AdhkarTile({day,prayers,now,onOpen}:{day:DayLog;prayers:DayPrayers|null;now:number;onOpen:(cat:string)=>void}){
 const at=(k:string)=>prayers?.prayers.find(p=>p.key===k)?.at;
 const fajr=at('fajr'),dhuhr=at('dhuhr'),asr=at('asr');
 const part=!fajr||!dhuhr||!asr?'morning':now<fajr?'evening':now<dhuhr?'morning':now<asr?'after':'evening';
 const cat=part==='after'?'prayer-fajr':part;
 const a=day.adhkar||{},both=(a.morning?1:0)+(a.evening?1:0);
 const title=part==='after'?'أذكار بعد الصلاة':part==='evening'?'أذكار المساء':'أذكار الصباح';
 return <button type="button" className="sj-glass sj-tile" onClick={()=>onOpen(cat)}>
  <Ring value={both} max={2} size={58} stroke={6}>{part==='after'?<HandHeart size={20}/>:part==='evening'?<Moon size={20}/>:<Sun size={20}/>}</Ring>
  <span className="sj-tile-text"><b>{title}</b><small>{part==='after'?'بعد الظهر والعصر':a[cat]?'خلّصتها اليوم':'ما خلّصتها بعد'}</small><em>{a.morning?'✓ الصباح':'○ الصباح'} · {a.evening?'✓ المساء':'○ المساء'}</em></span>
 </button>;
}

/* Each piece in its own span, so every language can translate it; the weekday tag is not repeated after the weekday. */
function NextFast({next,today}:{next:{day:string;tags:{label:string}[]};today:string}){
 const day=next.day===addDays(today,1)?'غدًا':new Date(next.day+'T12:00:00Z').toLocaleDateString(dateLocale(),{timeZone:'UTC',weekday:'long'});
 const extra=next.tags.map(t=>t.label).filter(l=>l!=='الإثنين'&&l!=='الخميس');
 return <><span>أقرب يوم يُستحبّ صيامه:</span> <span>{day}</span>{extra.length>0&&<> (<span>{extra.join(' · ')}</span>)</>}</>;
}
/** «صائم اليوم» and «صائم قضاءً», shaped like the prayer buttons. A day fasted as qada takes one day off the balance when there is one. */
function FastingCard({me,day,today,update}:{me:MeState;day:DayLog;today:string;update:(fn:(s:MeState)=>MeState)=>void}){
 const plan=useMemo(()=>fastingPlan(today,30),[today]);
 const now=plan[0]?.day===today?plan[0]:undefined,next=plan.find(d=>d.day>today&&d.tags.length&&!d.forbidden);
 if(now?.forbidden)return <section className="sj-glass sj-card sj-fast"><div className="sj-card-head"><h3>الصيام</h3></div><p>{now.forbidden}</p></section>;
 const suggested=!!now?.tags.length,made=day.qada==='made',fasting=!!day.fast&&!made,owed=me.qada||0;
 const setDay=(fn:(d:DayLog,s:MeState)=>void)=>update(s=>{const d={...(s.days[today]||{})};fn(d,s);return {...s,days:{...s.days,[today]:d}}});
 const fastToday=()=>{if(!fasting)fx('mark');setDay((d,s)=>{if(d.qada==='made'){delete d.qada;s.qada=(s.qada||0)+1}d.fast=!fasting})};
 const fastQada=()=>{if(!made)fx('done');setDay((d,s)=>{if(made){delete d.qada;d.fast=false;s.qada=(s.qada||0)+1}else{if(d.qada==='owed')return;d.qada='made';d.fast=true;s.qada=Math.max(0,(s.qada||0)-1)}})};
 return <section className="sj-glass sj-card sj-fast">
  <div className="sj-card-head"><h3>الصيام</h3>{suggested&&now&&<span className="sj-pill gold">{now.tags.map(t=>t.label).join(' · ')}</span>}</div>
  <p className="sj-fast-line">{suggested?'اليوم من الأيام التي يُستحبّ صيامها.':next?<NextFast next={next} today={today}/>:'لا يوجد يوم مستحبّ قريب.'}</p>
  <div className="sj-prayer-row sj-fast-buttons">
   <button type="button" className={'sj-prayer'+(fasting?' m1':'')} aria-pressed={fasting} onClick={fastToday}><span className="sj-prayer-dot">{fasting?<Check size={18} strokeWidth={2.6}/>:null}</span><b>صائم اليوم</b><small>{fasting?'تقبّل الله':'سجّل'}</small></button>
   <button type="button" className={'sj-prayer'+(made?' m2':'')} aria-pressed={made} onClick={fastQada}><span className="sj-prayer-dot">{made?<Check size={18} strokeWidth={2.6}/>:null}</span><b>صائم قضاءً</b><small>{made?'نقص يوم من القضاء':owed?`عليك ${ar(owed)}`:'سجّل'}</small></button>
  </div>
 </section>;
}

/* ───────── المسجد والحلقة ───────── */
function MosqueCard({user,now}:{user:AppUser;now:number}){
 if(!user)return <SaveCard/>;
 if(user.role==='member')return <MosqueJoin/>;
 if(user.role==='student')return null;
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
 const state=(s:Row,d:string)=>{const e=evals[s.id+':'+d],r=replies[s.id+':'+d];return e?.no_show?['ما حضر','warn']:e?.approved?['معتمد','ok']:e?['مقيّم','ok']:r?.status==='excused'?['معتذر','warn']:d===today&&s.minute>minute?[r?.status==='confirmed'?'أكّد':'لسّا','']:['بدها تقييم','due']};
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
  <div className="sj-duo">
   <a className="sj-glass sj-stat" href="/?go=individual-recitation"><strong>{ar(people)}</strong><span>طلابي</span></a>
   <div className={'sj-glass sj-stat '+(follow.length?'warn':'')}><strong>{ar(follow.length)}</strong><span>بلا تقييم</span></div>
  </div>
  {todays.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>جلسات اليوم</h3><CalendarCheck size={18}/></div>
   <ul className="sj-list">{todays.map(s=>{const [label,tone]=state(s,today);return <li key={s.id}><button type="button" onClick={()=>setOpen({id:s.id,day:today})}><span className="sj-avatar">{name(s.student_id)[0]}</span><span><b>{name(s.student_id)}</b><small><bdi>{clock(s.minute)}</bdi></small></span><em className={'sj-tag '+tone}>{label}</em><ChevronLeft size={16}/></button></li>})}</ul>
  </section>}
  {follow.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>جلسات بلا تقييم</h3><AlertCircle size={18}/></div>
   <ul className="sj-list">{follow.slice(0,5).map(({slot,day})=><li key={slot.id+day}><button type="button" onClick={()=>setOpen({id:slot.id,day})}><span className="sj-avatar">{name(slot.student_id)[0]}</span><span><b>{name(slot.student_id)}</b><small>{new Date(day+'T12:00:00Z').toLocaleDateString(dateLocale(),{timeZone:'UTC',weekday:'long'})} · <bdi>{clock(slot.minute)}</bdi></small></span><em className="sj-tag due">قيّم</em><ChevronLeft size={16}/></button></li>)}</ul>
  </section>}
  <a className="sj-glass sj-card sj-join" href="/?home=1"><span className="sj-join-icon"><Flame size={20}/></span><span><b>لوحة المسجد</b><small>الحلقات، الطلاب، والمواعيد.</small></span><ChevronLeft size={18}/></a>
  {session&&open&&user.mosque_id&&<RecitationSession mosque={user.mosque_id} role={user.role} slot={session} day={open.day} student={studentOf(session.student_id)||{name:'طالب'}} data={data} onClose={()=>setOpen(null)} onSaved={msg=>{setToast(msg);setTick(n=>n+1)}}/>}
  {toast&&<Layer><div className="sj-toast" role="status">{toast}</div></Layer>}
 </>;
}

/** For guests: what they log stays on this phone only, so offer an account to keep it. */
function MosqueJoin(){
 const [sheet,setSheet]=useState(false);
 return <><button type="button" className="sj-glass sj-card sj-join" onClick={()=>setSheet(true)}>
  <span className="sj-join-icon"><GraduationCap size={22}/></span>
  <span><b>هل أنت طالب أو معلّم في مسجد؟</b><small>ادخل بحساب مسجدك لتتابع حلقتك وتسميعك من التطبيق نفسه.</small></span>
  <LogIn size={18}/>
 </button>{sheet&&<EmailSheet start="login" onClose={()=>setSheet(false)}/>}</>;
}
function SaveCard(){
 const [sheet,setSheet]=useState<'signup'|'login'|null>(null);
 return <section className="sj-glass sj-card sj-save">
  <div className="sj-save-head"><span className="sj-join-icon"><CloudUpload size={22}/></span><span><b>احفظ نشاطك</b><small>يُحفظ سجل صلاتك ووردك ونقاطك على هذا الجهاز فقط. أنشئ حسابًا لتجد نشاطك على أجهزتك الأخرى.</small></span></div>
  <div className="sj-welcome-row">
   <button type="button" className="sj-btn" onClick={()=>setSheet('signup')}><MailPlus size={16}/>أنشئ حسابًا</button>
   <button type="button" className="sj-btn ghost" onClick={()=>setSheet('login')}><LogIn size={16}/>لدي حساب</button>
  </div>
  {sheet&&<EmailSheet start={sheet} onClose={()=>setSheet(null)}/>}
 </section>;
}

/* ───────── طالب العلم: تسميعه الفردي وحلقاته هالأسبوع ───────── */
type Lesson={title:string;content:string};
type CircleAppt={id:string;name:string;teacher_name:string|null;day:string|null;minute:number|null;lesson:Lesson|null};
type StudentSlot=Slot&{teacher_name?:string};
const clock24=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
const weekday=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString(dateLocale(),{timeZone:'UTC',weekday:'long'});
/** Time left as days and hours, like «4 أيام و5 ساعات». */
function leftLabel(ms:number){
 const minutes=Math.max(0,Math.round(ms/60000));
 if(minutes<60)return minutes<=1?'دقيقة':`${ar(minutes)} دقيقة`;
 const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
 const d=days===1?'يوم':days===2?'يومين':days>=3&&days<=10?`${ar(days)} أيام`:`${ar(days)} يوم`;
 const h=hours===1?'ساعة':hours===2?'ساعتين':hours>=3&&hours<=10?`${ar(hours)} ساعات`:`${ar(hours)} ساعة`;
 return days&&hours?`${d} و${h}`:days?d:h;
}
function StudentWeek({now}:{now:number}){
 const [circles,setCircles]=useState<CircleAppt[]|null>(null),[slots,setSlots]=useState<StudentSlot[]|null>(null),[replies,setReplies]=useState<Record<string,Reply>>({}),[mosque,setMosque]=useState('');
 useEffect(()=>{let live=true;
  fetch('/api/student-circle-appointments',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{if(live)setCircles(Array.isArray(d?.appointments)?d.appointments:[])}).catch(()=>{if(live)setCircles([])});
  fetch('/api/auth/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{const m=d?.user?.mosque_id;if(!m){if(live)setSlots([]);return null}if(live)setMosque(m);
   return fetch('/api/individual-recitation?mosque='+encodeURIComponent(m),{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((x:any)=>{if(live){setSlots(Array.isArray(x?.slots)?x.slots:[]);setReplies(x?.responses&&typeof x.responses==='object'?x.responses:{})}})}).catch(()=>{if(live)setSlots([])});
  return()=>{live=false}},[]);
 if(circles===null||slots===null)return null;
 const week=addDays(beirutToday(),7);
 const recite=slots.map(s=>{const day=nextRecitationDay(s,now);return {slot:s,day,at:beirutStart(day,s.minute)}}).sort((a,b)=>a.at-b.at)[0];
 const halaqat=circles.filter(c=>c.day&&c.day<=week).sort((a,b)=>a.day!.localeCompare(b.day!)||(a.minute??1440)-(b.minute??1440));
 if(!recite&&!halaqat.length)return null;
 return <div className={recite&&halaqat.length?'sj-duo sj-study':'sj-study'}>
  {recite&&<section className="sj-glass sj-card sj-study-card">
   <div className="sj-card-head"><h3>تسميعك الفردي</h3><Mic size={18}/></div>
   <p className="sj-study-when"><b>{weekday(recite.day)}</b> <bdi>{clock24(recite.slot.minute)}</bdi></p>
   {recite.slot.teacher_name&&<p className="sj-study-who">مع {recite.slot.teacher_name}</p>}
   <span className="sj-pill gold">بعد {leftLabel(recite.at-now)}</span>
   <RecitationReply mosque={mosque} slot={recite.slot} day={recite.day} at={recite.at} now={now} reply={replies[recite.slot.id+':'+recite.day]} onSaved={r=>setReplies(x=>({...x,[recite.slot.id+':'+recite.day]:r}))}/>
  </section>}
  {halaqat.length>0&&<section className="sj-glass sj-card sj-study-card">
   <div className="sj-card-head"><h3>حلقاتك هذا الأسبوع</h3><UsersRound size={18}/></div>
   <ul className="sj-study-list">{halaqat.slice(0,4).map(c=>{const at=c.minute!==null?beirutStart(c.day!,c.minute):null;return <li key={c.id}>
    <b>{c.name}</b>
    <small>{weekday(c.day!)}{c.minute!==null&&<> <bdi>{clock24(c.minute)}</bdi></>}{c.teacher_name&&<> · {c.teacher_name}</>}</small>
    {at!==null&&<em>بعد {leftLabel(at-now)}</em>}
   </li>})}</ul>
  </section>}
 </div>;
}

type Reply={status:'confirmed'|'excused';changes_used?:number;reason?:string};
const CHANGES=3;
/**
 * The student answers their next recitation: «أؤكّد حضوري» or «أعتذر» with a reason. The server keeps the rules
 * (answers open three days before, three changes at most, no excuse in the last half hour); this card shows them.
 */
function RecitationReply({mosque,slot,day,at,now,reply,onSaved}:{mosque:string;slot:StudentSlot;day:string;at:number;now:number;reply?:Reply;onSaved:(r:Reply)=>void}){
 const [excusing,setExcusing]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!mosque||now>=at)return null;
 if(day>addDays(beirutToday(),3))return <p className="sj-hint">يمكنك تأكيد حضورك أو الاعتذار قبل الموعد بثلاثة أيام.</p>;
 const used=reply?.changes_used??0,left=CHANGES-used,locked=!!reply&&left<=0,lateExcuse=now>=at-30*60000;
 const send=async(status:'confirmed'|'excused')=>{if(busy)return;setBusy(true);setError('');
  try{const r=await fetch('/api/individual-recitation?mosque='+encodeURIComponent(mosque),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'respond',id:slot.id,day,status,...(status==='excused'?{reason:reason.trim()}:{})})});
   const d:any=await r.json().catch(()=>({}));if(!r.ok)throw Error(String(d?.error||'تعذّر حفظ ردّك. حاول مرة أخرى.'));
   onSaved({status,changes_used:typeof d?.reply?.changes_used==='number'?d.reply.changes_used:used+(reply?1:0),reason:status==='excused'?reason.trim():''});setExcusing(false);setReason('')}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 return <div className="sj-reply">
  {reply&&<p className={'sj-reply-state '+reply.status}>{reply.status==='confirmed'?'أكّدت حضورك.':'اعتذرت عن هذا الموعد.'}</p>}
  {excusing?<>
   <label className="glass-input"><textarea value={reason} onChange={e=>setReason(e.target.value)} placeholder="اكتب سبب الاعتذار" aria-label="سبب الاعتذار" rows={2} maxLength={500}/></label>
   <div className="sj-account-actions"><button type="button" className="sj-btn danger" disabled={busy||!reason.trim()} onClick={()=>send('excused')}>أرسل الاعتذار</button><button type="button" className="sj-btn ghost" onClick={()=>{setExcusing(false);setReason('')}}>تراجع</button></div>
  </>:!locked&&<div className="sj-account-actions">
   {reply?.status!=='confirmed'&&<button type="button" className="sj-btn" disabled={busy} onClick={()=>send('confirmed')}>أؤكّد حضوري</button>}
   {reply?.status!=='excused'&&!lateExcuse&&<button type="button" className="sj-btn ghost" disabled={busy} onClick={()=>setExcusing(true)}>أعتذر</button>}
  </div>}
  {reply&&<p className="sj-hint">{locked?'استخدمت فرص تعديل الرد الثلاث. للتغيير، تواصل مع معلّمك.':`يمكنك تغيير ردّك ${left===1?'مرة واحدة':left===2?'مرتين':'ثلاث مرات'} بعد.`}</p>}
  {lateExcuse&&reply?.status!=='excused'&&<p className="sj-hint">انتهت مهلة الاعتذار قبل الموعد بنصف ساعة. للاعتذار الآن، تواصل مع معلّمك.</p>}
  {error&&<p className="sj-email-error" role="alert">{error}</p>}
 </div>;
}

/** A light greeting in Ramadan, the two Eids and the first ten of Dhul Hijja (turned off in settings). */
function SeasonCard({today}:{today:string}){
 const s=season(today);if(!s)return null;
 return <section className={'sj-season '+s.key} aria-label={s.title}>
  <svg className="sj-season-art" viewBox="0 0 120 60" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.2">
   <path d="M18 0v14M58 0v8M98 0v18"/><path d="M12 14h12l-2 4v10a4 4 0 0 1-8 0V18z"/><path d="M52 8h12l-2 4v12a4 4 0 0 1-8 0V12z"/><path d="M92 18h12l-2 4v8a4 4 0 0 1-8 0v-8z"/></g>
   <g fill="currentColor"><circle cx="18" cy="24" r="2"/><circle cx="58" cy="20" r="2"/><circle cx="98" cy="28" r="2"/></g>
   <path d="M80 44a10 10 0 1 0 9-14 8 8 0 1 1-9 14z" fill="currentColor" opacity=".8"/></svg>
  <b>{s.title}</b><small>{s.line}</small>
 </section>;
}
