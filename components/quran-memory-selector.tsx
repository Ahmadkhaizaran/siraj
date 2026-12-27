'use client';

import {useEffect,useId,useRef,useState} from 'react';
import {Search} from 'lucide-react';
import {INITIAL_JUZ,selectionCount,toggleInitialMemory,type InitialMemory} from '../lib/initial-memory';
import {normalizeMarkInput} from '../lib/mark-input';
import {rangeCount,SURAHS} from '../lib/quran';

const normalizeSearch=(value:string)=>normalizeMarkInput(value).normalize('NFKC')
 .replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').trim();

export default function QuranMemorySelector({value,onChange,readOnly=false,disabled=false,baseline,onValidityChange}:{value:InitialMemory;onChange:(value:InitialMemory)=>void;readOnly?:boolean;disabled?:boolean;baseline?:InitialMemory;onValidityChange?:(message:string)=>void}){
 const id=useId();
 const [query,setQuery]=useState(''),[part,setPart]=useState(0),[selected,setSelected]=useState(0);
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[error,setError]=useState('');
 const editor=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(selected)editor.current?.focus()},[selected]);
 const surah=SURAHS[selected-1];
 const current=value.find(entry=>entry.surah===selected)?.ranges||[];
 const prior=baseline?.find(entry=>entry.surah===selected);
 const hasNewVerses=!!baseline&&rangeCount(current)>rangeCount(prior?.ranges||[]);
 const partData=INITIAL_JUZ[part-1];
 const stats=partData&&selectionCount(value,partData.segments);
 const search=normalizeSearch(query).replace(/^سورة\s+/, '');
 const visible=SURAHS.filter(item=>search
  ? normalizeSearch(item.name).includes(search)||String(item.id)===search
  : !partData||partData.segments.some(segment=>segment.surah===item.id));

 function updateValidity(message:string){
  setError('');
  onValidityChange?.(message);
 }
 function choose(surahId:number){
  setSelected(surahId);setFrom('');setTo('');updateValidity('');
 }
 function editRange(start:string,end:string){
  setFrom(start);setTo(end);updateValidity(start||end?'اضغط «إضافة نطاق الآيات» لاعتماد النطاق، أو ألغِ إدخاله.':'');
 }
 function applyRange(){
  const first=normalizeMarkInput(from).trim(),last=normalizeMarkInput(to||from).trim();
  const start=/^\d+$/.test(first)?Number(first):0,end=/^\d+$/.test(last)?Number(last):0;
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>surah.count){
   const message='أدخل نطاقًا صحيحًا من ١ إلى '+surah.count;
   setError(message);onValidityChange?.(message);return;
  }
  onChange(toggleInitialMemory(value,[{surah:selected,from:start,to:end}],true));
  editRange('','');
 }

 return <section className={"quran-memory-map"+(readOnly?" is-ornate":"")} aria-labelledby={id} dir="rtl">
  <h4 id={id}>خريطة الحفظ</h4>

  <div className="quran-map-controls">
   <label className="field"><span><Search size={15} aria-hidden="true"/> البحث عن سورة</span><input type="search" aria-label="البحث عن سورة" value={query} onChange={e=>setQuery(e.target.value)} placeholder="اسم السورة أو رقمها"/></label>

  </div>
  {partData&&!search&&!readOnly&&<label className="check-line"><input type="checkbox" checked={stats.selected===stats.total} disabled={disabled||(baseline&&stats.selected===stats.total)} onChange={e=>onChange(toggleInitialMemory(value,partData.segments,e.target.checked))}/>حفظ الجزء كاملًا</label>}
  {!search&&!part&&<div className="quran-map-grid quran-juz-grid">{INITIAL_JUZ.map(j=>{const s=selectionCount(value,j.segments);const st=s.selected===s.total?'full':s.selected?'partial':'empty';return <button type="button" className="quran-map-tile quran-juz-tile" key={j.number} data-state={st} disabled={disabled} aria-label={'الجزء '+j.number+(s.selected===s.total?'، محفوظ':'')} onClick={()=>{setPart(j.number);choose(0)}}><strong>{j.number}</strong><span>الجزء</span>{j.number===30&&<small>عمّ</small>}</button>})}</div>}
  {(search||part>0)&&<>{!search&&<div className="quran-juz-head"><button type="button" className="text-button" onClick={()=>{setPart(0);choose(0)}}>‹ كل الأجزاء</button><strong>الجزء {part}</strong></div>}
  <div className="quran-map-grid">{visible.map(item=>{
   const count=rangeCount(value.find(entry=>entry.surah===item.id)?.ranges||[]);
   const state=count===item.count?'full':count?'partial':'empty';
   return <button type="button" className="quran-map-tile" key={item.id} data-state={state} disabled={disabled} aria-pressed={selected===item.id} aria-label={item.name+'، '+count+' من '+item.count+' آية'} onClick={()=>choose(selected===item.id?0:item.id)}>{readOnly?<><i className="quran-ornate-rosette" aria-hidden="true">{item.id}</i><span className="quran-ornate-name">سورة {item.name}</span></>:<><strong>{item.id}</strong><span>{item.name}</span></>}{state==='partial'&&<small>{count} / {item.count}</small>}</button>;
  })}</div>
  {!visible.length&&<p role="status">لا توجد سورة مطابقة.</p>}</>}
  {surah&&<div className="quran-map-editor" tabIndex={-1} ref={editor} aria-label={'حفظ سورة '+surah.name}>
   <div className="quran-map-editor-heading"><strong>سورة {surah.name}</strong><button type="button" className="text-button" disabled={disabled} onClick={()=>choose(0)}>إغلاق تفاصيل السورة</button></div>
   <p>{rangeCount(current)} من {surah.count} آية</p>
   {current.length>0&&<ul className="quran-map-ranges">{current.map(([a,b])=><li key={a}>{a===b?'الآية '+a:'الآيات '+a+'–'+b}{!readOnly&&!baseline&&<button type="button" className="text-button" disabled={disabled} onClick={()=>onChange(toggleInitialMemory(value,[{surah:selected,from:a,to:b}],false))}>إزالة</button>}</li>)}</ul>}
   {!readOnly&&<>
    <div className="staff-account-actions"><button type="button" className="btn primary" disabled={disabled||rangeCount(current)===surah.count} onClick={()=>{onChange(toggleInitialMemory(value,[{surah:selected,from:1,to:surah.count}],true));editRange('','')}}>حفظ السورة كاملة</button>{hasNewVerses&&<button type="button" className="text-button" disabled={disabled} onClick={()=>{onChange([...value.filter(entry=>entry.surah!==selected),...(prior?[prior]:[])]);editRange('','')}}>التراجع عن تعديل هذه السورة</button>}</div>
    <div className="quran-map-controls">
     <label className="field"><span>من آية</span><input inputMode="numeric" disabled={disabled} value={from} onChange={e=>editRange(e.target.value,to)}/></label>
     <label className="field"><span>إلى آية (اختياري)</span><input inputMode="numeric" disabled={disabled} value={to} onChange={e=>editRange(from,e.target.value)}/></label>
    </div>
    <div className="staff-account-actions"><button type="button" className="btn secondary" disabled={disabled||!from} onClick={applyRange}>إضافة نطاق الآيات</button>{(from||to)&&<button type="button" className="text-button" disabled={disabled} onClick={()=>editRange('','')}>إلغاء إدخال النطاق</button>}</div>
    {error&&<p className="error" role="alert">{error}</p>}
   </>}
  </div>}
 </section>
}
