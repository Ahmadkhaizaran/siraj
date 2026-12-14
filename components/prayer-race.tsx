'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {Check,Lock,Moon,Sunrise,Trophy,FlaskConical} from 'lucide-react';
import usePrayerDay from './use-prayer-day';
import {FARD,DAILY_MAX,QIYAM_POINTS,SUNNAH_POINTS,arabicDigits as ar,dayPoints,fajrStreak,readLog,readRedemptions,shiftDay,spentPoints,to12h,totalPoints,weekPoints,writeLog,type EntryKey,type Log} from '../lib/prayer-race';

/** Shared, live view of this browser's trial prayer log. */
export function usePrayerLog(uid:string){
 const [log,setLog]=useState<Log>({}),[spent,setSpent]=useState(0);
 useEffect(()=>{const sync=()=>{setLog(readLog(uid));setSpent(spentPoints(readRedemptions(uid)))};sync();window.addEventListener('siraj-prayer-race',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('siraj-prayer-race',sync);window.removeEventListener('storage',sync)}},[uid]);
 return {log,spent,balance:totalPoints(log)-spent};
}

export function TrialNote({children}:{children:ReactNode}){return <p className="siraj-trial-note"><FlaskConical size={16} aria-hidden="true"/><span>{children}</span></p>}

export default function PrayerRace({uid}:{uid:string}){
 const {day,now,failed,today}=usePrayerDay();
 const {log,balance}=usePrayerLog(uid);
 const [pop,setPop]=useState(0);
 const done=new Set(log[today]||[]);
 const at=(key:string)=>day?.prayers.find(p=>p.key===key);
 const open=(key:string)=>{const p=at(key);return !p||now>=p.at};
 function toggle(key:EntryKey){const current=readLog(uid);const list=new Set(current[today]||[]);if(list.has(key))list.delete(key);else list.add(key);writeLog(uid,{...current,[today]:[...list]});setPop(n=>n+1)}
 const points=dayPoints(log[today]),streak=fajrStreak(log,today);
 const week=Array.from({length:7},(_,i)=>shiftDay(today,i-6));
 const fajrAt=at('Fajr'),ishaAt=at('Isha');const qiyamOpen=failed||!day||(!!ishaAt&&now>=ishaAt.at)||(!!fajrAt&&now<fajrAt.at);
 return <div className="prayer-race">
  <div className="siraj-page-title"><h2>صلاتي</h2><p>سباق الصلاة · كل صلاة إلها نقاط، والفجر الأغلى.</p></div>
  <section className="prayer-hero" aria-label="نقاط صلاة اليوم">
   <div className="prayer-hero-top">
    <div><small>نقاط اليوم</small><strong key={pop} className={pop?'prayer-pop':''}>{ar(points)}</strong><small>من {ar(DAILY_MAX)} نقطة ممكنة</small></div>
    <div className="prayer-balance"><small>رصيدك لمتجر النور</small><strong>{ar(balance)} نقطة</strong></div>
   </div>
   <div className="prayer-bar" role="progressbar" aria-valuemin={0} aria-valuemax={DAILY_MAX} aria-valuenow={points} aria-label="تقدّم نقاط اليوم"><span style={{width:Math.min(100,Math.round(points/DAILY_MAX*100))+'%'}}/></div>
   <div className="prayer-streak">
    <div aria-hidden="true">{week.map(d=><span key={d} className={log[d]?.includes('Fajr')?'lit':d>today?'future':''}>{new Date(d+'T12:00:00Z').toLocaleDateString('ar-LB',{weekday:'narrow',timeZone:'UTC'})}</span>)}</div>
    <p>{streak?<>صلّيت الفجر {ar(streak)} {streak===1?'يوم':streak<11?'أيام':'يوم'} ورا بعض. كمّل!</>:'سجّل صلاة الفجر لتبلّش سلسلتك.'}</p>
   </div>
  </section>
  {failed&&<p className="siraj-soft-note">ما قدرنا نجيب مواقيت الصلاة هلّق، فكل الصلوات مفتوحة للتسجيل.</p>}
  {FARD.map(p=>{const unlocked=open(p.key),isDone=done.has(p.key),time=at(p.key);const fajr=p.key==='Fajr';
   return <article key={p.key} className={'prayer-card'+(fajr?' fajr':'')+(unlocked?'':' locked')}>
    <div className="prayer-card-row">
     <div className="prayer-card-name"><div><strong>{p.name}</strong>{fajr&&<span className="prayer-chip gold">الأغلى</span>}</div><small>{!unlocked&&time?'بتنفتح بعد الأذان · '+to12h(time.time):time?'الأذان '+to12h(time.time):''}{!p.sunnah&&(time?' · ':'')+(p.sunnah?'':'ما إلها سنّة راتبة')}</small></div>
     <button type="button" className={'prayer-toggle'+(isDone?' done':'')} disabled={!unlocked} aria-pressed={isDone} onClick={()=>toggle(p.key)}>{!unlocked?<><Lock size={15} aria-hidden="true"/>لسّا</>:isDone?<><Check size={17} aria-hidden="true"/>صلّيتها</>:'صلّيتها +'+ar(p.points)}</button>
    </div>
    {p.sunnah&&<div className="prayer-sunnahs"><button type="button" className={done.has(p.sunnah.key)?'done':''} disabled={!unlocked} aria-pressed={done.has(p.sunnah.key)} onClick={()=>toggle(p.sunnah!.key)}>{done.has(p.sunnah.key)&&<Check size={14} aria-hidden="true"/>}{p.sunnah.label} +{ar(SUNNAH_POINTS)}</button></div>}
    {fajr&&<p className="prayer-hadith"><Sunrise size={16} aria-hidden="true"/>«ركعتا الفجر خيرٌ من الدنيا وما فيها» <small>رواه مسلم</small></p>}
   </article>})}
  <article className={'prayer-card qiyam'+(qiyamOpen?'':' locked')}>
   <div className="prayer-card-row">
    <div className="prayer-card-name"><div><strong>قيام الليل</strong><span className="prayer-chip">نافلة</span></div><small>بعد العشاء لحدّ الفجر</small></div>
    <button type="button" className={'prayer-toggle'+(done.has('Qiyam')?' done':'')} disabled={!qiyamOpen} aria-pressed={done.has('Qiyam')} onClick={()=>toggle('Qiyam')}>{!qiyamOpen?<><Moon size={15} aria-hidden="true"/>الليلة</>:done.has('Qiyam')?<><Check size={17} aria-hidden="true"/>قمت الليل</>:'قمت الليل +'+ar(QIYAM_POINTS)}</button>
   </div>
   <p className="prayer-hadith night"><Moon size={16} aria-hidden="true"/>«أفضل الصلاة بعد الفريضة صلاة الليل» <small>رواه مسلم</small></p>
  </article>
  <p className="siraj-soft-note">النقاط بينك وبين الله. سجّل بس اللي صلّيته فعلًا.</p>
  <section className="panel prayer-board" aria-label="سباق الصلاة">
   <div className="prayer-board-head"><strong><Trophy size={18} aria-hidden="true"/>سباق الصلاة</strong><small>هالأسبوع</small></div>
   <div className="prayer-board-me"><span>أنت</span><strong>{ar(weekPoints(log,today))} نقطة</strong></div>
   <TrialNote>نسخة تجريبية: نقاط الصلاة محفوظة على جهازك بس. ترتيب طلاب المسجد بيظهر لما ينعتمد حفظها بقاعدة البيانات.</TrialNote>
  </section>
 </div>;
}
