'use client';

import {useEffect,useState,type FormEvent} from 'react';
import {fetchWithDeadline} from '../lib/client-request';
import type {InitialMemory} from '../lib/initial-memory';
import {memoryDiff,type MemoryUpdate} from '../lib/memory-updates';
import {SURAHS} from '../lib/quran';
import EncounterMemoryInput from './encounter-memory-input';

const axes=[['memorization','الحفظ والثبات'],['tajweed','أحكام التجويد'],['performance','جودة الأداء']] as const;
type Evaluation={scores?:Record<string,number>;notes?:string;recited?:string;best_surah?:number;approved?:boolean};
type Draft={scores:Record<string,number>;notes:string;recited:string;best_surah:number|null;memory_updates:MemoryUpdate[];approve?:boolean};

export default function IndividualRecitationEvaluation({mosque,slot,studentId,student,previous,busy,onSave,onClose,canUnlock=false}:{mosque:string;slot:string;studentId:string;student:string;previous?:Evaluation;busy:boolean;canUnlock?:boolean;onSave:(draft:Draft)=>Promise<boolean>;onClose:()=>void}){
 const [baseline,setBaseline]=useState<(InitialMemory[number]&{revision:number})[]|null>(null);
 const [memory,setMemory]=useState<InitialMemory>([]);
 const [loadError,setLoadError]=useState(''),[memoryError,setMemoryError]=useState(''),[attempt,setAttempt]=useState(0);
 const [scores,setScores]=useState<Record<string,number>>(()=>({...previous?.scores}));
 const [notes,setNotes]=useState(previous?.notes||''),[recited,setRecited]=useState(previous?.recited||''),[bestSurah,setBestSurah]=useState(previous?.best_surah||0);

 useEffect(()=>{
  let active=true;
  fetchWithDeadline('/api/individual-recitation?'+new URLSearchParams({mosque,slot}),{cache:'no-store'})
   .then(async response=>{
    const result=await response.json() as {error?:string;student_id:string;memory:(InitialMemory[number]&{revision:number})[]};
    if(!response.ok)throw Error(result.error||'تعذّر تحميل خريطة الحفظ');
    if(result.student_id!==studentId)throw Error('تغيّر الطالب المسند إلى الموعد. حدّث الجدول.');
    if(active){setBaseline(result.memory);setMemory(result.memory)}
   })
   .catch(error=>{if(active)setLoadError(error.message)});
  return()=>{active=false};
 },[mosque,slot,studentId,attempt]);

 function changeScore(key:string,value:string){
  setScores(current=>{
   const next={...current};
   if(key==='memorization')delete next.retention;
   if(value==='')delete next[key];
   else next[key]=Number(value);
   return next;
  });
 }
 const locked=!!previous?.approved&&!canUnlock;
 const [approve,setApprove]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(locked||busy||!baseline||memoryError||!Object.keys(scores).length)return;
  if(approve&&!window.confirm('بعد الاعتماد النهائي لا يمكن للمعلّم تعديل التقييم، ويصبح التعديل من صلاحيات الإدارة. هل تريد المتابعة؟'))return;
  if(await onSave({scores,notes,recited,best_surah:bestSurah||null,memory_updates:memoryDiff(baseline,memory),approve}))onClose();
 }

 return <form className="recitation-score-form modal-form" onSubmit={submit}>
  <h4>تقييم {student}</h4>
  {previous?.approved&&<p className="info-strip approved-strip" role="status">🔒 هذا التقييم معتمد نهائيًا.{canUnlock?' يمكنك تعديله بصفتك من الإدارة.':' تعديله من صلاحيات الإدارة.'}</p>}
  <fieldset className="eval-fieldset" disabled={locked}>
  <div className="form-row">{axes.map(([key,label])=><label className="field" key={key}><span>{label}</span>
   <select disabled={busy} value={scores[key]??(key==='memorization'?scores.retention:undefined)??''} onChange={e=>changeScore(key,e.target.value)}>
    <option value="">غير مقيّم</option>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n} / ٥</option>)}
   </select></label>)}</div>
  <label className="field"><span>أفضل أداء في سورة (اختياري)</span><select disabled={busy} value={bestSurah} onChange={e=>setBestSurah(Number(e.target.value))}><option value={0}>اختر السورة</option>{SURAHS.map(surah=><option key={surah.id} value={surah.id}>{surah.name}</option>)}</select></label>
  <label className="field"><span>ما تم تسميعه (اختياري)</span><input disabled={busy} maxLength={500} value={recited} onChange={e=>setRecited(e.target.value)} placeholder="سورة البقرة، الآيات ١–١٠"/></label>
  <label className="field"><span>ملاحظات المعلم</span><textarea disabled={busy} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
  {baseline?<EncounterMemoryInput value={memory} baseline={baseline} onChange={setMemory} disabled={busy} onValidityChange={setMemoryError}/>
   :loadError?<div><p className="error" role="alert">{loadError}</p><button className="btn secondary" type="button" onClick={()=>{setLoadError('');setAttempt(n=>n+1)}}>إعادة التحميل</button></div>
   :<p role="status">جارٍ تحميل خريطة الحفظ…</p>}
  {memoryError&&<p role="status">{memoryError}</p>}
  </fieldset>
  <div className="staff-account-actions">
   {!locked&&<><button className="btn primary" type="submit" onClick={()=>setApprove(false)} disabled={busy||!baseline||!!memoryError||!Object.keys(scores).length}>حفظ مع إمكانية التعديل</button>
   <button className="btn secondary" type="submit" onClick={()=>setApprove(true)} disabled={busy||!baseline||!!memoryError||!Object.keys(scores).length}>اعتماد نهائي</button></>}
   <button className="btn secondary" type="button" disabled={busy} onClick={onClose}>إلغاء</button>
  </div>
 </form>;
}
