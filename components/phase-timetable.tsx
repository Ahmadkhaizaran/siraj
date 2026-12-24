'use client';
import {useEffect,useMemo,useState} from 'react';
import {Layers,Pencil,Plus,Trash2,X} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {TimetableEditor,type Segment} from './daily-timetable';
import {arabicDigits} from '../lib/prayer-race';
type Row=Record<string,any>;
type Phase={id:string;name:string;student_ids:string[];segments:Segment[]};
const clock=(t:string)=>{const [h,m]=t.split(':').map(Number);return arabicDigits(h%12||12)+':'+arabicDigits(String(m).padStart(2,'0'))+(h<12?' ص':' م')};
const newId=()=>Math.random().toString(36).slice(2,12);
const DEFAULT:Phase[]=[{id:newId(),name:'المرحلة الأولى',student_ids:[],segments:[]},{id:newId(),name:'المرحلة الثانية',student_ids:[],segments:[]}];
function Strip({segments}:{segments:Segment[]}){
 if(!segments.length)return <p className="muted">ما في حصص بهالمرحلة بعد.</p>;
 return <ol className="timetable-strip">{[...segments].sort((a,b)=>a.start.localeCompare(b.start)).map(s=><li key={s.id} className={'tone-'+s.tone}><b>{s.label}</b><span>{clock(s.start)} – {clock(s.end)}</span>{s.optional&&<small className="timetable-optional">اختيارية</small>}</li>)}</ol>;
}
/**
 * General programme by phase (first phase, second phase) for the whole mosque, beside each
 * halaqa's own timetable. Phases have no halaqa names: the main supervisor puts students in
 * each phase. Staff see all phases; a student sees only their own.
 */
export default function PhaseTimetable({mosqueId,role,students=[]}:{mosqueId:string;role:string;students?:Row[]}){
 const canEdit=role==='primary';
 const [phases,setPhases]=useState<Phase[]|null>(null),[version,setVersion]=useState(''),[editing,setEditing]=useState(false),[draft,setDraft]=useState<Phase[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState('');
 async function load(){
  try{const r=await fetchWithDeadline('/api/timetable-phases?mosque='+encodeURIComponent(mosqueId),{cache:'no-store',credentials:'same-origin'});if(r.status===404){setPhases([]);return}const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر تحميل البرنامج العام');setPhases(d.phases||[]);setVersion(d.version||'')}catch(e){setPhases([]);if(role!=='student')setError((e as Error).message)}
 }
 useEffect(()=>{load()},[mosqueId]);
 const names=useMemo(()=>Object.fromEntries(students.map(s=>[s.id,s.name])),[students]);
 if(phases===null)return null;
 if(!phases.length&&!canEdit)return null;
 async function save(){
  setBusy(true);setError('');
  try{const r=await fetchWithDeadline('/api/timetable-phases',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({mosque_id:mosqueId,phases:draft,version})});const d:any=await r.json();if(r.status===409){setError(d.error);await load();return}if(!r.ok)throw Error(d.error||'ما انحفظ البرنامج');setPhases(d.phases);setVersion(d.version);setEditing(false)}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const patch=(id:string,change:Partial<Phase>)=>setDraft(list=>list.map(p=>p.id===id?{...p,...change}:p));
 const active=(students||[]).filter(s=>s.status==='active'&&(!search.trim()||String(s.name).includes(search.trim())));
 return <section className="panel daily-timetable phase-timetable" aria-label="البرنامج العام بالمراحل">
  <header className="timetable-head">
   <div><span className="eyebrow"><Layers size={14}/> البرنامج العام</span><h3>{role==='student'?'برنامج مرحلتي':'البرنامج العام بالمراحل'}</h3></div>
   {canEdit&&<div className="timetable-actions"><button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(editing){setEditing(false);return}setDraft(phases.length?JSON.parse(JSON.stringify(phases)):DEFAULT.map(p=>({...p,id:newId()})));setEditing(true)}}>{editing?<><X size={16}/> إغلاق</>:<><Pencil size={16}/> {phases.length?'تعديل المراحل':'إنشاء برنامج بمرحلتين'}</>}</button></div>}
  </header>
  {!editing&&!phases.length&&canEdit&&<p className="muted">برنامج عام للمسجد، من دون أسماء الحلقات، للطلاب المشتركين بأكثر من حلقة. بيضل جدول كل حلقة متل ما هو.</p>}
  {!editing&&phases.map(p=><div key={p.id} className="phase-block"><h4>{p.name}{role!=='student'&&<small> · {arabicDigits(p.student_ids.length)} طالب</small>}</h4><Strip segments={p.segments}/>{role!=='student'&&p.student_ids.length>0&&<p className="phase-names">{p.student_ids.map(id=>names[id]).filter(Boolean).join('، ')}</p>}</div>)}
  {editing&&<div className="phase-editor">
   {draft.map(p=><div key={p.id} className="phase-block">
    <div className="phase-block-head"><label className="field"><span>اسم المرحلة</span><input maxLength={40} value={p.name} onChange={e=>patch(p.id,{name:e.target.value})}/></label>{draft.length>1&&<button type="button" className="icon-btn" aria-label={'احذف '+p.name} onClick={()=>setDraft(list=>list.filter(x=>x.id!==p.id))}><Trash2 size={16}/></button>}</div>
    <TimetableEditor segments={p.segments} onChange={segments=>patch(p.id,{segments})}/>
    <details className="phase-students"><summary>طلاب هالمرحلة ({arabicDigits(p.student_ids.length)})</summary>
     <input type="search" placeholder="ابحث بالاسم" value={search} onChange={e=>setSearch(e.target.value)}/>
     <div className="encounter-member-list">{active.map(s=><label key={s.id}><input type="checkbox" checked={p.student_ids.includes(s.id)} onChange={e=>patch(p.id,{student_ids:e.target.checked?[...p.student_ids,s.id]:p.student_ids.filter(x=>x!==s.id)})}/>{s.name}</label>)}</div>
    </details>
   </div>)}
   <div className="timetable-actions">{draft.length<4&&<button type="button" className="btn secondary" onClick={()=>setDraft(list=>[...list,{id:newId(),name:'مرحلة جديدة',student_ids:[],segments:[]}])}><Plus size={16}/> زيد مرحلة</button>}<button type="button" className="btn primary" disabled={busy} onClick={save}>{busy?'جارٍ الحفظ…':'احفظ البرنامج العام'}</button></div>
  </div>}
  {error&&<p className="error" role="alert">{error}</p>}
 </section>;
}
