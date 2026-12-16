'use client';
import {useEffect,useMemo,useState} from 'react';
import {Clock3,Pencil,Plus,Trash2,X} from 'lucide-react';
import {arabicDigits} from '../lib/prayer-race';

type Row=Record<string,any>;
export type Segment={id:string;label:string;start:string;end:string;tone:string};

/** Presets the main supervisor picks from; each gets its own colour. */
export const SEGMENT_PRESETS:[string,string][]=[['قرآن','emerald'],['تجويد','teal'],['سيرة','amber'],['حديث','indigo'],['فقه','violet'],['استراحة','rose'],['نشاط','sky']];
const toneFor=(label:string)=>SEGMENT_PRESETS.find(([l])=>l===label)?.[1]||'gold';

/**
 * Trial only: the timetable lives in this browser (localStorage), nothing is
 * written to the database. When approved it moves to a settings key per halaqa.
 */
const KEY=(mosque:string,circle:string)=>'siraj:timetable:'+mosque+':'+circle;
function load(mosque:string,circle:string):Segment[]{
 if(typeof window==='undefined')return [];
 try{const v=JSON.parse(localStorage.getItem(KEY(mosque,circle))||'[]');return Array.isArray(v)?v:[]}catch{return []}
}
const mins=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m};
const clock=(t:string)=>{const [h,m]=t.split(':').map(Number);const hh=h%12||12;return arabicDigits(hh)+':'+arabicDigits(String(m).padStart(2,'0'))+(h<12?' ص':' م')};
function beirutMinutes(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());
 const h=Number(parts.find(p=>p.type==='hour')?.value||0)%24,m=Number(parts.find(p=>p.type==='minute')?.value||0);
 return h*60+m;
}

export function currentAndNext(segments:Segment[],now:number){
 const sorted=[...segments].sort((a,b)=>mins(a.start)-mins(b.start));
 const current=sorted.find(s=>mins(s.start)<=now&&now<mins(s.end));
 const next=sorted.find(s=>mins(s.start)>now);
 return {sorted,current,next};
}

export default function DailyTimetable({mosqueId,circles,role}:{mosqueId:string;circles:Row[];role:string}){
 const list=circles.filter(c=>c&&c.id);
 const [circle,setCircle]=useState<string>(list[0]?.id||'');
 const [segments,setSegments]=useState<Segment[]>([]);
 const [now,setNow]=useState(()=>beirutMinutes());
 const [editing,setEditing]=useState(false);
 const canEdit=role==='primary';
 useEffect(()=>{if(!circle&&list[0])setCircle(list[0].id)},[list,circle]);
 useEffect(()=>{setSegments(load(mosqueId,circle))},[mosqueId,circle]);
 useEffect(()=>{const t=setInterval(()=>setNow(beirutMinutes()),30000);return()=>clearInterval(t)},[]);
 const {sorted,current,next}=useMemo(()=>currentAndNext(segments,now),[segments,now]);
 function save(next:Segment[]){setSegments(next);try{localStorage.setItem(KEY(mosqueId,circle),JSON.stringify(next))}catch{}}
 if(!list.length)return null;
 const progress=current?Math.min(100,Math.max(0,(now-mins(current.start))/Math.max(1,mins(current.end)-mins(current.start))*100)):0;
 const left=current?mins(current.end)-now:next?mins(next.start)-now:0;
 return <section className="panel daily-timetable" aria-label="برنامج الحلقة اليومي">
  <header className="timetable-head">
   <div><span className="eyebrow"><Clock3 size={14}/> برنامج اليوم</span><h3>الجدول اليومي للحلقة</h3></div>
   <div className="timetable-actions">
    {list.length>1&&<select value={circle} onChange={e=>{setCircle(e.target.value);setEditing(false)}} aria-label="اختر الحلقة">{list.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
    {canEdit&&<button type="button" className="btn secondary" onClick={()=>setEditing(v=>!v)}>{editing?<><X size={16}/> إغلاق</>:<><Pencil size={16}/> تعديل الجدول</>}</button>}
   </div>
  </header>
  {!sorted.length&&!editing&&<p className="muted">{canEdit?'ما في جدول لهالحلقة بعد. اضغط «تعديل الجدول» وعبّي الحصص.':'المشرف الرئيسي ما عبّى جدول هالحلقة بعد.'}</p>}
  {!!sorted.length&&<div className="timetable-now">
   <div className={'timetable-card is-current tone-'+(current?.tone||'gold')}>
    <small>هلّق</small>
    <strong>{current?current.label:'ما في حصة هلّق'}</strong>
    {current&&<><span>{clock(current.start)} – {clock(current.end)}</span><div className="timetable-progress" aria-hidden><i style={{width:progress+'%'}}/></div><em>باقي {arabicDigits(left)} دقيقة</em></>}
   </div>
   <div className={'timetable-card is-next tone-'+(next?.tone||'gold')}>
    <small>بعدها</small>
    <strong>{next?next.label:'خلصت حصص اليوم'}</strong>
    {next&&<><span>{clock(next.start)} – {clock(next.end)}</span>{!current&&<em>بتبلّش بعد {arabicDigits(left)} دقيقة</em>}</>}
   </div>
  </div>}
  {!!sorted.length&&!editing&&<ol className="timetable-strip">{sorted.map(s=><li key={s.id} className={'tone-'+s.tone+(s===current?' is-current':mins(s.end)<=now?' is-past':'')}><b>{s.label}</b><span>{clock(s.start)}</span></li>)}</ol>}
  {editing&&<TimetableEditor segments={sorted} onChange={save}/>}
  {canEdit&&<p className="timetable-note">تجربة: الجدول محفوظ على هالجهاز بس، وما بيوصل للأساتذة والطلاب لحتى نضيف مكانه بقاعدة البيانات.</p>}
 </section>;
}

function TimetableEditor({segments,onChange}:{segments:Segment[];onChange:(s:Segment[])=>void}){
 const last=segments[segments.length-1];
 const [label,setLabel]=useState('قرآن'),[custom,setCustom]=useState('');
 const [start,setStart]=useState(last?.end||'16:00'),[end,setEnd]=useState('');
 const [error,setError]=useState('');
 function add(){
  const name=(label==='أخرى'?custom.trim():label);
  if(!name)return setError('اكتب اسم الحصة');
  if(!start||!end||mins(end)<=mins(start))return setError('وقت النهاية لازم يكون بعد البداية');
  if(segments.some(s=>mins(start)<mins(s.end)&&mins(s.start)<mins(end)))return setError('هالوقت متداخل مع حصة تانية');
  setError('');
  onChange([...segments,{id:Math.random().toString(36).slice(2),label:name,start,end,tone:toneFor(name)}]);
  setStart(end);setEnd('');
 }
 return <div className="timetable-editor">
  <ul>{segments.map(s=><li key={s.id} className={'tone-'+s.tone}><b>{s.label}</b><span>{clock(s.start)} – {clock(s.end)}</span><button type="button" className="icon-btn" aria-label={'احذف '+s.label} onClick={()=>onChange(segments.filter(x=>x.id!==s.id))}><Trash2 size={16}/></button></li>)}</ul>
  <div className="timetable-add">
   <label className="field"><span>الحصة</span><select value={label} onChange={e=>setLabel(e.target.value)}>{SEGMENT_PRESETS.map(([l])=><option key={l}>{l}</option>)}<option>أخرى</option></select></label>
   {label==='أخرى'&&<label className="field"><span>اسمها</span><input maxLength={30} value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
   <label className="field"><span>من</span><input type="time" value={start} onChange={e=>setStart(e.target.value)}/></label>
   <label className="field"><span>لـ</span><input type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label>
   <button type="button" className="btn primary" onClick={add}><Plus size={16}/> زيد الحصة</button>
  </div>
  {error&&<p className="error" role="alert">{error}</p>}
 </div>;
}
