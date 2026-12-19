'use client';
import {useMemo,useRef,useState} from 'react';
import {X,Upload,Download,ClipboardPaste,CheckCircle2,AlertCircle} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {readFile,readDelimited,findColumns,readDate,westernDigits,templateCsv,type Table,type Field} from '../lib/sheet-import';

type Row=Record<string,any>;
type Planned={line:number;body:Row;name:string;english:string;circle:string;problem:string;warning:string};
type Done={name:string;username?:string;password?:string;error?:string};
const MAX=300;
const norm=(s:string)=>s.normalize('NFKC').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut'}).format(new Date());
const ENGLISH=/^[A-Za-z][A-Za-z .'-]{1,119}$/;

function plan(table:Table,circles:{id:string;name:string}[],existing:string[]):{rows:Planned[];error:string}{
 const {header,columns}=findColumns(table);
 if(header<0||columns.name===undefined)return {rows:[],error:'ما لقينا عمود «اسم الطالب». استعمل النموذج أو خلّي أول صف فيه عناوين الأعمدة.'};
 if(columns.english_name===undefined)return {rows:[],error:'ما لقينا عمود «الاسم بالإنجليزي». سراج بيعمل اسم الدخول من هالاسم، فلازم يكون موجود.'};
 const known=new Set(existing.map(norm)),seen=new Set<string>();
 const get=(r:string[],f:Field)=>columns[f]===undefined?'':(r[columns[f]!]||'').trim();
 const rows=table.slice(header+1).filter(r=>r.some(c=>c&&c.trim())).slice(0,MAX).map((r,i):Planned=>{
  const name=get(r,'name'),english=get(r,'english_name').replace(/\s+/g,' '),ageText=westernDigits(get(r,'age')),circleName=get(r,'circle'),joined=get(r,'joined_on');
  let problem='',warning='';
  if(!name)problem='الاسم فاضي';
  else if(name.length>150)problem='الاسم طويل كتير';
  else if(!ENGLISH.test(english))problem=english?'الاسم بالإنجليزي لازم يكون بأحرف إنجليزية بس':'الاسم بالإنجليزي فاضي';
  const age=ageText===''?null:Number(ageText);
  if(!problem&&age!==null&&(!Number.isInteger(age)||age<3||age>100))problem='العمر لازم يكون بين 3 و100';
  const circle=circleName?circles.find(c=>norm(c.name)===norm(circleName)):undefined;
  if(circleName&&!circle)warning='الحلقة «'+circleName+'» مش موجودة، رح ينضاف بلا حلقة';
  const joinedOn=joined?readDate(joined):null;
  if(joined&&!joinedOn)warning=(warning?warning+' · ':'')+'تاريخ الانضمام مش مفهوم، رح ينحط تاريخ اليوم';
  if(!problem&&known.has(norm(name)))problem='في طالب بنفس الاسم بالمسجد';
  if(!problem&&seen.has(norm(name)))problem='الاسم مكرّر بالملف';
  if(name)seen.add(norm(name));
  return {line:header+2+i,name,english,circle:circle?.name||'',problem,warning,body:{name,english_name:english,age:age===null?'':age,contact:westernDigits(get(r,'contact')).slice(0,60),nationality:get(r,'nationality').slice(0,80),quran_level:get(r,'quran_level').slice(0,120),notes:get(r,'notes').slice(0,2000),circle_id:circle?.id||null,joined_on:joinedOn||today(),status:'active',contact_mode:'parent'}};
 });
 const extra=table.slice(header+1).filter(r=>r.some(c=>c&&c.trim())).length-MAX;
 return {rows,error:extra>0?'الملف فيه أكتر من '+MAX+' طالب. رح نقرا أول '+MAX+' بس، وبتقدر تستورد الباقي بعدين.':''};
}

/** Adds many students at once from Excel, CSV or rows pasted from Excel. Main supervisor only (the server checks too). */
export default function StudentImport({mosqueId,circles,existing,onClose,onDone}:{mosqueId:string;circles:{id:string;name:string}[];existing:string[];onClose:()=>void;onDone:()=>Promise<void>|void}){
 const [rows,setRows]=useState<Planned[]|null>(null),[note,setNote]=useState(''),[error,setError]=useState(''),[paste,setPaste]=useState(''),[pasting,setPasting]=useState(false);
 const [running,setRunning]=useState(false),[done,setDone]=useState<Done[]>([]),[finished,setFinished]=useState(false);
 const stop=useRef(false);
 const ready=useMemo(()=>(rows||[]).filter(r=>!r.problem),[rows]);
 function load(table:Table){const p=plan(table,circles,existing);setRows(p.rows.length?p.rows:null);setError(p.rows.length?'':p.error||'ما لقينا ولا طالب بالملف');setNote(p.rows.length?p.error:'');}
 async function pick(file?:File){if(!file)return;setError('');try{load(await readFile(file))}catch(e){setError((e as Error).message)}}
 function download(name:string,content:string){const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 async function run(){
  if(!ready.length||!window.confirm('رح ينضاف '+ready.length+' طالب لهالمسجد، ولكل واحد بينعمل حساب دخول. نكمّل؟'))return;
  stop.current=false;setRunning(true);setDone([]);
  const out:Done[]=[];
  for(const r of ready){
   if(stop.current)break;
   try{
    const res=await fetchWithDeadline('/api/students',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...r.body,mosque_id:mosqueId}),credentials:'same-origin',cache:'no-store'},30000);
    const d:any=await res.json();if(!res.ok)throw Error(d.error||'ما انضاف');
    out.push({name:r.name,username:d.credentials?.username,password:d.credentials?.password});
   }catch(e){out.push({name:r.name,error:(e as Error).message})}
   setDone([...out]);
  }
  setRunning(false);setFinished(true);await onDone();
 }
 const added=done.filter(d=>!d.error),failed=done.filter(d=>d.error);
 function exportAccounts(){const q=(v:unknown)=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';download('siraj-student-accounts.csv','\ufeff'+[['اسم الطالب','اسم الدخول','كلمة السر'],...added.map(d=>[d.name,d.username,d.password])].map(r=>r.map(q).join(',')).join('\r\n'))}
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!running)onClose()}}><section className="modal" role="dialog" aria-modal="true" aria-label="استيراد طلاب من Excel" style={{maxWidth:760,width:'100%'}}>
  <header><h2>استيراد طلاب من Excel</h2><button className="icon-btn" aria-label="إغلاق" disabled={running} onClick={onClose}><X size={20}/></button></header>
  <div className="modal-form">
   {!rows&&!finished&&<>
    <p className="muted">نزّل النموذج، عبّيه بـ Excel، وارجع ارفعه هون. أو انسخ الجدول من Excel والصقه. الملف بينقرا على جهازك وما بيترفع لمكان.</p>
    <div className="toolbar" style={{flexWrap:'wrap',gap:8}}>
     <button type="button" className="btn secondary" onClick={()=>download('siraj-students-template.csv',templateCsv(circles.map(c=>c.name)))}><Download size={16}/>نزّل النموذج</button>
     <label className="btn primary upload-btn"><Upload size={16}/>ارفع ملف Excel أو CSV<input type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/></label>
     <button type="button" className="btn secondary" onClick={()=>setPasting(p=>!p)}><ClipboardPaste size={16}/>الصق من Excel</button>
    </div>
    {pasting&&<label className="field"><span>الصق الجدول مع صف العناوين</span><textarea rows={6} dir="auto" value={paste} onChange={e=>setPaste(e.target.value)}/><button type="button" className="btn primary" disabled={!paste.trim()} onClick={()=>{setError('');load(readDelimited(paste))}}>اقرأ الجدول</button></label>}
    <p className="muted" style={{fontSize:13}}>الأعمدة المطلوبة: اسم الطالب، الاسم بالإنجليزي. الباقي اختياري: العمر، رقم التواصل، الجنسية، الحلقة، مستوى القرآن، تاريخ الانضمام، ملاحظات.</p>
   </>}
   {rows&&!finished&&<>
    <p><strong>{ready.length}</strong> جاهز للإضافة{rows.length-ready.length>0&&<> · <strong>{rows.length-ready.length}</strong> بحاجة تصحيح (ما رح ينضافوا)</>}</p>
    {note&&<p className="muted">{note}</p>}
    <div className="table-wrap" style={{maxHeight:320,overflow:'auto'}}><table><thead><tr><th>صف</th><th>الطالب</th><th>بالإنجليزي</th><th>الحلقة</th><th>الحالة</th></tr></thead><tbody>
     {rows.map(r=><tr key={r.line}><td>{r.line}</td><td>{r.name||'—'}</td><td dir="ltr">{r.english||'—'}</td><td>{r.circle||'—'}</td><td>{r.problem?<span className="error"><AlertCircle size={14}/> {r.problem}</span>:r.warning?<span className="muted">{r.warning}</span>:<span><CheckCircle2 size={14}/> جاهز</span>}</td></tr>)}
    </tbody></table></div>
    {running&&<p role="status">عم نضيف… {done.length} من {ready.length}<progress max={ready.length} value={done.length} style={{width:'100%'}}/></p>}
   </>}
   {finished&&<>
    <p role="status"><strong>انضاف {added.length} طالب</strong>{failed.length>0&&<> · ما انضاف {failed.length}</>}.</p>
    {added.length>0&&<><p className="muted">الملف فيه أسماء الدخول وكلمات السر. احفظه بمكان آمن، وبتلاقي كل حساب كمان بملف الطالب.</p><button type="button" className="btn primary" onClick={exportAccounts}><Download size={16}/>نزّل الحسابات</button></>}
    {failed.length>0&&<ul>{failed.map((d,i)=><li key={i}>{d.name}: {d.error}</li>)}</ul>}
   </>}
   {error&&<p className="error" role="alert">{error}</p>}
   <footer className="modal-footer">
    {!finished&&rows&&!running&&<button type="button" className="btn secondary" onClick={()=>{setRows(null);setNote('')}}>اختار ملف تاني</button>}
    {running&&<button type="button" className="btn secondary" onClick={()=>{stop.current=true}}>وقّف</button>}
    {!finished&&rows&&<button type="button" className="btn primary" disabled={running||!ready.length} onClick={run}>{running?'عم نضيف…':'أضف '+ready.length+' طالب'}</button>}
    {(finished||!rows)&&<button type="button" className="btn secondary" disabled={running} onClick={onClose}>سكّر</button>}
   </footer>
  </div>
 </section></div>;
}
