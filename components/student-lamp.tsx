'use client';
import type {CSSProperties} from 'react';
import {Check,ArrowLeft} from 'lucide-react';
import usePrayerDay from './use-prayer-day';
import {usePrayerLog} from './prayer-race';
import {DAILY_MAX,FARD,arabicDigits as ar,dayPoints,to12h} from '../lib/prayer-race';
import {RANKS,rankFor} from '../lib/student-ranks';

/** «مصباحك»: a lantern whose light grows with today's prayers. */
export function StudentLamp({uid,name,points,onOpen}:{uid:string;name:string;points?:number;onOpen:(page:string)=>void}){
 const {today}=usePrayerDay();const {log}=usePrayerLog(uid);
 const pts=dayPoints(log[today]),light=Math.min(100,30+Math.round(pts/DAILY_MAX*70));
 const rank=points==null?null:rankFor(points);
 const words=light>=90?'مصباحك منوّر عالآخر':light>=60?'مصباحك عم يضوي، كمّل':'خلّي مصباحك يضوي اليوم';
 return <section className="student-lamp" aria-label="مصباحك اليوم" style={{'--light':light/100} as CSSProperties}>
  <div className="student-lamp-copy">
   <span className="eyebrow">مصباحك اليوم</span>
   <h2>{words}</h2>
   <p>{name.trim().split(/\s+/)[0]}، كل فرض بتصلّيه وكل سنّة بتزيد مصباحك نور.</p>
   <strong className="student-lamp-percent">{ar(light)}٪ نور</strong>
   <button type="button" className="btn student-lamp-btn" onClick={()=>onOpen('prayer')}>سجّل صلاتك<ArrowLeft size={17} aria-hidden="true"/></button>
  </div>
  <svg className="student-lamp-art" viewBox="0 0 120 170" aria-hidden="true">
   <circle className="lamp-halo" cx="60" cy="92" r="58"/>
   <path d="M60 6v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
   <path d="M44 22h32l6 14H38z" fill="#ddc48a"/>
   <path d="M38 36h44c4 18 8 34 8 52 0 22-13 34-30 34S30 110 30 88c0-18 4-34 8-52z" fill="#ffffff14" stroke="#ddc48a" strokeWidth="2.5"/>
   <path d="M60 52c7 9 12 15 12 24a12 12 0 0 1-24 0c0-9 5-15 12-24z" className="lamp-flame" fill="#ddc48a"/>
   <path d="M60 66c3.5 4.5 5.5 7.5 5.5 11a5.5 5.5 0 0 1-11 0c0-3.5 2-6.5 5.5-11z" fill="#fff6dc" className="lamp-flame"/>
   <path d="M42 122h36l-5 14H47z" fill="#ddc48a"/><path d="M50 136h20v10H50z" fill="#c9ad6c"/>
  </svg>
  {rank&&<div className="student-lamp-rank"><strong>{rank.name}</strong><span>{ar(points!)} نقطة اجتهاد</span><span>{rank.remaining?'باقي '+ar(rank.remaining)+' لـ'+RANKS[rank.index+1].name:'وصلت لأعلى رتبة'}</span></div>}
 </section>;
}

/** «يومك بين الصلوات»: today as a thread of the five prayers. */
export function PrayerThread({uid,onOpen}:{uid:string;onOpen:(page:string)=>void}){
 const {day,now,today}=usePrayerDay();const {log}=usePrayerLog(uid);
 if(!day)return null;
 const done=new Set(log[today]||[]);
 const times=FARD.map(p=>({...p,t:day.prayers.find(x=>x.key===p.key)}));
 const current=[...times].reverse().find(p=>p.t&&p.t.at<=now)?.key;
 return <section className="panel prayer-thread" aria-label="يومك بين الصلوات">
  <div className="prayer-thread-head"><h3>يومك بين الصلوات</h3><button type="button" className="text-button" onClick={()=>onOpen('prayer')}>صلاتي<ArrowLeft size={15} aria-hidden="true"/></button></div>
  <ol>{times.map(p=>{const isDone=done.has(p.key),isNow=p.key===current,future=!!p.t&&p.t.at>now;
   return <li key={p.key} className={(isDone?'done ':'')+(isNow?'now ':'')+(future?'future':'')}>
    <span className="thread-dot" aria-hidden="true">{isDone&&<Check size={13}/>}</span>
    <strong>{p.name}</strong><span className="thread-time">{p.t?to12h(p.t.time):''}</span>
    <span className="thread-state">{isDone?'صلّيتها':isNow?'الآن':future?'لسّا':'ما سجّلتها'}</span>
   </li>})}</ol>
 </section>;
}
