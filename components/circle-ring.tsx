'use client';
import {useState} from 'react';
import {UsersRound,X} from 'lucide-react';
import {arabicDigits} from '../lib/prayer-race';
type Seat={id:string;name:string;status:string;editable:boolean};
const LABEL:Record<string,string>={present:'حاضر',late:'متأخر',absent:'غائب',excused:'بعذر','':'لم يُسجَّل'};
const CHOICES:[string,string][]=[['present','حاضر'],['late','متأخر'],['absent','غائب']];
/** "The circle as a circle": seats around a ring. A tap opens a small choice (present, late, absent); the choice is saved at once and can be changed all day. */
export default function CircleRing({seats,onStatus,saving=false}:{seats:Seat[];onStatus:(id:string,status:string)=>void;saving?:boolean}){
 const [picked,setPicked]=useState('');
 if(!seats.length)return null;
 const size=320,c=size/2,r=seats.length>10?128:112,open=seats.filter(s=>s.editable&&!s.status);
 const count=(k:string)=>seats.filter(s=>s.status===k).length;
 const seat=seats.find(s=>s.id===picked);
 return <section className="circle-ring panel" aria-label="الحلقة دائرة">
  <header><h3><UsersRound size={18}/>الحلقة دائرة</h3><p>اضغط على الاسم واختر: حاضر، متأخر أو غائب.</p></header>
  <div className="circle-ring-stage" style={{width:size,height:size}}>
   <div className="circle-ring-center"><strong>{arabicDigits(count('present')+count('late'))}</strong><small>من {arabicDigits(seats.length)} حاضرين</small></div>
   {seats.map((s,i)=>{const a=-Math.PI/2+i*2*Math.PI/seats.length,x=c+r*Math.cos(a),y=c+r*Math.sin(a);return <button key={s.id} type="button" className={'circle-seat is-'+(s.status||'none')+(picked===s.id?' is-picked':'')} style={{left:x,top:y}} disabled={!s.editable} aria-expanded={picked===s.id} onClick={()=>setPicked(p=>p===s.id?'':s.id)} aria-label={s.name+': '+LABEL[s.status||'']}><span>{s.name.trim().charAt(0)}</span><small>{s.name.split(' ')[0]}</small></button>})}
  </div>
  {seat&&seat.editable&&<div className="circle-ring-choice" role="group" aria-label={'حالة حضور '+seat.name}>
   <strong>{seat.name}</strong>
   <div>{CHOICES.map(([key,label])=><button key={key} type="button" className={'btn '+(seat.status===key?'primary':'secondary')+' is-'+key} onClick={()=>{onStatus(seat.id,key);setPicked('')}}>{label}</button>)}</div>
   <button type="button" className="icon-btn" aria-label="إغلاق" onClick={()=>setPicked('')}><X size={16}/></button>
  </div>}
  <footer><span className="circle-ring-legend"><i className="is-present"/>حاضر {arabicDigits(count('present'))}<i className="is-late"/>متأخر {arabicDigits(count('late'))}<i className="is-excused"/>بعذر {arabicDigits(count('excused'))}<i className="is-absent"/>غائب {arabicDigits(count('absent'))}</span>{open.length>0&&<button type="button" className="btn secondary" onClick={()=>open.forEach(s=>onStatus(s.id,'present'))}>الباقي حاضر ({arabicDigits(open.length)})</button>}</footer>
  <p className="circle-ring-note" role="status">{saving?'جارٍ حفظ الحضور…':'كل اختيار يُحفظ فورًا، ويمكن تغييره طوال يوم الحلقة. العلامات تُحفظ من بطاقة كل طالب.'}</p>
 </section>;
}
