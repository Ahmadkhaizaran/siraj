'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,RotateCcw,Sparkles,Compass} from 'lucide-react';
import {adhkarFor,UNLIMITED} from '../../lib/adhkar';
import {beirutToday,type MeState,type DayLog} from '../../lib/siraj-me';
import {ar,Segmented,Sheet} from './shared';
import {fx,StarBurst} from './feedback';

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
 const [burst,setBurst]=useState(0),[pop,setPop]=useState<number|null>(null);
 const tap=(i:number)=>{const d=list[i];if(doneOf(d.id,d.count))return;const v=(counts[d.id]||0)+1;setCounts(c=>({...c,[d.id]:v}));
  if(v<d.count){fx('tap');return}
  setPop(d.id);window.setTimeout(()=>setPop(p=>p===d.id?null:p),900);
  const rest=list.filter(x=>x.id!==d.id&&!doneOf(x.id,x.count));
  if(!rest.length){fx('complete');setBurst(b=>b+1);window.setTimeout(()=>document.querySelector('.sj-adhkar .sj-done')?.scrollIntoView({block:'center',behavior:'smooth'}),120);return}
  fx('done');const next=list.slice(i+1).find(x=>!doneOf(x.id,x.count))||rest[0];if(next)window.setTimeout(()=>refs.current[next.id]?.scrollIntoView({block:'center',behavior:'smooth'}),420)};
 return <Sheet full title="الأذكار" onClose={onClose}>
  <div className="sj-adhkar">
   <div className="sj-sticky"><Segmented label="نوع الأذكار" value={cat} onChange={setCat} options={CATS}/><span className="sj-progress" aria-hidden="true"><i style={{width:(total?progress/total*100:0)+'%'}}/></span></div>
   {finished&&<section className="sj-hero sj-done"><span className="sj-hero-rays" aria-hidden="true"/><span className="sj-done-seal"><Sparkles size={26}/></span><h2>تقبّل الله منك</h2><p>أنهيت أذكار {CATS.find(([k])=>k===cat)?.[1]}.</p><blockquote>﴿وَالذَّاكِرِينَ اللَّهَ كَثِيرًا وَالذَّاكِرَاتِ أَعَدَّ اللَّهُ لَهُم مَّغْفِرَةً وَأَجْرًا عَظِيمًا﴾<small>الأحزاب: 35</small></blockquote><button type="button" className="sj-hero-btn" onClick={()=>{setCounts({});document.querySelector('.sj-sheet .sj-adhkar')?.scrollIntoView({block:'start'})}}><RotateCcw size={16}/>ابدأ من جديد</button></section>}
   {list.map((d,i)=>{const n=counts[d.id]||0,done=n>=d.count;return <article key={d.id} ref={el=>{refs.current[d.id]=el}} className={'sj-glass sj-dhikr '+(done?'done ':'')+(pop===d.id?'pop':'')} onClick={()=>tap(i)} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(i)}}} aria-label={'ذكر '+ar(i+1)+': '+ar(n)+' من '+ar(d.count)}>
    <p>{d.text}</p>
    <footer>{d.note&&<small>{d.note}</small>}<span className="sj-count">{done?<Check size={16} strokeWidth={3}/>:<>{ar(n)}<i>/</i>{ar(d.count)}</>}</span></footer>
   </article>})}
   <p className="sj-source">المصدر: أذكاري · مسجدي</p>
  </div>
  <StarBurst show={burst}/>
 </Sheet>;
}

const GOALS=[33,100,0];
export function TasbeehSheet({me,onClose,updateDay}:{me:MeState;onClose:()=>void;updateDay:(day:string,fn:(d:DayLog)=>DayLog)=>void}){
 const [n,setN]=useState(0),[goal,setGoal]=useState(33),[phrase,setPhrase]=useState(0);
 const today=me.days[beirutToday()]?.tasbeeh||0;
 const [ripple,setRipple]=useState(0),[burst,setBurst]=useState(0);
 const tap=()=>{const v=n+1;setN(v);updateDay(beirutToday(),d=>({...d,tasbeeh:(d.tasbeeh||0)+1}));
  if(goal&&v%goal===0){setPhrase(p=>(p+1)%UNLIMITED.length);setRipple(r=>r+1);if(goal===100||v%99===0){fx('complete');setBurst(b=>b+1)}else fx('done')}else fx('tap')};
 const p=goal?(n%goal||(n?goal:0))/goal:0;
 return <Sheet title="المسبحة" onClose={onClose}>
  <div className="sj-tasbeeh">
   <p className="sj-phrase">{UNLIMITED[phrase][1]}</p>
   <button type="button" className="sj-bead" onClick={tap} aria-label={'سبّح، العدد '+ar(n)}>
    {ripple>0&&<span key={ripple} className="sj-bead-wave" aria-hidden="true"/>}
    <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" className="sj-ring-track" strokeWidth="6" fill="none"/><circle cx="100" cy="100" r="92" className="sj-ring-fill" strokeWidth="6" fill="none" strokeDasharray={578} strokeDashoffset={578*(1-p)} strokeLinecap="round" transform="rotate(-90 100 100)"/></svg>
    <strong>{ar(n)}</strong><small>{goal?`من ${ar(goal)}`:'بلا حدّ'}</small>
   </button>
   <div className="sj-chips center">{GOALS.map(g=><button key={g} type="button" className={goal===g?'on':''} onClick={()=>setGoal(g)}>{g?ar(g):'∞'}</button>)}<button type="button" onClick={()=>setN(0)} aria-label="صفّر العدّاد"><RotateCcw size={15}/></button></div>
   <p className="sj-hint">مجموع تسبيحك اليوم: {ar(today)}</p>
  </div>
  <StarBurst show={burst}/>
 </Sheet>;
}

/* ───────── القبلة ───────── */
const KAABA={lat:21.4225,lng:39.8262};
export function qiblaBearing(lat:number,lng:number){const r=Math.PI/180,f1=lat*r,f2=KAABA.lat*r,dl=(KAABA.lng-lng)*r;
 const y=Math.sin(dl)*Math.cos(f2),x=Math.cos(f1)*Math.sin(f2)-Math.sin(f1)*Math.cos(f2)*Math.cos(dl);return (Math.atan2(y,x)/r+360)%360}
export function QiblaSheet({lat,lng,place,onClose}:{lat:number;lng:number;place:string;onClose:()=>void}){
 const bearing=qiblaBearing(lat,lng);
 const [heading,setHeading]=useState<number|null>(null),[msg,setMsg]=useState('');
 useEffect(()=>()=>{window.removeEventListener('deviceorientation',onTurn as any,true);window.removeEventListener('deviceorientationabsolute',onTurn as any,true)},[]);
 function onTurn(e:DeviceOrientationEvent&{webkitCompassHeading?:number}){const h=typeof e.webkitCompassHeading==='number'?e.webkitCompassHeading:e.absolute&&e.alpha!==null?360-e.alpha:null;if(h!==null)setHeading(h)}
 const start=async()=>{setMsg('');const D:any=(window as any).DeviceOrientationEvent;if(!D){setMsg('لا يحتوي جهازك على بوصلة. استعمل الزاوية من الشمال.');return}
  try{if(typeof D.requestPermission==='function'){const ok=await D.requestPermission();if(ok!=='granted'){setMsg('يجب أن تسمح باستخدام الحركة لتعمل البوصلة.');return}}
   window.addEventListener('deviceorientationabsolute',onTurn as any,true);window.addEventListener('deviceorientation',onTurn as any,true);setMsg('أدِر الهاتف حتى يشير السهم الذهبي إلى الأعلى.')}catch{setMsg('تعذّر تشغيل البوصلة.')}};
 const dial=heading===null?0:-heading,needle=bearing+dial;
 const off=Math.abs(((needle%360)+540)%360-180);
 const aligned=heading!==null&&off<5;
 const wasAligned=useRef(false);
 useEffect(()=>{if(heading===null)return;if(off<5&&!wasAligned.current){wasAligned.current=true;fx('qibla')}else if(off>12)wasAligned.current=false},[heading,off]);
 return <Sheet title="اتجاه القبلة" onClose={onClose}>
  <div className="sj-qibla">
   <p className="sj-qibla-info">{place} · <b>{ar(Math.round(bearing))}°</b> من الشمال</p>
   <div className={'sj-compass'+(aligned?' aligned':'')}>
    <svg viewBox="0 0 240 240" aria-hidden="true">
     <g style={{transform:`rotate(${dial}deg)`,transformOrigin:'120px 120px',transition:'transform .3s'}}>
      <circle cx="120" cy="120" r="108" className="sj-compass-face"/>
      {Array.from({length:72},(_,i)=><line key={i} x1="120" y1="16" x2="120" y2={i%18===0?30:i%2===0?24:20} transform={`rotate(${i*5} 120 120)`} className={i%18===0?'major':'minor'}/>)}
      {([['ش',0],['شر',90],['ج',180],['غ',270]] as [string,number][]).map(([t,a])=><text key={t} x={120+76*Math.sin(a*Math.PI/180)} y={125-76*Math.cos(a*Math.PI/180)} className="sj-compass-letter" transform={`rotate(${-dial} ${120+76*Math.sin(a*Math.PI/180)} ${120-76*Math.cos(a*Math.PI/180)})`}>{t}</text>)}
     </g>
     <g style={{transform:`rotate(${needle}deg)`,transformOrigin:'120px 120px',transition:'transform .3s'}}>
      <path d="M120 34 L130 120 L120 132 L110 120 Z" className="sj-needle"/>
      <path d="M120 206 L127 120 L113 120 Z" className="sj-needle-tail"/>
      <rect x="110" y="38" width="20" height="20" rx="2" className="sj-kaaba"/><rect x="110" y="43" width="20" height="3" className="sj-kaaba-band"/>
     </g>
     <circle cx="120" cy="120" r="7" className="sj-compass-pin"/>
    </svg>
   </div>
   <p className="sj-hint center">{aligned?'أنت باتجاه القبلة، تقبّل الله':msg||'يشير السهم الذهبي إلى القبلة عندما يكون أعلى الشاشة نحو الشمال.'}</p>
   <button type="button" className="sj-btn" onClick={start}><Compass size={17}/>شغّل البوصلة</button>
  </div>
 </Sheet>;
}
