'use client';
import {useMemo,useState} from 'react';
import {Check,RotateCcw,Star,ChevronDown,BookOpen,Plus,Minus,CalendarX} from 'lucide-react';
import {addDays,hijriParts} from '../../lib/islamic-calendar';
import {beirutToday,dailyTarget,FARD,SUNNAH,TOTAL_AYAHS,POINT_ROWS,dayPoints,fromIndex,ayahIndex,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {SURAHS} from '../../lib/quran';
import {fx} from './feedback';
import {fastingPlan} from '../siraj-tools';
import {ar,hijriShort,gregLabel,Ring,Segmented} from './shared';

type Part='prayer'|'nawafil'|'fasting'|'khatma';
const SHORT=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
const weekday=(day:string)=>SHORT[new Date(day+'T12:00:00Z').getUTCDay()];
const dayNum=(day:string)=>new Date(day+'T12:00:00Z').getUTCDate();

export function WorshipTab({me,signedIn,update,updateDay,openReader}:{me:MeState;signedIn:boolean;update:(fn:(s:MeState)=>MeState)=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void;openReader:(surah:number,ayah:number)=>void}){
 const [part,setPart]=useState<Part>('prayer');
 return <div className="sj-page">
  <header className="sj-top"><div><h1>عباداتي</h1><p className="sj-date">{signedIn?'سجلّك محفوظ بحسابك':'سجلّك محفوظ على هالجهاز'}</p></div></header>
  <PointsCard me={me} signedIn={signedIn}/>
  <div className="sj-sticky"><Segmented label="العبادات" value={part} onChange={setPart} options={[['prayer','الصلاة'],['nawafil','النوافل'],['fasting','الصيام'],['khatma','الختمة']]}/></div>
  {part==='prayer'&&<PrayerWeek me={me} updateDay={updateDay}/>}
  {part==='nawafil'&&<Nawafil me={me} updateDay={updateDay}/>}
  {part==='fasting'&&<Fasting me={me} update={update} updateDay={updateDay}/>}
  {part==='khatma'&&<Khatma me={me} update={update} openReader={openReader}/>}
 </div>;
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
   <div className="sj-prayer-row">{FARD.map(([k,name])=>{const m=marks[k]||0;return <button key={k} type="button" className={'sj-prayer m'+m} onClick={()=>{if(((m+1)%3))fx(m===1?'done':'mark');cycle(today,k)}} aria-label={name+(m===2?': صليتها بجماعة':m===1?': صليتها':': ما سجّلتها')}>
    <span className="sj-prayer-dot">{m?<Check size={18} strokeWidth={2.6}/>:null}</span><b>{name}</b><small>{m===2?'بجماعة':m===1?'صلّيت':'سجّل'}</small></button>})}</div>
  </section>
  <div className="sj-trio">
   <div className="sj-glass sj-stat"><strong>{ar(prayed)}<small>/{ar(week.length*5)}</small></strong><span>صلوات هالأسبوع</span></div>
   <div className="sj-glass sj-stat gold"><strong>{ar(together)}</strong><span>بجماعة</span></div>
   <div className="sj-glass sj-stat"><strong>{ar(streak)}</strong><span>أيام كاملة متتالية</span></div>
  </div>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>آخر 7 أيام</h3><span className="sj-legend"><i className="m1"/>صلّيت <i className="m2"/>بجماعة</span></div>
   <table className="sj-grid"><thead><tr><th/>{days.map(d=><th key={d} className={d===today?'today':''}><span>{weekday(d)}</span><b>{ar(dayNum(d))}</b></th>)}</tr></thead>
    <tbody>{FARD.map(([k,name])=><tr key={k}><th scope="row">{name}</th>{days.map(d=>{const m=me.days[d]?.prayers?.[k]||0;return <td key={d}><button type="button" className={'sj-cell m'+m} aria-label={name+' '+weekday(d)} onClick={()=>cycle(d,k)}>{m?<Check size={13} strokeWidth={3}/>:null}</button></td>})}</tr>)}</tbody>
   </table>
   <p className="sj-hint">فيك تصحّح أي يوم: كبسة صلّيت، كبستين بجماعة، تلاتة تمسح.</p>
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
 const today=beirutToday(),month=today.slice(0,7);
 const total=Object.entries(me.days).filter(([d])=>d.startsWith(month)).reduce((n,[d,log])=>n+dayPoints(log,isRamadan(d)),0);
 const todayPts=dayPoints(me.days[today],isRamadan(today));
 return <section className="sj-glass sj-card sj-points">
  <button type="button" className="sj-points-head" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>
   <span className="sj-points-star"><Star size={20}/></span>
   <span><b>نقاطك هالشهر</b><small>{todayPts?`اليوم +${ar(todayPts)}`:'بتتجدّد أول كل شهر'}</small></span>
   <strong>{ar(total)}</strong>
   <ChevronDown size={18} className={open?'up':''}/>
  </button>
  {open&&<>
   <table className="sj-points-table"><tbody>{POINT_ROWS.map(([a,b])=><tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
   <p className="sj-hint">رصيدك بيبيّن بالمتجر لتستعمله بالمكافآت لمّا يفتح. نقاط صيام رمضان بتنحدّد بعدين.{signedIn?'':' بدون حساب، النقاط محفوظة على هالجهاز بس.'}</p>
  </>}
 </section>;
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
   {log.qada==='owed'?<><p>سجّلنا هاليوم قضاء عليك.</p><button type="button" className="sj-btn ghost wide" onClick={()=>owe(false)}>تراجع</button></>
    :skip?<><p>بدّك تسجّل هاليوم قضاء؟ (حيض، مرض، سفر…)</p><div className="sj-welcome-row"><button type="button" className="sj-btn" onClick={()=>owe(true)}>سجّله كقضاء</button><button type="button" className="sj-btn ghost" onClick={()=>setSkip(false)}>لا</button></div></>
    :<div className="sj-welcome-row"><button type="button" className={'sj-btn'+(log.fast?'':' ghost')} onClick={()=>updateDay(today,d=>({...d,fast:!d.fast}))}>{log.fast?'✓ صايم اليوم':'صايم اليوم'}</button><button type="button" className="sj-btn ghost" onClick={()=>setSkip(true)}><CalendarX size={16}/>لم أصم اليوم</button></div>}
  </section>
  :<div className="sj-duo"><div className="sj-glass sj-stat gold"><strong>{ar(fasted)}</strong><span>أيام صمتها بآخر 30 يوم</span></div><button type="button" className={'sj-glass sj-stat '+(log.fast?'on':'')} onClick={()=>updateDay(today,d=>({...d,fast:!d.fast}))}><strong>{log.fast?'✓':'○'}</strong><span>{log.fast?'صايم اليوم':'سجّل صيام اليوم'}</span></button></div>}
  <section className="sj-glass sj-card sj-qada">
   <div className="sj-card-head"><h3>قضاء الصيام</h3><span className={'sj-pill'+(left?' gold':'')}>{left?`باقي ${ar(left)} ${left===1?'يوم':left===2?'يومين':'أيام'}`:'ما عليك قضاء'}</span></div>
   {log.qada==='made'?<><p>قضيت يوم اليوم، تقبّل الله.</p><button type="button" className="sj-btn ghost wide" onClick={undoMade}>تراجع</button></>
    :left>0&&!ramadan&&<button type="button" className="sj-btn wide" onClick={madeUp}><Check size={16}/>تم الصيام اليوم</button>}
   <div className="sj-qada-adjust"><span>عدّل الرصيد</span><button type="button" className="sj-icon" aria-label="نقّص يوم" disabled={!left} onClick={()=>update(s=>({...s,qada:Math.max(0,(s.qada||0)-1)}))}><Minus size={16}/></button><b>{ar(left)}</b><button type="button" className="sj-icon" aria-label="زيد يوم" onClick={()=>update(s=>({...s,qada:(s.qada||0)+1}))}><Plus size={16}/></button></div>
   <p className="sj-hint">منذكّرك أول كل شهر إذا بقي عليك أيام.</p>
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

function Khatma({me,update,openReader}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;openReader:(surah:number,ayah:number)=>void}){
 const [pick,setPick]=useState(me.plan||30),[sure,setSure]=useState(false);
 const raw=me.khatmaAyahs/TOTAL_AYAHS*100,pct=raw>0&&raw<10?Math.round(raw*10)/10:Math.round(raw);
 if(!me.khatmaOn){
  const per=dailyTarget(pick),[a,b]=portion(pick,0);
  return <>
   {me.khatmaAyahs>0&&<section className="sj-glass sj-card sj-khatma"><Ring value={me.khatmaAyahs} max={TOTAL_AYAHS} size={120} stroke={10}><b>{`${ar(pct)}٪`}</b><small>قرأت</small></Ring><p>{`قرأت ${ar(me.khatmaAyahs)} آية من ${ar(TOTAL_AYAHS)}.`}</p></section>}
   <section className="sj-glass sj-card">
    <div className="sj-card-head"><h3>ابدأ ختمة</h3><BookOpen size={18}/></div>
    <p className="sj-hint">اختار بكم يوم بدّك تختم:</p>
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
   <p>{finished?'خلّصت الختمة، تقبّل الله منك.':`ختمة ${PLANS.find(([d])=>d===days)?.[1]||ar(days)+' يوم'} · بلّشت ${me.khatmaStart?gregLabel(me.khatmaStart):''}`}</p>
  </section>
  {!finished&&<section className="sj-glass sj-card sj-wird-now">
   <div className="sj-card-head"><h3>{`الورد ${ar(current+1)}`}</h3><span className="sj-pill gold">{`${ar(b-a)} آية`}</span></div>
   <p>{`من ${where(a)} إلى ${where(b-1)}`}</p>
   {inside>0&&<span className="sj-progress" aria-hidden="true"><i style={{width:inside/(b-a)*100+'%'}}/></span>}
   <div className="sj-welcome-row">
    <button type="button" className="sj-btn" onClick={()=>{const p=fromIndex(resume);openReader(p.surah,p.ayah)}}><BookOpen size={16}/>{inside>0?'كمّل من وين وقفت':'ابدأ الورد'}</button>
    <button type="button" className="sj-btn ghost" onClick={markDone}><Check size={16}/>تم</button>
   </div>
  </section>}
  {nextOnes.length>0&&<section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>الأوراد الجاية</h3></div>
   <ul className="sj-wird-list">{nextOnes.map(n=>{const [x,y]=portion(days,n);return <li key={n}><b>{`الورد ${ar(n+1)}`}</b><small>{`${where(x)} ← ${where(y-1)}`}</small></li>})}</ul>
  </section>}
  <button type="button" className={'sj-btn wide '+(sure?'danger':'ghost')} onClick={()=>{if(!sure){setSure(true);window.setTimeout(()=>setSure(false),4000);return}setSure(false);update(s=>({...s,khatmaOn:false,wirdDone:[]}))}}><RotateCcw size={16}/>{sure?'متأكد؟ كبوس كمان مرّة':'وقّف الختمة أو غيّر مدّتها'}</button>
 </>;
}
