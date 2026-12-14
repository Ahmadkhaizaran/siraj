'use client';
import {useState} from 'react';
import {SURAHS,rangeCount,type Range} from '../lib/quran';
const ar=(n:number|string)=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d]);
/** «سماء حفظي»: 114 stars, one per surah. Full surahs shine gold, started ones glow blue. */
export default function MemorySky({memory}:{memory:{surah:number;ranges:Range[]}[]}){
 const got=new Map(memory.map(m=>[m.surah,rangeCount(m.ranges)]));
 const stars=SURAHS.map((s,i)=>{const n=got.get(s.id)||0,r=15.6*Math.sqrt(i+0.6)/177*46,a=i*2.39996;
  return {...s,n,state:n>=s.count?'full':n>0?'part':'none',x:50+r*Math.cos(a),y:50+r*Math.sin(a)}});
 const first=stars.find(s=>s.state==='part')||[...stars].reverse().find(s=>s.state==='full')||stars[0];
 const [sel,setSel]=useState(first.id);const star=stars[sel-1];
 const full=stars.filter(s=>s.state==='full').length,ayat=stars.reduce((n,s)=>n+Math.min(s.n,s.count),0);
 return <section className="memory-sky" aria-label="سماء حفظي">
  <div className="memory-sky-head"><div><span className="eyebrow">سماء حفظي</span><h3>كل سورة نجمة</h3></div><p><strong>{ar(full)}</strong> سورة مضوية · <strong>{ar(ayat)}</strong> آية</p></div>
  <div className="memory-sky-field">{stars.map(s=><button type="button" key={s.id} className={'sky-star '+s.state+(s.id===sel?' selected':'')} style={{left:s.x+'%',top:s.y+'%'}} aria-label={'سورة '+s.name+(s.state==='full'?'، محفوظة كاملة':s.state==='part'?'، محفوظ منها '+ar(s.n)+' من '+ar(s.count):'')} aria-pressed={s.id===sel} onClick={()=>setSel(s.id)}/>)}</div>
  <div className="memory-sky-card" aria-live="polite"><strong>سورة {star.name}</strong><span>{star.state==='full'?'محفوظة كاملة · '+ar(star.count)+' آية':star.state==='part'?'حافظ '+ar(star.n)+' من '+ar(star.count)+' آية · كمّلها لتضوي':'لسّا ما بلّشت فيها · '+ar(star.count)+' آية'}</span></div>
 </section>;
}
