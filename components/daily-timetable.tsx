'use client';
import {useEffect,useMemo,useState} from 'react';
import {Clock3,Pencil,Plus,Trash2,X} from 'lucide-react';
import {arabicDigits} from '../lib/prayer-race';
import {fetchWithDeadline} from '../lib/client-request';
import {normalizeMarkInput} from '../lib/mark-input';

type Row=Record<string,any>;
export type Segment={id:string;label:string;start:string;end:string;tone:string;optional?:boolean};

/** Presets the main supervisor picks from; each gets its own colour. */
export const SEGMENT_PRESETS:[string,string][]=[['قرآن','emerald'],['تجويد','teal'],['سيرة','amber'],['حديث','indigo'],['فقه','violet'],['استراحة','rose'],['نشاط','sky']];
const toneFor=(label:string)=>SEGMENT_PRESETS.find(([l])=>l===label)?.[1]||'gold';

/**
 * The timetable is one settings row per halaqa (timetable:<circle_id>), saved by the
 * main supervisor and read by everyone in the halaqa. An older copy kept in this
 * browser during the trial can be moved up once.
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

export default function DailyTimetable({mosqueId,circles,role,hideEmpty=false}:{mosqueId:string;circles:Row[];role:string;hideEmpty?:boolean}){
 const list=circles.filter(c=>c&&c.id);
 const [circle,setCircle]=useState<string>(list[0]?.id||'');
 const [segments,setSegments]=useState<Segment[]>([]);
 const [now,setNow]=useState(()=>beirutMinutes());
 const [editing,setEditing]=useState(false);
 const canEdit=role==='primary';
 const [version,setVersion]=useState(''),[status,setStatus]=useState<'loading'|'ready'|'device'|'offline'>('loading'),[saving,setSaving]=useState(false),[error,setError]=useState(''),[deviceCopy,setDeviceCopy]=useState<Segment[]>([]);
 useEffect(()=>{if(!circle&&list[0])setCircle(list[0].id)},[list,circle]);
 async function fetchServer(){
  if(!circle)return;
  setStatus('loading');setError('');
  try{
   const r=await fetchWithDeadline('/api/circle-timetable?mosque='+encodeURIComponent(mosqueId)+'&circle='+encodeURIComponent(circle),{cache:'no-store',credentials:'same-origin'});
   const d:any=await r.json();
   if(r.status===404){setSegments(load(mosqueId,circle));setVersion('');setDeviceCopy([]);setStatus('device');return}
   if(!r.ok)throw Error(d.error||'تعذّر تحميل الجدول');
   setSegments(d.segments||[]);setVersion(d.version||'');setStatus('ready');
   const local=load(mosqueId,circle);setDeviceCopy(canEdit&&!(d.segments||[]).length&&local.length?local:[]);
  }catch(e){setSegments(load(mosqueId,circle));setVersion('');setStatus('offline');setError((e as Error).message)}
 }
 useEffect(()=>{fetchServer()},[mosqueId,circle]);
 useEffect(()=>{const t=setInterval(()=>setNow(beirutMinutes()),30000);return()=>clearInterval(t)},[]);
 const {sorted,current,next}=useMemo(()=>currentAndNext(segments,now),[segments,now]);
 async function save(next:Segment[]){
  if(status==='device'){setSegments(next);try{localStorage.setItem(KEY(mosqueId,circle),JSON.stringify(next))}catch{}return}
  if(status!=='ready'||saving)return;
  const before=segments;setSegments(next);setSaving(true);setError('');
  try{
   const r=await fetchWithDeadline('/api/circle-timetable',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({mosque_id:mosqueId,circle_id:circle,segments:next,version})});
   const d:any=await r.json();
   if(r.status===409){setError(d.error);await fetchServer();return}
   if(!r.ok)throw Error(d.error||'ما انحفظ الجدول');
   setSegments(d.segments);setVersion(d.version);
   if(deviceCopy.length){setDeviceCopy([]);try{localStorage.removeItem(KEY(mosqueId,circle))}catch{}}
  }catch(e){setSegments(before);setError((e as Error).message)}
  finally{setSaving(false)}
 }
 if(!list.length)return null;
 if(hideEmpty&&!sorted.length&&!editing)return null;
 const progress=current?Math.min(100,Math.max(0,(now-mins(current.start))/Math.max(1,mins(current.end)-mins(current.start))*100)):0;
 const left=current?mins(current.end)-now:next?mins(next.start)-now:0;
 return <section className="panel daily-timetable" aria-label="برنامج الحلقة اليومي">
  <header className="timetable-head">
   <div><span className="eyebrow"><Clock3 size={14}/> برنامج اليوم</span><h3>الجدول اليومي للحلقة</h3></div>
   <div className="timetable-actions">
    {list.length>1&&<select value={circle} onChange={e=>{setCircle(e.target.value);setEditing(false)}} aria-label="اختر الحلقة">{list.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
    {canEdit&&(status==='ready'||status==='device')&&<button type="button" className="btn secondary" onClick={()=>setEditing(v=>!v)}>{editing?<><X size={16}/> إغلاق</>:<><Pencil size={16}/> تعديل الجدول</>}</button>}
   </div>
  </header>
  {status==='loading'&&!sorted.length&&<p className="muted">عم نحمّل الجدول…</p>}{!sorted.length&&!editing&&status!=='loading'&&<p className="muted">{canEdit?'ما في جدول لهالحلقة بعد. اضغط «تعديل الجدول» وعبّي الحصص.':'المشرف الرئيسي ما عبّى جدول هالحلقة بعد.'}</p>}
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
  {!!sorted.length&&!editing&&<ol className="timetable-strip">{sorted.map(s=><li key={s.id} className={'tone-'+s.tone+(s===current?' is-current':mins(s.end)<=now?' is-past':'')}><b>{s.label}</b><span>{clock(s.start)}</span>{s.optional&&<small className="timetable-optional">اختيارية</small>}</li>)}</ol>}
  {editing&&(status==='ready'||status==='device')&&<TimetableEditor segments={sorted} onChange={save}/>}
  {!!deviceCopy.length&&<div className="timetable-move"><p>في جدول لهالحلقة محفوظ على هالجهاز من فترة التجربة ({arabicDigits(deviceCopy.length)} حصص).</p><button type="button" className="btn secondary" disabled={saving} onClick={()=>save(deviceCopy)}>انقله للكل</button></div>}
  {error&&<p className="error" role="alert">{error}</p>}
  {canEdit&&status==='device'&&<p className="timetable-note">الجدول محفوظ على هالجهاز هلّق. بس يتحدّث خادم سراج، بيصير يوصل للكل.</p>}
  {status==='offline'&&<p className="timetable-note">ما قدرنا نوصل للجدول المحفوظ هلّق، عم نعرض النسخة اللي على هالجهاز. التعديل بيرجع لما يرجع الاتصال.</p>}
  {canEdit&&status==='ready'&&<p className="timetable-note">{saving?'عم ينحفظ…':'الجدول محفوظ، وبيشوفه كل حدا بيفتح هالحلقة.'}</p>}
 </section>;
}

export function TimetableEditor({segments,onChange}:{segments:Segment[];onChange:(s:Segment[])=>void}){
 const last=segments[segments.length-1];
 const [label,setLabel]=useState('قرآن'),[custom,setCustom]=useState('');
 const [start,setStart]=useState(last?.end||'16:00'),[end,setEnd]=useState('');
 const [error,setError]=useState(''),[optional,setOptional]=useState(false);
 function add(){
  const name=(label==='أخرى'?custom.trim():label);
  if(!name)return setError('اكتب اسم الحصة');
  if(!start||!end)return setError('اكتب الساعة والدقيقة للبداية والنهاية');
  if(mins(end)<=mins(start))return setError('وقت النهاية لازم يكون بعد البداية');
  if(segments.some(s=>mins(start)<mins(s.end)&&mins(s.start)<mins(end)))return setError('هالوقت متداخل مع حصة تانية');
  setError('');
  onChange([...segments,{id:Math.random().toString(36).slice(2),label:name,start,end,tone:toneFor(name),...(optional?{optional:true}:{})}]);setOptional(false);
  setStart(end);setEnd('');
 }
 return <div className="timetable-editor">
  <ul>{segments.map(s=><li key={s.id} className={'tone-'+s.tone}><b>{s.label}</b><span>{clock(s.start)} – {clock(s.end)}{s.optional?' · اختيارية':''}</span><button type="button" className="icon-btn" aria-label={'احذف '+s.label} onClick={()=>onChange(segments.filter(x=>x.id!==s.id))}><Trash2 size={16}/></button></li>)}</ul>
  <div className="timetable-add">
   <label className="field"><span>الحصة</span><select value={label} onChange={e=>setLabel(e.target.value)}>{SEGMENT_PRESETS.map(([l])=><option key={l}>{l}</option>)}<option>أخرى</option></select></label>
   {label==='أخرى'&&<label className="field"><span>اسمها</span><input maxLength={30} value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
   <TimeField label="من" value={start} onChange={setStart}/>
   <TimeField label="لـ" value={end} onChange={setEnd}/>
   <label className="timetable-optional-toggle"><input type="checkbox" checked={optional} onChange={e=>setOptional(e.target.checked)}/>حصة اختيارية</label>
   <button type="button" className="btn primary" onClick={add}><Plus size={16}/> زيد الحصة</button>
  </div>
  {error&&<p className="error" role="alert">{error}</p>}
 </div>;
}

/** Time typed as numbers only: hour (1-12), minutes, and AM/PM. No clock dial. Saves as HH:MM. Arabic or Latin digits. */
export function TimeField({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}){
 const parse=(v:string)=>{if(!/^\d{2}:\d{2}$/.test(v))return {h:'',m:'',pm:true};const [H,M]=v.split(':').map(Number);return {h:String(H%12||12),m:String(M).padStart(2,'0'),pm:H>=12}};
 const init=parse(value);
 const [h,setH]=useState(init.h),[m,setM]=useState(init.m),[pm,setPm]=useState(init.pm);
 useEffect(()=>{const p=parse(value);const cur=build(h,m,pm);if(value!==cur){setH(p.h);setM(p.m);setPm(p.pm)}},[value]);
 function build(hh:string,mm:string,isPm:boolean){const H=Number(hh),M=Number(mm===''?'0':mm);if(!hh||!Number.isInteger(H)||H<1||H>12||!Number.isInteger(M)||M<0||M>59)return '';const h24=(H%12)+(isPm?12:0);return String(h24).padStart(2,'0')+':'+String(M).padStart(2,'0')}
 function update(hh:string,mm:string,isPm:boolean){setH(hh);setM(mm);setPm(isPm);onChange(build(hh,mm,isPm))}
 return <fieldset className="time-field"><legend>{label}</legend><div>
  <input type="text" inputMode="numeric" maxLength={2} aria-label={label+': الساعة'} placeholder="الساعة" value={h} onChange={e=>{const v=normalizeMarkInput(e.target.value);if(/^\d{0,2}$/.test(v))update(v,m,pm)}}/>
  <span aria-hidden="true">:</span>
  <input type="text" inputMode="numeric" maxLength={2} aria-label={label+': الدقيقة'} placeholder="٠٠" value={m} onChange={e=>{const v=e.target.value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));if(/^\d{0,2}$/.test(v))update(h,v,pm)}}/>
  <select aria-label={label+': صباحًا أو مساءً'} value={pm?'pm':'am'} onChange={e=>update(h,m,e.target.value==='pm')}><option value="am">ص</option><option value="pm">م</option></select>
 </div></fieldset>;
}
