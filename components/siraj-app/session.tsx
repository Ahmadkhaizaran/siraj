'use client';
import {dateLocale} from '../../lib/i18n';
import {useEffect,useState} from 'react';
import {BookOpenCheck,Gauge,Mic,Lock,Check,UserX,Undo2,Map as MapIcon,ChevronDown} from 'lucide-react';
import EncounterMemoryInput from '../encounter-memory-input';
import type {InitialMemory} from '../../lib/initial-memory';
import {memoryDiff} from '../../lib/memory-updates';
import {SURAHS} from '../../lib/quran';
import {canEvaluateRecitation} from '../../lib/individual-recitation';
import {Sheet,ar,type Row} from './shared';

/** Same rating as the mosque board (three axes 0 to 5, best surah, what was recited, notes, memory map),
 * saved through the same endpoint and actions. Only the look is new. */
const AXES=[['memorization','الحفظ والثبات',BookOpenCheck],['tajweed','أحكام التجويد',Mic],['performance','جودة الأداء',Gauge]] as const;
const clock=(minute:number)=>`${Math.floor(minute/60)%12||12}:${String(minute%60).padStart(2,'0')} ${minute<720?'ص':'م'}`;
const dayLabel=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString(dateLocale(),{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});

async function post(mosque:string,body:Row){
 const r=await fetch('/api/individual-recitation',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,mosque_id:mosque})});
 const d:any=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(d.error||'لم تُحفظ الجلسة، حاول مرة أخرى');
 return d;
}

export function RecitationSession({mosque,role,slot,day,student,data,onClose,onSaved}:{mosque:string;role:string;slot:Row;day:string;student:Row;data:Row;onClose:()=>void;onSaved:(msg:string)=>void}){
 const key=slot.id+':'+day,previous:Row|undefined=data.evaluations?.[key],reply:Row|undefined=data.responses?.[key];
 const manager=role!=='teacher';
 const locked=!!previous?.approved&&!manager;
 const canRate=!!slot.can_evaluate&&student.status!=='inactive'&&canEvaluateRecitation(day,{weekday:slot.weekday,minute:slot.minute},role);
 const [scores,setScores]=useState<Record<string,number>>(()=>{const s={...(previous?.scores||{})};if(s.memorization==null&&s.retention!=null)s.memorization=s.retention;delete s.retention;return s});
 const [notes,setNotes]=useState(previous?.notes||''),[recited,setRecited]=useState(previous?.recited||''),[best,setBest]=useState<number>(previous?.best_surah||0);
 const [baseline,setBaseline]=useState<(InitialMemory[number]&{revision:number})[]|null>(null),[memory,setMemory]=useState<InitialMemory>([]);
 const [loadError,setLoadError]=useState(''),[memoryError,setMemoryError]=useState(''),[attempt,setAttempt]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirmApprove,setConfirmApprove]=useState(false),[mapOpen,setMapOpen]=useState(false);

 useEffect(()=>{if(!canRate)return;let live=true;
  fetch('/api/individual-recitation?'+new URLSearchParams({mosque,slot:slot.id}),{credentials:'same-origin',cache:'no-store'})
   .then(async r=>{const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر تحميل خريطة الحفظ');if(d.student_id!==slot.student_id)throw Error('تغيّر الطالب في هذا الموعد، أغلق النافذة وافتحها من جديد');if(live){setBaseline(d.memory);setMemory(d.memory)}})
   .catch(e=>{if(live)setLoadError((e as Error).message)});
  return()=>{live=false}},[mosque,slot.id,slot.student_id,canRate,attempt]);

 const rated=Object.keys(scores).length>0;
 const total=AXES.reduce((n,[k])=>n+(scores[k]??0),0);
 function setScore(k:string,v:number){setScores(s=>{const n={...s};if(n[k]===v)delete n[k];else n[k]=v;return n});setConfirmApprove(false)}
 async function run(body:Row,msg:string){setBusy(true);setError('');try{await post(mosque,body);onSaved(msg);return true}catch(e){setError((e as Error).message);return false}finally{setBusy(false)}}
 async function save(approve:boolean){
  if(locked||busy||!baseline||memoryError||!rated)return;
  if(approve&&!confirmApprove){setConfirmApprove(true);return}
  if(await run({action:'evaluate',id:slot.id,student_id:slot.student_id,day,scores,notes,recited,best_surah:best||null,memory_updates:memoryDiff(baseline,memory),approve},approve?'اعتمدت التقييم':'حُفظت الجلسة'))onClose();
 }

 const status=previous?.no_show?(previous.confirmed?'أكّد ولم يحضر':'لم يحضر'):previous?.approved?'معتمد':previous?'مقيّم':reply?.status==='excused'?'معتذر':reply?.status==='confirmed'?'أكّد الحضور':'لم يردّ بعد';
 const tone=previous?.no_show||reply?.status==='excused'?'warn':previous?'ok':'';

 return <Sheet title="جلسة تسميع" onClose={onClose} full>
  <div className="sj-session">
   <section className="sj-hero sj-session-head">
    <span className="sj-hero-rays" aria-hidden="true"/>
    <div className="sj-session-id"><span className="sj-session-avatar">{(student.name||'ط').trim()[0]}</span><div><h2>{student.name?.trim()||'طالب'}</h2><small>{dayLabel(day)} · <bdi>{clock(slot.minute)}</bdi>{student.student_number?<> · <bdi>SRG-{student.student_number}</bdi></>:null}</small></div></div>
    <span className={'sj-session-status '+tone}>{previous?.approved&&<Lock size={13}/>}{status}</span>
    {reply?.status==='excused'&&reply.reason&&manager&&<p className="sj-session-reason">السبب: {reply.reason}</p>}
   </section>

   {previous?.no_show?<section className="sj-glass sj-card sj-session-noshow">
    <UserX size={26}/><p>سُجّلت هذه الجلسة غيابًا للطالب.</p>
    {canRate&&<button type="button" className="sj-btn ghost" disabled={busy} onClick={()=>run({action:'undo_no_show',id:slot.id,day},'أُعيدت جلسةً عادية')}><Undo2 size={16}/>تراجع</button>}
   </section>
   :!canRate?<section className="sj-glass sj-card sj-session-wait"><p>{!slot.can_evaluate?'هذا الطالب غير مسند إليك، فلا يمكنك تقييمه من هنا.':'يمكنك تقييم هذه الجلسة عند بدء موعدها.'}</p>{previous&&<SummaryView ev={previous}/>}</section>
   :<>
    {locked&&<p className="sj-session-lock"><Lock size={15}/>هذا التقييم معتمد نهائيًا، وتعديله من صلاحية الإدارة.</p>}
    <fieldset className="sj-session-form" disabled={locked||busy}>
     <section className="sj-glass sj-card">
      <div className="sj-card-head"><h3>التقييم</h3><span className="sj-session-total"><b>{ar(total)}</b>/15</span></div>
      {AXES.map(([k,label,Icon])=><div className="sj-axis" key={k}>
       <div className="sj-axis-label"><span className="sj-icon-mini"><Icon size={16}/></span><b>{label}</b><small>{scores[k]==null?'لم يُقيَّم':ar(scores[k])+' من 5'}</small></div>
       <div className="sj-axis-dots" role="radiogroup" aria-label={label}>{[0,1,2,3,4,5].map(n=><button type="button" key={n} role="radio" aria-checked={scores[k]===n} aria-label={n+' من 5'} className={scores[k]!=null&&n<=scores[k]?'on':''} onClick={()=>setScore(k,n)}>{n}</button>)}</div>
      </div>)}
     </section>
     <section className="sj-glass sj-card sj-session-fields">
      <label><span>ما الذي سمّعه</span><div className="glass-input"><input maxLength={500} value={recited} onChange={e=>setRecited(e.target.value)} placeholder="مثلًا: البقرة من 1 إلى 10"/></div></label>
      <label><span>أحسن أداء في سورة <small>(اختياري)</small></span><div className="glass-input sj-select"><select value={best} onChange={e=>setBest(Number(e.target.value))}><option value={0}>اختر السورة</option>{SURAHS.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><ChevronDown size={16}/></div></label>
      <label><span>ملاحظات المعلّم</span><textarea className="sj-textarea" maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="تظهر للطالب مع التقييم"/></label>
     </section>
     <section className="sj-glass sj-card sj-session-map">
      <button type="button" className="sj-session-map-toggle" aria-expanded={mapOpen} onClick={()=>setMapOpen(o=>!o)}><span className="sj-icon-mini"><MapIcon size={16}/></span><b>خريطة الحفظ</b><small>{mapOpen?'إغلاق':'إذا حفظ شيئًا جديدًا'}</small><ChevronDown size={16} className={mapOpen?'up':''}/></button>
      {baseline?<div hidden={!mapOpen}><EncounterMemoryInput value={memory} baseline={baseline} onChange={setMemory} disabled={locked||busy} onValidityChange={setMemoryError}/></div>
       :loadError?<div className="sj-session-err"><p role="alert">{loadError}</p><button type="button" className="sj-btn ghost" onClick={()=>{setLoadError('');setAttempt(n=>n+1)}}>حاول مرة أخرى</button></div>
       :<p className="sj-muted" role="status">جارٍ تحميل خريطة الحفظ…</p>}
      {memoryError&&<p className="sj-muted" role="status">{memoryError}</p>}
     </section>
    </fieldset>
    {error&&<p className="sj-session-error" role="alert">{error}</p>}
    {!locked&&<div className="sj-session-actions">
     <button type="button" className="sj-btn wide" disabled={busy||!baseline||!!memoryError||!rated} onClick={()=>save(false)}><Check size={17}/>{previous?'احفظ التعديل':'احفظ الجلسة'}</button>
     <button type="button" className={'sj-btn ghost wide'+(confirmApprove?' confirm':'')} disabled={busy||!baseline||!!memoryError||!rated} onClick={()=>save(true)}><Lock size={16}/>{confirmApprove?'للتأكيد: لا يستطيع المعلّم التعديل بعد الاعتماد':'اعتماد نهائي'}</button>
     {!previous&&reply?.status!=='excused'&&<button type="button" className="sj-btn danger wide" disabled={busy} onClick={()=>run({action:'no_show',id:slot.id,day},'سجّلتَ أنه لم يحضر').then(ok=>{if(ok)onClose()})}><UserX size={16}/>ما حضر</button>}
     {!rated&&<p className="sj-muted center">قيّم محورًا واحدًا على الأقل لتحفظ.</p>}
    </div>}
   </>}
  </div>
 </Sheet>;
}

function SummaryView({ev}:{ev:Row}){
 const s=ev.scores||{};
 return <ul className="sj-session-summary">{AXES.map(([k,label])=><li key={k}><span>{label}</span><b>{s[k]??(k==='memorization'?s.retention:undefined)??'—'}</b></li>)}{ev.recited&&<li><span>سمّع</span><b>{ev.recited}</b></li>}</ul>;
}
