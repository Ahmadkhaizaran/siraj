'use client';
import {AlertCircle,ArrowLeft,Building2,ShieldCheck,Users} from 'lucide-react';
import SirajLantern from './siraj-lantern';
import MosqueLogo from './mosque-logo';
import {arabicDigits} from '../lib/prayer-race';
type Row=Record<string,any>;
/** Owner's home hero: every mosque is a lantern, lit once it has an active primary supervisor. */
export default function OwnerPulse({name,mosques,accounts,onEnter}:{name:string;mosques:Row[];accounts:Row[];onEnter:(id:string)=>void}){
 const ready=(m:Row)=>accounts.some(a=>a.mosque_id===m.id&&a.role==='primary'&&a.active);
 const lit=mosques.filter(ready),waiting=mosques.filter(m=>!ready(m));
 const team=accounts.filter(a=>a.role!=='admin').length;
 return <section className="owner-pulse" aria-label="نبض سراج">
  <div className="owner-pulse-hero">
   <div><span className="eyebrow">أهلًا {String(name).split(' ')[0]}</span><h2>نبض سِراج</h2><p>كل قنديل مسجد أو مركز. القنديل المضوّي عنده مشرف أساسي شغّال.</p></div>
   <ol className="owner-pulse-lanterns">{mosques.map(m=><li key={m.id}><button type="button" onClick={()=>onEnter(m.id)} aria-label={'مراجعة '+m.name}><SirajLantern light={ready(m)?1:0.12} size={30}/><small>{m.name}</small></button></li>)}</ol>
  </div>
  <div className="owner-pulse-tiles">
   <div><Building2 size={18}/><strong>{arabicDigits(mosques.length)}</strong><small>مسجد ومركز</small></div>
   <div><Users size={18}/><strong>{arabicDigits(team)}</strong><small>حساب بالفريق</small></div>
   <div><ShieldCheck size={18}/><strong>{arabicDigits(lit.length)}</strong><small>جهة إلها مشرف أساسي</small></div>
  </div>
  {waiting.length>0&&<div className="mosque-pulse-alerts"><h3><AlertCircle size={17}/>يحتاج انتباهك</h3><ul>{waiting.slice(0,4).map(m=><li key={m.id}><span className="owner-pulse-name"><MosqueLogo name={m.name} customLogo={m.logo} size={18}/>{m.name}</span><button className="text-button" onClick={()=>onEnter(m.id)}>بلا مشرف أساسي<ArrowLeft size={15}/></button></li>)}</ul></div>}
 </section>;
}
