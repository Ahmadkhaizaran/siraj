'use client';
import {useMemo,useState} from 'react';
import {Check,RotateCcw} from 'lucide-react';
import {addDays} from '../../lib/islamic-calendar';
import {beirutToday,dailyTarget,FARD,SUNNAH,TOTAL_AYAHS,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {fastingPlan} from '../siraj-tools';
import {ar,hijriShort,Ring,Segmented} from './shared';

type Part='prayer'|'nawafil'|'fasting'|'khatma';
const SHORT=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
const weekday=(day:string)=>SHORT[new Date(day+'T12:00:00Z').getUTCDay()];
const dayNum=(day:string)=>new Date(day+'T12:00:00Z').getUTCDate();

export function WorshipTab({me,update,updateDay}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const [part,setPart]=useState<Part>('prayer');
 return <div className="sj-page">
  <header className="sj-top"><div><h1>عباداتي</h1><p className="sj-date">سجلّك محفوظ على هالجهاز</p></div></header>
  <div className="sj-sticky"><Segmented label="العبادات" value={part} onChange={setPart} options={[['prayer','الصلاة'],['nawafil','النوافل'],['fasting','الصيام'],['khatma','الختمة']]}/></div>
  {part==='prayer'&&<PrayerWeek me={me} updateDay={updateDay}/>}
  {part==='nawafil'&&<Nawafil me={me} updateDay={updateDay}/>}
  {part==='fasting'&&<Fasting me={me} updateDay={updateDay}/>}
  {part==='khatma'&&<Khatma me={me} update={update}/>}
 </div>;
}

function PrayerWeek({me,updateDay}:{me:MeState;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const today=beirutToday(),days=Array.from({length:7},(_,i)=>addDays(today,i-6));
 let prayed=0,together=0;for(const d of days)for(const [k] of FARD){const m=me.days[d]?.prayers?.[k];if(m)prayed++;if(m===2)together++}
 let streak=0;for(let i=0;i<120;i++){const d=addDays(today,-i),p=me.days[d]?.prayers||{};if(FARD.every(([k])=>p[k]))streak++;else if(i>0)break}
 const cycle=(d:string,k:string)=>updateDay(d,x=>{const p={...(x.prayers||{})};p[k]=(((p[k]||0)+1)%3) as PrayerMark;return {...x,prayers:p}});
 return <>
  <div className="sj-trio">
   <div className="sj-glass sj-stat"><strong>{ar(prayed)}<small>/35</small></strong><span>صلوات هالأسبوع</span></div>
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

function Fasting({me,updateDay}:{me:MeState;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const today=beirutToday();
 const past=useMemo(()=>Array.from({length:30},(_,i)=>addDays(today,-i)),[today]);
 const ahead=useMemo(()=>fastingPlan(addDays(today,1),45).filter(d=>d.tags.length||d.forbidden).slice(0,8),[today]);
 const fasted=past.filter(d=>me.days[d]?.fast).length;
 return <>
  <div className="sj-duo"><div className="sj-glass sj-stat gold"><strong>{ar(fasted)}</strong><span>أيام صمتها بآخر 30 يوم</span></div><button type="button" className={'sj-glass sj-stat '+(me.days[today]?.fast?'on':'')} onClick={()=>updateDay(today,d=>({...d,fast:!d.fast}))}><strong>{me.days[today]?.fast?'✓':'○'}</strong><span>{me.days[today]?.fast?'صايم اليوم':'سجّل صيام اليوم'}</span></button></div>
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

const PLANS:[number,string][]=[[10,'10 أيام'],[15,'15 يوم'],[30,'شهر'],[60,'شهرين'],[120,'4 أشهر']];
function Khatma({me,update}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void}){
 const raw=me.khatmaAyahs/TOTAL_AYAHS*100,pct=raw>0&&raw<10?Math.round(raw*10)/10:Math.round(raw),target=dailyTarget(me.plan);
 const left=TOTAL_AYAHS-me.khatmaAyahs,daysLeft=Math.ceil(left/target);
 const [sure,setSure]=useState(false);
 return <>
  <section className="sj-glass sj-card sj-khatma">
   <Ring value={me.khatmaAyahs} max={TOTAL_AYAHS} size={150} stroke={12}><b>{`${ar(pct)}٪`}</b><small>من الختمة</small></Ring>
   <p>{me.khatmaAyahs?`قرأت ${ar(me.khatmaAyahs)} آية من ${ar(TOTAL_AYAHS)}. إذا ضلّيت ${ar(target)} آية باليوم بتختم بعد ${ar(daysLeft)} يوم.`:'علّم وقفتك بالمصحف كل ما تقرأ، وسراج بيحسبلك الختمة.'}</p>
  </section>
  <section className="sj-glass sj-card">
   <div className="sj-card-head"><h3>ختمة كل</h3><span className="sj-pill">{`${ar(target)} آية باليوم`}</span></div>
   <div className="sj-chips">{PLANS.map(([d,t])=><button key={d} type="button" className={me.plan===d?'on':''} onClick={()=>update(s=>({...s,plan:d}))}>{t}</button>)}</div>
   {me.khatmaAyahs>0&&<button type="button" className={'sj-btn wide '+(sure?'danger':'ghost')} onClick={()=>{if(!sure){setSure(true);window.setTimeout(()=>setSure(false),4000);return}setSure(false);update(s=>({...s,khatmaAyahs:0,khatmaStart:beirutToday(),pos:{surah:1,ayah:1}}))}}><RotateCcw size={16}/>{sure?'متأكد؟ كبوس كمان مرّة لتبدأ من الفاتحة':'ابدأ ختمة جديدة'}</button>}
  </section>
 </>;
}
