'use client';
import {UsersRound} from 'lucide-react';
import {arabicDigits} from '../lib/prayer-race';
type Seat={id:string;name:string;status:string;editable:boolean};
const NEXT:Record<string,string>={'':'present',present:'late',late:'absent',absent:'present',excused:'present'};
const LABEL:Record<string,string>={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر','':'لسّا'};
/** "The circle as a circle": seats around a ring. Each tap saves that student's attendance at once. */
export default function CircleRing({seats,onStatus,saving=false}:{seats:Seat[];onStatus:(id:string,status:string)=>void;saving?:boolean}){
 if(!seats.length)return null;
 const size=320,c=size/2,r=seats.length>10?128:112,open=seats.filter(s=>s.editable&&!s.status);
 const count=(k:string)=>seats.filter(s=>s.status===k).length;
 return <section className="circle-ring panel" aria-label="الحلقة دائرة">
  <header><h3><UsersRound size={18}/>الحلقة دائرة</h3><p>اضغط على الطالب: حاضر، متأخر، غائب.</p></header>
  <div className="circle-ring-stage" style={{width:size,height:size}}>
   <div className="circle-ring-center"><strong>{arabicDigits(count('present')+count('late'))}</strong><small>من {arabicDigits(seats.length)} حاضرين</small></div>
   {seats.map((s,i)=>{const a=-Math.PI/2+i*2*Math.PI/seats.length,x=c+r*Math.cos(a),y=c+r*Math.sin(a);return <button key={s.id} type="button" className={'circle-seat is-'+(s.status||'none')} style={{left:x,top:y}} disabled={!s.editable} onClick={()=>onStatus(s.id,NEXT[s.status]??'present')} aria-label={s.name+': '+LABEL[s.status||'']}><span>{s.name.trim().charAt(0)}</span><small>{s.name.split(' ')[0]}</small></button>})}
  </div>
  <footer><span className="circle-ring-legend"><i className="is-present"/>حاضر {arabicDigits(count('present'))}<i className="is-late"/>متأخر {arabicDigits(count('late'))}<i className="is-excused"/>بعذر {arabicDigits(count('excused'))}<i className="is-absent"/>غائب {arabicDigits(count('absent'))}</span>{open.length>0&&<button type="button" className="btn secondary" onClick={()=>open.forEach(s=>onStatus(s.id,'present'))}>الباقي حاضر ({arabicDigits(open.length)})</button>}</footer>
  <p className="circle-ring-note" role="status">{saving?'عم نحفظ الحضور…':'كل ضغطة بتنحفظ فورًا. العلامات بتنحفظ من بطاقة كل طالب تحت.'}</p>
 </section>;
}
