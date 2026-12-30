'use client';
import {useMemo,useState} from 'react';
import {Check,RotateCcw,Star,ChevronLeft,BookOpen,Plus,Minus,CalendarX,Landmark,HandHeart,Sparkles,Compass,Map as MapIcon,CalendarDays,Trophy} from 'lucide-react';
import {addDays,hijriParts} from '../../lib/islamic-calendar';
import {beirutToday,dailyTarget,FARD,SUNNAH,TOTAL_AYAHS,POINTS,dayPoints,fromIndex,ayahIndex,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {SURAHS} from '../../lib/quran';
import {fx} from './feedback';
import {fastingPlan,UmrahGuide,HijriCalendar} from '../siraj-tools';
import {ar,hijriShort,gregLabel,Ring,Sheet} from './shared';

const SHORT=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
const weekday=(day:string)=>SHORT[new Date(day+'T12:00:00Z').getUTCDay()];
const dayNum=(day:string)=>new Date(day+'T12:00:00Z').getUTCDate();

export type WorshipOpen=(what:'adhkar'|'tasbeeh'|'qibla',arg?:string)=>void;
type Tool='prayer'|'fasting'|'wird'|'calendar'|'umrah';
/**
 * «عباداتي» is a page of tools: each entry opens its own screen. Prayers (obligatory, nawafil and the last
 * seven days), fasting (recommended days, today, qada), the daily wird, adhkar, the tasbeeh, the qibla, the hajj
 * and umrah guide and the calendar. Mosque accounts also see the race and their mosque's calendar.
 */
export function WorshipTab({me,user,signedIn,update,updateDay,openReader,openTool,openStudent}:{me:MeState;user?:{role:string}|null;signedIn:boolean;update:(fn:(s:MeState)=>MeState)=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void;openReader:(surah:number,ayah:number)=>void;openTool:WorshipOpen;openStudent?:(p:'race'|'calendar')=>void}){
 const [tool,setTool]=useState<Tool|null>(null);
 const today=beirutToday(),day=me.days[today]||{};
 const fard=FARD.filter(([k])=>day.prayers?.[k]).length,mosque=!!user&&user.role!=='member';
 const tiles:[string,string,string,any,()=>void][]=[
  ['prayer','الصلوات',`${ar(fard)} من 5 اليوم`,Landmark,()=>setTool('prayer')],
  ['fasting','الصيام',(me.qada||0)>0?`عليك ${ar(me.qada!)} قضاء`:day.fast?'صائم اليوم':'الأيام المستحبّة والقضاء',CalendarX,()=>setTool('fasting')],
  ['wird','الورد اليومي',day.wird?'أتممته اليوم':`${ar(day.ayahs||0)} من ${ar(dailyTarget(me.plan))} آية`,BookOpen,()=>setTool('wird')],
  ['adhkar','الأذكار',(day.adhkar?.morning?'✓ ':'')+'الصباح · '+(day.adhkar?.evening?'✓ ':'')+'المساء',HandHeart,()=>openTool('adhkar')],
  ['tasbeeh','المسبحة',day.tasbeeh?`${ar(day.tasbeeh)} تسبيحة اليوم`:'عدّاد التسبيح',Sparkles,()=>openTool('tasbeeh')],
  ['qibla','القبلة','بوصلة إلى الكعبة',Compass,()=>openTool('qibla')],
  ['umrah','دليل الحج والعمرة','المناسك خطوة بخطوة',MapIcon,()=>setTool('umrah')],
  ['calendar','التقويم والنشاطات',mosque?'نشاطات مسجدك والتقويم الهجري':'التقويم الهجري',CalendarDays,()=>mosque&&openStudent&&user?.role==='student'?openStudent('calendar'):setTool('calendar')],
  ...(user?.role==='student'&&openStudent?[['race','سباق الاجتهاد','ترتيبك بين طلاب مسجدك',Trophy,()=>openStudent('race')] as [string,string,string,any,()=>void]]:[]),
 ];
 const titles:Record<Tool,string>={prayer:'الصلوات',fasting:'الصيام',wird:'الورد اليومي',calendar:'التقويم',umrah:'دليل الحج والعمرة'};
 return <div className="sj-page">
  <header className="sj-top"><div><h1 className="sj-title-fancy">عباداتي</h1><p className="sj-date">{signedIn?'سجلّك محفوظ في حسابك.':'سجلّك محفوظ على هذا الجهاز فقط.'}</p></div></header>
  <PointsCard me={me} signedIn={signedIn}/>
  <div className="sj-tool-grid">{tiles.map(([k,t,sub,Icon,run])=><button key={k} type="button" className={'sj-glass sj-tool t-'+k} onClick={run}><span className="sj-tool-icon"><Icon size={22}/></span><b>{t}</b><small>{sub}</small></button>)}</div>
  {tool&&<Sheet title={titles[tool]} onClose={()=>setTool(null)}><div className="sj-tool-body">
   {tool==='prayer'&&<><PrayerWeek me={me} updateDay={updateDay}/><Nawafil me={me} updateDay={updateDay}/></>}
   {tool==='fasting'&&<Fasting me={me} update={update} updateDay={updateDay}/>}
   {tool==='wird'&&<WirdNow me={me} update={update} openReader={(su,ay)=>{setTool(null);openReader(su,ay)}}/>}
   {tool==='umrah'&&<UmrahGuide/>}
   {tool==='calendar'&&<HijriCalendar/>}
  </div></Sheet>}
 </div>;
}

/** Today's wird: from the khatma plan when one is running, otherwise from the reading place. «أتممت وردي اليوم» counts once a day. */
function WirdNow({me,update,openReader}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;openReader:(surah:number,ayah:number)=>void}){
 const today=beirutToday(),day=me.days[today]||{},per=dailyTarget(me.plan);
 let a=ayahIndex(me.pos.surah,me.pos.ayah),b=Math.min(TOTAL_AYAHS,a+per),current=-1;
 if(me.khatmaOn){const total=Math.ceil(TOTAL_AYAHS/per),done=new Set(me.wirdDone||[]);current=0;while(current<total&&done.has(current))current++;if(current<total){[a,b]=portion(me.plan,current)}}
 const read=day.ayahs||0,p=fromIndex(Math.max(a,Math.min(ayahIndex(me.pos.surah,me.pos.ayah),b-1)));
 const finish=()=>{if(day.wird)return;fx('done');update(s=>{const d={...(s.days[today]||{})};d.wird=true;
  if(s.khatmaOn&&current>=0){const list=new Set(s.wirdDone||[]);list.add(current);s.wirdDone=[...list].sort((x,y)=>x-y)}
  const pos=ayahIndex(s.pos.surah,s.pos.ayah);if(pos<b){s.khatmaAyahs=Math.min(TOTAL_AYAHS,(s.khatmaAyahs||0)+(b-Math.max(pos,a)));s.pos=b>=TOTAL_AYAHS?{surah:1,ayah:1}:fromIndex(b)}
  return {...s,days:{...s.days,[today]:d}}})};
 return <section className="sj-glass sj-card sj-wird-now">
  <div className="sj-card-head"><h3>{me.khatmaOn&&current>=0?`الورد ${ar(current+1)} من الختمة`:'ورد اليوم'}</h3><span className="sj-pill gold">{`${ar(b-a)} آية`}</span></div>
  <p>{`من ${where(a)} إلى ${where(b-1)}`}</p>
  {read>0&&<span className="sj-progress" aria-hidden="true"><i style={{width:Math.min(100,read/(b-a)*100)+'%'}}/></span>}
  <p className="sj-hint">{day.wird?'أتممت وردك اليوم، تقبّل الله.':read?`قرأت اليوم ${ar(read)} آية.`:'لم تبدأ وردك اليوم بعد.'}</p>
  <div className="sj-welcome-row">
   <button type="button" className="sj-btn" onClick={()=>openReader(p.surah,p.ayah)}><BookOpen size={16}/>{read?'تابع من الآية التالية':'ابدأ الورد'}</button>
   <button type="button" className={'sj-btn'+(day.wird?'':' ghost')} disabled={!!day.wird} onClick={finish}><Check size={16}/>{day.wird?'تمّ':'أتممت وردي اليوم'}</button>
  </div>
 </section>;
}

/** The week starts on Sunday; the grid still shows the last seven days, and the streak reads back through older weeks. */
function PrayerWeek({me,updateDay}:{me:MeState;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const today=beirutToday(),days=Array.from({length:7},(_,i)=>addDays(today,i-6));
 const sunday=addDays(today,-new Date(today+'T12:00:00Z').getUTCDay()),week=days.filter(d=>d>=sunday);
 let prayed=0,together=0;for(const d of week)for(const [k] of FARD){const m=me.days[d]?.prayers?.[k];if(m)prayed++;if(m===2)together++}
 const marks=me.days[today]?.prayers||{};
 let streak=0;for(let i=0;i<120;i++){const d=addDays(today,-i),p=me.days[d]?.prayers||{};if(FARD.every(([k])=>p[k]))streak++;else if(i>0)break}
 const cycle=(d:string,k:string)=>updateDay(d,x=>{const p={...(x.prayers||{})};p[k]=(((p[k]||0)+1)%3) as PrayerMark;return {...x,prayers:p}});
 return <>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>صلوات اليوم</h3><span className="sj-pill">{ar(FARD.filter(([k])=>marks[k]).length)} من 5</span></div>
   <div className="sj-prayer-row">{FARD.map(([k,name])=>{const m=marks[k]||0;return <button key={k} type="button" className={'sj-prayer m'+m} onClick={()=>{if(((m+1)%3))fx(m===1?'done':'mark');cycle(today,k)}} aria-label={name+(m===2?': صليتها بجماعة':m===1?': صليتها':': لم تسجّلها')}>
    <span className="sj-prayer-dot">{m?<Check size={18} strokeWidth={2.6}/>:null}</span><b>{name}</b><small>{m===2?'بجماعة':m===1?'صلّيت':'سجّل'}</small></button>})}</div>
  </section>
  <div className="sj-trio">
   <div className="sj-glass sj-stat"><strong>{ar(prayed)}<small>/{ar(week.length*5)}</small></strong><span>صلوات هذا الأسبوع</span></div>
   <div className="sj-glass sj-stat gold"><strong>{ar(together)}</strong><span>بجماعة</span></div>
   <div className="sj-glass sj-stat"><strong>{ar(streak)}</strong><span>أيام كاملة متتالية</span></div>
  </div>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>آخر 7 أيام</h3><span className="sj-legend"><i className="m1"/>صلّيت <i className="m2"/>بجماعة</span></div>
   <table className="sj-grid"><thead><tr><th/>{days.map(d=><th key={d} className={d===today?'today':''}><span>{weekday(d)}</span><b>{ar(dayNum(d))}</b></th>)}</tr></thead>
    <tbody>{FARD.map(([k,name])=><tr key={k}><th scope="row">{name}</th>{days.map(d=>{const m=me.days[d]?.prayers?.[k]||0;return <td key={d}><button type="button" className={'sj-cell m'+m} aria-label={name+' '+weekday(d)} onClick={()=>cycle(d,k)}>{m?<Check size={13} strokeWidth={3}/>:null}</button></td>})}</tr>)}</tbody>
   </table>
   <p className="sj-hint">يمكنك تصحيح أي يوم: ضغطة لـ«صلّيت»، وضغطتان لـ«بجماعة»، وثلاث للمسح.</p>
  </section>
 </>;
}

function Nawafil({me,updateDay}:{me:MeState;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const today=beirutToday(),s=me.days[today]?.sunnah||{};
 const week=Array.from({length:7},(_,i)=>addDays(today,-i));
 const count=(k:string)=>week.filter(d=>me.days[d]?.sunnah?.[k]).length;
 const done=SUNNAH.filter(([k])=>s[k]).length;
 return <section className="sj-glass sj-card">
  <div className="sj-card-head"><h3>نوافل اليوم</h3><span className="sj-pill">{ar(done)} من {ar(SUNNAH.length)}</span></div>
  <ul className="sj-checks">{SUNNAH.map(([k,name,note])=><li key={k}><button type="button" className={s[k]?'on':''} aria-pressed={!!s[k]} onClick={()=>updateDay(today,d=>({...d,sunnah:{...(d.sunnah||{}),[k]:!d.sunnah?.[k]}}))}>
   <span className="sj-check">{s[k]&&<Check size={15} strokeWidth={3}/>}</span><span><b>{name}</b><small>{note}</small></span><em>{ar(count(k))}/7</em>
  </button></li>)}</ul>
 </section>;
}

const isRamadan=(day:string)=>hijriParts(day).month===9;

/* ───────── النقاط ───────── */
/** This month's points, counted from the log itself, so they start again on the 1st. */
function PointsCard({me,signedIn}:{me:MeState;signedIn:boolean}){
 const [open,setOpen]=useState(false);
 const today=beirutToday(),month=today.slice(0,7),day=me.days[today]||{};
 const total=Object.entries(me.days).filter(([d])=>d.startsWith(month)).reduce((n,[d,log])=>n+dayPoints(log,isRamadan(d)),0);
 const todayPts=dayPoints(me.days[today],isRamadan(today));
 const got:[string,number,boolean][]=[...FARD.map(([k,n])=>[n,POINTS.fard[k]||0,!!day.prayers?.[k]] as [string,number,boolean]),...SUNNAH.map(([k,n])=>[n,POINTS.sunnah[k]||0,!!day.sunnah?.[k]] as [string,number,boolean]),['صيام تطوّع',POINTS.fast,!!day.fast&&!isRamadan(today)]];
 return <>
  <button type="button" className="sj-glass sj-card sj-points sj-points-head" onClick={()=>setOpen(true)}>
   <span className="sj-points-star"><Star size={20}/></span>
   <span><b>نقاطك هذا الشهر</b><small>{todayPts?`اليوم +${ar(todayPts)}`:'تتجدّد أول كل شهر'}</small></span>
   <strong>{ar(total)}</strong>
   <ChevronLeft size={18}/>
  </button>
  {open&&<Sheet title="نقاطك" onClose={()=>setOpen(false)}><div className="sj-tool-body">
   <section className="sj-glass sj-card sj-points-sum"><Ring value={todayPts} max={Math.max(1,got.reduce((n,[,v])=>n+v,0))} size={96} stroke={9}><b>{ar(todayPts)}</b><small>اليوم</small></Ring><p>{`مجموع هذا الشهر: ${ar(total)} نقطة. تبدأ النقاط من الصفر أول كل شهر.`}</p></section>
   <section className="sj-glass sj-card"><div className="sj-card-head"><h3>كيف تكسب النقاط اليوم</h3></div>
    <ul className="sj-points-list">{got.map(([n,v,ok])=><li key={n} className={ok?'ok':''}><span>{ok?<Check size={15}/>:null}</span><b>{n}</b><em>{`+${ar(v)}`}</em></li>)}</ul>
    <p className="sj-hint">{`سجّل الصلاة بعد دخول وقتها لتُحسب. صيام أيام رمضان لا تُحسب له نقاط بعد.${signedIn?'':' بدون حساب، تُحفظ النقاط على هذا الجهاز فقط.'}`}</p>
   </section>
  </div></Sheet>}
 </>;
}

/* ───────── الصيام والقضاء ───────── */
function Fasting({me,update,updateDay}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const today=beirutToday(),ramadan=isRamadan(today),log=me.days[today]||{};
 const past=useMemo(()=>Array.from({length:30},(_,i)=>addDays(today,-i)),[today]);
 const ahead=useMemo(()=>fastingPlan(addDays(today,1),45).filter(d=>d.tags.length||d.forbidden).slice(0,8),[today]);
 const fasted=past.filter(d=>me.days[d]?.fast).length;
 const [skip,setSkip]=useState(false);
 const owe=(on:boolean)=>{update(s=>{const d={...(s.days[today]||{})};const was=d.qada==='owed';if(on&&!was){d.qada='owed';d.fast=false;s.qada=(s.qada||0)+1}if(!on&&was){delete d.qada;s.qada=Math.max(0,(s.qada||0)-1)}s.days[today]=d;return s});setSkip(false)};
 const madeUp=()=>{fx('done');update(s=>{const d={...(s.days[today]||{})};d.qada='made';d.fast=true;s.days[today]=d;s.qada=Math.max(0,(s.qada||0)-1);return s})};
 const undoMade=()=>update(s=>{const d={...(s.days[today]||{})};if(d.qada==='made'){delete d.qada;d.fast=false;s.qada=(s.qada||0)+1}s.days[today]=d;return s});
 const left=me.qada||0;
 return <>
  {ramadan?<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>صيام رمضان اليوم</h3>{log.qada==='owed'&&<span className="sj-pill gold">قضاء</span>}</div>
   {log.qada==='owed'?<><p>سجّلنا هذا اليوم قضاءً عليك.</p><button type="button" className="sj-btn ghost wide" onClick={()=>owe(false)}>تراجع</button></>
    :skip?<><p>هل تريد تسجيل هذا اليوم قضاءً؟ (حيض، مرض، سفر…)</p><div className="sj-welcome-row"><button type="button" className="sj-btn" onClick={()=>owe(true)}>سجّله كقضاء</button><button type="button" className="sj-btn ghost" onClick={()=>setSkip(false)}>لا</button></div></>
    :<div className="sj-welcome-row"><button type="button" className={'sj-btn'+(log.fast?'':' ghost')} onClick={()=>updateDay(today,d=>({...d,fast:!d.fast}))}>{log.fast?'✓ صائم اليوم':'صائم اليوم'}</button><button type="button" className="sj-btn ghost" onClick={()=>setSkip(true)}><CalendarX size={16}/>لم أصم اليوم</button></div>}
  </section>
  :<div className="sj-duo"><div className="sj-glass sj-stat gold"><strong>{ar(fasted)}</strong><span>أيام صمتها في آخر 30 يومًا</span></div><button type="button" className={'sj-glass sj-stat '+(log.fast?'on':'')} onClick={()=>updateDay(today,d=>({...d,fast:!d.fast}))}><strong>{log.fast?'✓':'○'}</strong><span>{log.fast?'صائم اليوم':'سجّل صيام اليوم'}</span></button></div>}
  <section className="sj-glass sj-card sj-qada">
   <div className="sj-card-head"><h3>قضاء الصيام</h3><span className={'sj-pill'+(left?' gold':'')}>{left?`باقي ${ar(left)} ${left===1?'يوم':left===2?'يومين':'أيام'}`:'لا قضاء عليك'}</span></div>
   {log.qada==='made'?<><p>قضيت يومًا اليوم، تقبّل الله.</p><button type="button" className="sj-btn ghost wide" onClick={undoMade}>تراجع</button></>
    :left>0&&!ramadan&&<button type="button" className="sj-btn wide" onClick={madeUp}><Check size={16}/>تم الصيام اليوم</button>}
   <div className="sj-qada-adjust"><span>عدّل الرصيد</span><button type="button" className="sj-icon" aria-label="أنقص يومًا" disabled={!left} onClick={()=>update(s=>({...s,qada:Math.max(0,(s.qada||0)-1)}))}><Minus size={16}/></button><b>{ar(left)}</b><button type="button" className="sj-icon" aria-label="أضف يومًا" onClick={()=>update(s=>({...s,qada:(s.qada||0)+1}))}><Plus size={16}/></button></div>
   <p className="sj-hint">نذكّرك أول كل شهر إن بقيت عليك أيام.</p>
  </section>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>أيام قادمة يُستحبّ صيامها</h3></div>
   <ul className="sj-list">{ahead.map(d=><li key={d.day}><div><span className="sj-date-chip"><b>{ar(dayNum(d.day))}</b><small>{weekday(d.day)}</small></span><span><b>{d.forbidden||'صيام '+d.tags.map(t=>t.label).join(' · ')}</b><small>{hijriShort(d.day)}</small></span></div></li>)}</ul>
  </section>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>آخر 14 يوم</h3></div>
   <div className="sj-days">{past.slice(0,14).reverse().map(d=><button key={d} type="button" className={me.days[d]?.fast?'on':''} aria-pressed={!!me.days[d]?.fast} onClick={()=>updateDay(d,x=>({...x,fast:!x.fast}))}><small>{weekday(d)}</small><b>{ar(dayNum(d))}</b></button>)}</div>
  </section>
 </>;
}

/* ───────── الختمة ───────── */
const PLANS:[number,string][]=[[10,'10 أيام'],[15,'15 يوم'],[30,'شهر'],[60,'شهرين'],[120,'4 أشهر'],[365,'سنة']];
const AYAHS_PER_PAGE=TOTAL_AYAHS/604;
const where=(index:number)=>{const p=fromIndex(Math.min(TOTAL_AYAHS-1,index));return `${SURAHS[p.surah-1].name} ${ar(p.ayah)}`};
/** Portion n of a khatma of `days` days, as ayah positions in the whole mushaf [from, to). */
const portion=(days:number,n:number)=>{const per=dailyTarget(days);return [n*per,Math.min(TOTAL_AYAHS,(n+1)*per)] as const};

export function Khatma({me,update,openReader}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;openReader:(surah:number,ayah:number)=>void}){
 const [pick,setPick]=useState(me.plan||30),[sure,setSure]=useState(false);
 const raw=me.khatmaAyahs/TOTAL_AYAHS*100,pct=raw>0&&raw<10?Math.round(raw*10)/10:Math.round(raw);
 if(!me.khatmaOn){
  const per=dailyTarget(pick),[a,b]=portion(pick,0);
  return <>
   {me.khatmaAyahs>0&&<section className="sj-glass sj-card sj-khatma"><Ring value={me.khatmaAyahs} max={TOTAL_AYAHS} size={120} stroke={10}><b>{`${ar(pct)}٪`}</b><small>قرأت</small></Ring><p>{`قرأت ${ar(me.khatmaAyahs)} آية من ${ar(TOTAL_AYAHS)}.`}</p></section>}
   <section className="sj-glass sj-card">
    <div className="sj-card-head"><h3>ابدأ ختمة</h3><BookOpen size={18}/></div>
    <p className="sj-hint">اختر عدد الأيام التي تريد أن تختم فيها:</p>
    <div className="sj-chips">{PLANS.map(([d,t])=><button key={d} type="button" className={pick===d?'on':''} aria-pressed={pick===d} onClick={()=>setPick(d)}>{t}</button>)}</div>
    <div className="sj-plan-preview">
     <p><b>{`وردك اليومي: ${ar(per)} آية`}</b> <small>{`(حوالي ${ar(Math.max(1,Math.round(per/AYAHS_PER_PAGE)))} صفحة)`}</small></p>
     <p className="sj-hint">{`الورد الأول: من ${where(a)} إلى ${where(b-1)}`}</p>
    </div>
    <button type="button" className="sj-btn wide" onClick={()=>{fx('done');update(s=>({...s,plan:pick,khatmaOn:true,khatmaStart:beirutToday(),khatmaAyahs:0,wirdDone:[],pos:{surah:1,ayah:1}}))}}>ابدأ الختمة</button>
   </section>
  </>;
 }
 const days=me.plan,total=Math.ceil(TOTAL_AYAHS/dailyTarget(days)),done=new Set(me.wirdDone||[]);
 let current=0;while(current<total&&done.has(current))current++;
 const finished=current>=total;
 const [a,b]=portion(days,Math.min(current,total-1)),at=ayahIndex(me.pos.surah,me.pos.ayah),resume=at>=a&&at<b?at:a,inside=Math.max(0,Math.min(b,at)-a);
 const markDone=()=>{fx('done');update(s=>{const list=new Set(s.wirdDone||[]);list.add(current);s.wirdDone=[...list].sort((x,y)=>x-y);
  const pos=ayahIndex(s.pos.surah,s.pos.ayah);if(pos<b){s.khatmaAyahs=Math.min(TOTAL_AYAHS,s.khatmaAyahs+(b-Math.max(pos,a)));s.pos=b>=TOTAL_AYAHS?{surah:1,ayah:1}:fromIndex(b)}return s})};
 const nextOnes=Array.from({length:3},(_,i)=>current+1+i).filter(n=>n<total);
 return <>
  <section className="sj-glass sj-card sj-khatma">
   <Ring value={done.size} max={total} size={140} stroke={12}><b>{`${ar(done.size)}/${ar(total)}`}</b><small>ورد</small></Ring>
   <p>{finished?'أتممت الختمة، تقبّل الله منك.':`ختمة ${PLANS.find(([d])=>d===days)?.[1]||ar(days)+' يوم'} · بدأتَ ${me.khatmaStart?gregLabel(me.khatmaStart):''}`}</p>
  </section>
  {!finished&&<section className="sj-glass sj-card sj-wird-now">
   <div className="sj-card-head"><h3>{`الورد ${ar(current+1)}`}</h3><span className="sj-pill gold">{`${ar(b-a)} آية`}</span></div>
   <p>{`من ${where(a)} إلى ${where(b-1)}`}</p>
   {inside>0&&<span className="sj-progress" aria-hidden="true"><i style={{width:inside/(b-a)*100+'%'}}/></span>}
   <div className="sj-welcome-row">
    <button type="button" className="sj-btn" onClick={()=>{const p=fromIndex(resume);openReader(p.surah,p.ayah)}}><BookOpen size={16}/>{inside>0?'أكمل من حيث توقفت':'ابدأ الورد'}</button>
    <button type="button" className="sj-btn ghost" onClick={markDone}><Check size={16}/>تم</button>
   </div>
  </section>}
  {nextOnes.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>الأوراد القادمة</h3></div>
   <ul className="sj-wird-list">{nextOnes.map(n=>{const [x,y]=portion(days,n);return <li key={n}><b>{`الورد ${ar(n+1)}`}</b><small>{`${where(x)} ← ${where(y-1)}`}</small></li>})}</ul>
  </section>}
  <button type="button" className={'sj-btn wide '+(sure?'danger':'ghost')} onClick={()=>{if(!sure){setSure(true);window.setTimeout(()=>setSure(false),4000);return}setSure(false);update(s=>({...s,khatmaOn:false,wirdDone:[]}))}}><RotateCcw size={16}/>{sure?'هل أنت متأكد؟ اضغط مرة أخرى':'أوقف الختمة أو غيّر مدّتها'}</button>
 </>;
}
