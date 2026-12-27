'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,RotateCcw,Sparkles} from 'lucide-react';
import {adhkarFor,UNLIMITED} from '../../lib/adhkar';
import {beirutToday,type MeState,type DayLog} from '../../lib/siraj-me';
import {ar,Segmented,Sheet} from './shared';

const CATS:[string,string][]=[['morning','الصباح'],['evening','المساء'],['prayer-fajr','بعد الصلاة'],['bedtime','النوم']];
export function AdhkarSheet({start,onClose,updateDay}:{start:string;onClose:()=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const [cat,setCat]=useState(CATS.some(([k])=>k===start)?start:'morning');
 const list=useMemo(()=>adhkarFor(cat).filter(d=>d.count>0).map((d,i)=>({...d,id:i})),[cat]);
 const [counts,setCounts]=useState<Record<number,number>>({});
 useEffect(()=>{setCounts({})},[cat]);
 const refs=useRef<Record<number,HTMLElement|null>>({});
 const doneOf=(id:number,count:number)=>(counts[id]||0)>=count;
 const finished=list.length>0&&list.every(d=>doneOf(d.id,d.count));
 const total=list.reduce((n,d)=>n+d.count,0),progress=list.reduce((n,d)=>n+Math.min(d.count,counts[d.id]||0),0);
 useEffect(()=>{if(finished&&(cat==='morning'||cat==='evening'))updateDay(beirutToday(),d=>({...d,adhkar:{...(d.adhkar||{}),[cat]:true}}))},[finished,cat]);
 const tap=(i:number)=>{const d=list[i];if(doneOf(d.id,d.count))return;const v=(counts[d.id]||0)+1;setCounts(c=>({...c,[d.id]:v}));if(navigator.vibrate)navigator.vibrate(8);
  if(v>=d.count){const next=list.slice(i+1).find(x=>!doneOf(x.id,x.count));if(next)window.setTimeout(()=>refs.current[next.id]?.scrollIntoView({block:'center',behavior:'smooth'}),260)}};
 return <Sheet full title="الأذكار" onClose={onClose}>
  <div className="sj-adhkar">
   <div className="sj-sticky"><Segmented label="نوع الأذكار" value={cat} onChange={setCat} options={CATS}/><span className="sj-progress" aria-hidden="true"><i style={{width:(total?progress/total*100:0)+'%'}}/></span></div>
   {finished&&<section className="sj-hero sj-done"><span className="sj-hero-rays" aria-hidden="true"/><Sparkles size={26}/><h2>تقبّل الله</h2><p>خلّصت أذكار {CATS.find(([k])=>k===cat)?.[1]}. «ألا بذكر الله تطمئنّ القلوب»</p></section>}
   {list.map((d,i)=>{const n=counts[d.id]||0,done=n>=d.count;return <article key={d.id} ref={el=>{refs.current[d.id]=el}} className={'sj-glass sj-dhikr '+(done?'done':'')} onClick={()=>tap(i)} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(i)}}} aria-label={'ذكر '+ar(i+1)+': '+ar(n)+' من '+ar(d.count)}>
    <p>{d.text}</p>
    <footer>{d.note&&<small>{d.note}</small>}<span className="sj-count">{done?<Check size={16} strokeWidth={3}/>:<>{ar(n)}<i>/</i>{ar(d.count)}</>}</span></footer>
   </article>})}
   <p className="sj-source">المصدر: أذكاري · مسجدي</p>
  </div>
 </Sheet>;
}

const GOALS=[33,100,0];
export function TasbeehSheet({me,onClose,updateDay}:{me:MeState;onClose:()=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const [n,setN]=useState(0),[goal,setGoal]=useState(33),[phrase,setPhrase]=useState(0);
 const today=me.days[beirutToday()]?.tasbeeh||0;
 const tap=()=>{const v=n+1;setN(v);updateDay(beirutToday(),d=>({...d,tasbeeh:(d.tasbeeh||0)+1}));if(navigator.vibrate)navigator.vibrate(goal&&v%goal===0?[30,40,30]:6);
  if(goal&&v%goal===0)setPhrase(p=>(p+1)%UNLIMITED.length)};
 const p=goal?(n%goal||(n?goal:0))/goal:0;
 return <Sheet title="المسبحة" onClose={onClose}>
  <div className="sj-tasbeeh">
   <p className="sj-phrase">{UNLIMITED[phrase][1]}</p>
   <button type="button" className="sj-bead" onClick={tap} aria-label={'سبّح، العدد '+ar(n)}>
    <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" className="sj-ring-track" strokeWidth="6" fill="none"/><circle cx="100" cy="100" r="92" className="sj-ring-fill" strokeWidth="6" fill="none" strokeDasharray={578} strokeDashoffset={578*(1-p)} strokeLinecap="round" transform="rotate(-90 100 100)"/></svg>
    <strong>{ar(n)}</strong><small>{goal?`من ${ar(goal)}`:'بلا حدّ'}</small>
   </button>
   <div className="sj-chips center">{GOALS.map(g=><button key={g} type="button" className={goal===g?'on':''} onClick={()=>setGoal(g)}>{g?ar(g):'∞'}</button>)}<button type="button" onClick={()=>setN(0)} aria-label="صفّر العدّاد"><RotateCcw size={15}/></button></div>
   <p className="sj-hint">مجموع تسبيحك اليوم: {ar(today)}</p>
  </div>
 </Sheet>;
}
