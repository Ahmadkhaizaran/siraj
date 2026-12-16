'use client';
import {useMemo,useState} from 'react';
type Row=Record<string,any>;
const ar=(n:number)=>new Intl.NumberFormat('ar-LB').format(n);
const KINDS=[['present','حاضر'],['late','متأخر'],['excused','بعذر'],['absent','غائب']] as const;
function weekOf(day:string){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)}
const short=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',day:'numeric',month:'short'});

/** Interactive attendance view built from the student's own meeting records. */
export default function AttendanceChart({records}:{records:Row[]}){
 const view=useMemo(()=>{
  const rows=records.filter(r=>r.attendance_status&&r.day);
  const total:Record<string,number>={present:0,late:0,excused:0,absent:0};
  const weeks=new Map<string,Row[]>();
  for(const r of rows){total[r.attendance_status]=(total[r.attendance_status]||0)+1;const w=weekOf(r.day);weeks.set(w,[...(weeks.get(w)||[]),r])}
  const list=[...weeks.entries()].sort((a,b)=>a[0]<b[0]?-1:1).slice(-10).map(([week,items])=>({week,items,count:(k:string)=>items.filter(i=>i.attendance_status===k).length}));
  const all=rows.length,came=total.present+total.late;
  return {total,list,all,rate:all?came/all:null,max:Math.max(1,...list.map(w=>w.items.length))};
 },[records]);
 const [picked,setPicked]=useState<string|null>(null);
 if(!view.all)return null;
 const sel=view.list.find(w=>w.week===picked)||null;
 const deg=(k:string)=>view.total[k]/view.all*360;
 let acc=0;const stops=KINDS.map(([k])=>{const from=acc;acc+=deg(k);return `var(--att-${k}) ${from}deg ${acc}deg`}).join(',');
 return <section className="attendance-chart" aria-label="حضوري وغيابي">
  <header><div className="att-donut" style={{background:`conic-gradient(${stops})`}}><span><strong>{view.rate===null?'—':ar(Math.round(view.rate*100))+'٪'}</strong><small>حضور</small></span></div>
   <div><h3>الحضور والغياب</h3><ul className="att-legend">{KINDS.map(([k,l])=><li key={k}><i className={'att-'+k}/>{l}<strong>{ar(view.total[k]||0)}</strong></li>)}</ul></div></header>
  <div className="att-bars" role="list">{view.list.map(w=><button type="button" role="listitem" key={w.week} className={'att-bar'+(picked===w.week?' is-on':'')} onClick={()=>setPicked(picked===w.week?null:w.week)} aria-label={'أسبوع '+short(w.week)+': '+KINDS.map(([k,l])=>l+' '+w.count(k)).join('، ')}>
   <span className="att-stack" style={{height:(w.items.length/view.max*100)+'%'}}>{KINDS.map(([k])=>w.count(k)?<i key={k} className={'att-'+k} style={{flexGrow:w.count(k)}}/>:null)}</span><small>{short(w.week)}</small></button>)}</div>
  {sel?<ol className="att-detail">{sel.items.map((r,i)=><li key={i}><i className={'att-'+r.attendance_status}/><strong>{new Date(r.day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'})}</strong><span>{r.meeting}</span><em>{KINDS.find(([k])=>k===r.attendance_status)?.[1]}</em></li>)}</ol>:<p className="muted att-hint">اضغط على أي أسبوع لتشوف لقاءاته.</p>}
 </section>;
}
