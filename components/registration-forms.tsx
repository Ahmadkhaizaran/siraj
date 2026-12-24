'use client';
import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {FolderOpen,GraduationCap,Printer,RotateCcw,Save,Search,Trash2,UserRoundPlus} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';

type Kind='student'|'teacher';
type Saved={id:string;kind:Kind;values:Record<string,string>;created_at:string;updated_at:string;version:string};
async function request(path:string,body?:any){const r=await fetchWithDeadline('/api/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const d:any=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'تعذّر الطلب'),{status:r.status});return d}
const stampText=(iso:string)=>{try{return new Intl.DateTimeFormat('ar-LB',{timeZone:'Asia/Beirut',day:'numeric',month:'long',year:'numeric'}).format(new Date(iso))}catch{return ''}};

export type Field={key:string;label:string;type?:'text'|'date'|'tel'|'email'|'latin'|'textarea'|'choice'|'multi';options?:string[];wide?:boolean;showIf?:{key:string;in:string[]}};
export type Section={title:string;fields:Field[];note?:string;internal?:boolean};
/** A follow-up field only shows once the answer it depends on is picked. */
export const fieldShown=(f:Field,values:Record<string,string>)=>!f.showIf||f.showIf.in.some(v=>(values[f.showIf!.key]||'').split('،').includes(v));

const NATIONALITY=['لبنانية','فلسطينية','سورية'];
const STUDY=['شرعية','أكاديمية'];
const YESNO=['نعم','لا'];
const TAJWEED=['تيسير الأحكام','تحفة الأطفال','المقدمة الجزرية','غير ذلك'];

// Same questions and order as Ahmad's student registration PDF (Dec 24), plus English name and email for the account.
export const STUDENT_FORM:Section[]=[
 {title:'المعلومات الشخصية',fields:[{key:'name',label:'الاسم الثلاثي',wide:true},{key:'english_name',label:'الاسم بالأحرف الإنكليزية',type:'latin'},{key:'birth',label:'تاريخ الولادة',type:'date'},{key:'nationality',label:'الجنسية',type:'choice',options:NATIONALITY},{key:'address',label:'عنوان السكن',wide:true},{key:'phone',label:'رقم الهاتف',type:'tel'},{key:'email',label:'الإيميل',type:'email'}]},
 {title:'المعلومات الدراسية',fields:[{key:'study_kind',label:'نوع الدراسة',type:'choice',options:STUDY},{key:'level',label:'المستوى التعليمي'},{key:'school',label:'اسم المدرسة أو الجامعة (الاختصاص)',wide:true}]},
 {title:'الالتحاق بالمراكز',fields:[{key:'joined',label:'هل التحق بأحد المراكز؟',type:'choice',options:YESNO},{key:'centre',label:'اسم المركز',showIf:{key:'joined',in:['نعم']}},{key:'reciter',label:'اسم المقرئ أو المقرئة',showIf:{key:'joined',in:['نعم']}},{key:'memorised',label:'مقدار الحفظ'},{key:'studied_tajweed',label:'هل درس أحكام التجويد سابقًا؟',type:'choice',options:YESNO},{key:'tajweed_level',label:'شو المستوى اللي درسه؟',type:'choice',options:TAJWEED,showIf:{key:'studied_tajweed',in:['نعم']}},{key:'tajweed_other',label:'مستوى تاني',showIf:{key:'tajweed_level',in:['غير ذلك']}}]},
 {title:'الدورات الأخرى',fields:[{key:'courses_any',label:'هل بيتابع دورات أخرى؟',type:'choice',options:YESNO},{key:'courses',label:'نوع الدورة',showIf:{key:'courses_any',in:['نعم']}},{key:'courses_centre',label:'اسم المركز',showIf:{key:'courses_any',in:['نعم']}}]},
 {title:'المهارات',fields:[{key:'skills',label:'شو المهارات اللي عنده؟',type:'textarea',wide:true}]},
 {title:'المتابعة',fields:[{key:'follower',label:'مين رح يتابعه بعد التسجيل؟',type:'choice',options:['الأب','الأم','غير ذلك']},{key:'follower_other',label:'مين؟',showIf:{key:'follower',in:['غير ذلك']}},{key:'follower_name',label:'اسم المتابع'},{key:'follower_education',label:'المستوى التعليمي للمتابع'},{key:'follower_knows',label:'هل بيعرف المتابع أحكام التجويد؟',type:'choice',options:YESNO},{key:'follower_studies',label:'هل بيدرس المتابع التجويد بأحد المراكز؟',type:'choice',options:YESNO},{key:'follower_centre',label:'اسم المركز',showIf:{key:'follower_studies',in:['نعم']}},{key:'follower_reciter',label:'اسم المقرئ أو المقرئة',showIf:{key:'follower_studies',in:['نعم']}},{key:'follower_level',label:'شو المستوى اللي درسه المتابع بالتجويد؟',type:'choice',options:TAJWEED},{key:'follower_level_other',label:'مستوى تاني',showIf:{key:'follower_level',in:['غير ذلك']}}]},
 {title:'التواصل',fields:[{key:'contact_mode',label:'التواصل بيكون مع',type:'choice',options:['الطالب','الأهل']},{key:'emergency',label:'رقم بديل للأهل للطوارئ',type:'tel'},{key:'father_work',label:'مكان عمل الوالد',wide:true}]},
];

// Same questions and order as Ahmad's teacher recruitment PDF (Dec 24), plus English name, email and form of address for the account.
export const TEACHER_FORM:Section[]=[
 {title:'المعلومات الشخصية',fields:[{key:'name',label:'الاسم الثلاثي',wide:true},{key:'english_name',label:'الاسم بالأحرف الإنكليزية',type:'latin'},{key:'gender',label:'المخاطبة',type:'choice',options:['معلّمة','معلّم']},{key:'birth',label:'تاريخ الولادة',type:'date'},{key:'nationality',label:'الجنسية',type:'choice',options:[...NATIONALITY,'أخرى']},{key:'nationality_other',label:'شو الجنسية؟',showIf:{key:'nationality',in:['أخرى']}},{key:'address',label:'عنوان السكن',wide:true},{key:'phone',label:'رقم الهاتف',type:'tel'},{key:'email',label:'الإيميل',type:'email'}]},
 {title:'المعلومات الدراسية',fields:[{key:'study_kind',label:'نوع الدراسة',type:'choice',options:STUDY},{key:'level',label:'المستوى التعليمي'},{key:'school',label:'اسم المدرسة أو الجامعة (الاختصاص)',wide:true}]},
 {title:'الالتحاق بالمراكز',fields:[{key:'centre',label:'المركز اللي درست فيه التجويد'},{key:'reciter',label:'اسم المقرئ أو المقرئة'},{key:'memorised',label:'مقدار الحفظ'},{key:'has_ijaza',label:'هل معك إجازة؟',type:'choice',options:YESNO},{key:'ijaza_from',label:'على إيد مين أُجزت؟',showIf:{key:'has_ijaza',in:['نعم']}},{key:'ijaza_where',label:'بأي مركز أُجزت؟',showIf:{key:'has_ijaza',in:['نعم']}}]},
 {title:'الدورات',fields:[{key:'courses_any',label:'هل بتتابع دورات بأحد المراكز؟',type:'choice',options:YESNO},{key:'courses_done',label:'شو الدورات اللي أخدتها؟',type:'textarea',wide:true},{key:'courses_now',label:'شو الدورات اللي عم تتابعها هلّق؟',type:'textarea',wide:true,showIf:{key:'courses_any',in:['نعم']}}]},
 {title:'آلية التدريس',fields:[{key:'experience',label:'مدة الخبرة بالتدريس'},{key:'where',label:'وين درّست قبل؟',wide:true},{key:'preferred_ages',label:'الأعمار اللي بتفضّل تدرّسها'},{key:'mode',label:'آلية التدريس',type:'multi',options:['حلقات','فردي']}]},
 {title:'المهارات',fields:[{key:'skills',label:'شو المهارات اللي بتفيد منها الطالبات؟',type:'textarea',wide:true}]},
 {title:'اختبار التلاوة',internal:true,note:'بتعبّيه المختبِرة بعد اختبار التلاوة.',fields:[{key:'test_result',label:'نتيجة اختبار التلاوة'},{key:'examiner_notes',label:'ملاحظات المختبِرة',type:'textarea',wide:true}]},
];

export function FieldInput({field,value,onChange,required=false}:{field:Field;value:string;onChange:(v:string)=>void;required?:boolean}){
 const id='f-'+field.key;
 if(field.type==='choice'||field.type==='multi'){
  const picked=value?value.split('،'):[];
  const toggle=(o:string)=>{
   if(field.type==='choice')return onChange(value===o?'':o);
   onChange((picked.includes(o)?picked.filter(p=>p!==o):[...picked,o]).join('،'));
  };
  return <fieldset className={'form-field form-choice'+(field.wide?' is-wide':'')}><legend>{field.label}</legend><div className="choice-pills">{field.options!.map(o=><button type="button" key={o} className={'choice-pill'+(picked.includes(o)?' is-on':'')} aria-pressed={picked.includes(o)} onClick={()=>toggle(o)}>{o}</button>)}</div></fieldset>;
 }
 return <label className={'form-field'+(field.wide||field.type==='textarea'?' is-wide':'')} htmlFor={id}><span>{field.label}{required&&<b className="req" aria-hidden="true"> *</b>}</span>
  {field.type==='textarea'?<textarea id={id} rows={3} value={value} onChange={e=>onChange(e.target.value)}/>:<input id={id} type={field.type==='latin'?'text':field.type||'text'} required={required} dir={['tel','email','latin'].includes(field.type||'')?'ltr':undefined} inputMode={field.type==='tel'?'tel':field.type==='email'?'email':undefined} autoComplete={field.type==='email'?'email':field.type==='tel'?'tel':undefined} value={value} onChange={e=>onChange(e.target.value)}/>}
 </label>;
}

function FormSheet({title,sections,mosque,icon,initial,savedAt,onSave,onNew}:{title:string;sections:Section[];mosque?:string;icon:ReactNode;initial?:Record<string,string>;savedAt?:string;onSave?:(values:Record<string,string>)=>Promise<void>;onNew?:()=>void}){
 const [values,setValues]=useState<Record<string,string>>(initial||{});
 const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const filled=Object.values(values).filter(Boolean).length,total=sections.reduce((n,s)=>n+s.fields.length,0);
 async function save(){
  if(!onSave)return;
  if(!values.name?.trim())return setError('اكتب الاسم الثلاثي قبل الحفظ');
  setBusy(true);setError('');setNotice('');
  try{await onSave(values);setDirty(false);setNotice('انحفظت الاستمارة.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <div className="registration-sheet">
  <header className="registration-sheet-head">
   <span className="tool-ico">{icon}</span>
   <div><span className="eyebrow">{mosque||'سراج'}</span><h3>{title}</h3><small>{filled} من {total} معبّى{savedAt?' · آخر حفظ '+stampText(savedAt):''}{dirty?' · في تعديلات مش محفوظة':''}</small></div>
   <div className="registration-actions">
    {onNew?<button type="button" className="btn secondary" onClick={()=>{if(!dirty||window.confirm('في تعديلات مش محفوظة. تفتح استمارة جديدة؟'))onNew()}}><RotateCcw size={16}/> استمارة جديدة</button>
     :<button type="button" className="btn secondary" onClick={()=>{if(!filled||window.confirm('بدك تمسح كل الخانات؟')){setValues({});setDirty(false)}}}><RotateCcw size={16}/> امسح</button>}
    {onSave&&<button type="button" className="btn primary" disabled={busy||(!dirty&&!!savedAt)} onClick={save}><Save size={16}/> {busy?'عم ينحفظ…':'احفظ'}</button>}
    <button type="button" className="btn secondary" onClick={()=>window.print()}><Printer size={16}/> اطبع</button>
   </div>
  </header>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="learning-notice" role="status">{notice}</p>}
  {sections.map((s,i)=><section className="registration-section" key={s.title}>
   <h4><b>{i+1}</b>{s.title}</h4>{s.note&&<p className="muted">{s.note}</p>}
   <div className="registration-grid">{s.fields.map(f=><FieldInput key={f.key} field={f} value={values[f.key]||''} onChange={v=>{setValues(c=>({...c,[f.key]:v}));setDirty(true);setNotice('')}}/>)}</div>
  </section>)}
  <footer className="registration-sign"><span>توقيع {title.includes('طالب')?'وليّ الأمر':'المتقدّمة'}: ............</span><span>التاريخ: ............</span></footer>
 </div>;
}

const FORM_TITLE:Record<Kind,string>={student:'استمارة تسجيل طالب',teacher:'استمارة توظيف معلّمة'};

/** Forms are filled, saved per mosque (one settings row each, main supervisor only), reopened and printed. */
export default function RegistrationForms({mosque,mosqueId}:{mosque?:string;mosqueId?:string}){
 const [tab,setTab]=useState<Kind|'saved'>('student');
 const [forms,setForms]=useState<Saved[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState('');
 const [serverReady,setServerReady]=useState(true);
 const [open,setOpen]=useState<{kind:Kind;id?:string;version?:string;values:Record<string,string>;savedAt?:string;n:number}>({kind:'student',values:{},n:0});
 async function load(){if(!mosqueId)return;setLoading(true);setError('');try{const d=await request('registration-forms?mosque='+encodeURIComponent(mosqueId));setForms(d.forms||[]);setServerReady(true)}catch(e:any){if(e.status===404){setServerReady(false);setTab(t=>t==='saved'?'student':t)}else setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[mosqueId]);
 const fresh=(kind:Kind)=>setOpen(o=>({kind,values:{},n:o.n+1}));
 function pick(kind:Kind){if(open.kind!==kind)fresh(kind);setTab(kind)}
 async function save(values:Record<string,string>){
  const d=await request('registration-forms',{mosque_id:mosqueId,kind:open.kind,values,id:open.id,version:open.version}).catch(async(e:any)=>{if(e.status===409)await load();throw e});
  setOpen(o=>({...o,id:d.id,version:d.version,values,savedAt:new Date().toISOString()}));
  await load();
 }
 async function remove(f:Saved){
  if(!window.confirm('بدك تحذف استمارة '+(f.values.name||'')+'؟ ما فيك ترجعها بعدين.'))return;
  try{await request('registration-forms',{mosque_id:mosqueId,action:'delete',id:f.id,version:f.version});if(open.id===f.id)fresh(open.kind);await load()}catch(e){setError((e as Error).message);await load()}
 }
 const shown=useMemo(()=>{const t=query.trim();return t?forms.filter(f=>(f.values.name||'').includes(t)||(f.values.phone||'').includes(t)):forms},[forms,query]);
 const saving=!!mosqueId&&serverReady;
 const sheet=(kind:Kind)=><FormSheet key={kind+':'+open.n} title={FORM_TITLE[kind]} sections={kind==='student'?STUDENT_FORM:TEACHER_FORM} mosque={mosque} icon={kind==='student'?<GraduationCap/>:<UserRoundPlus/>} initial={open.values} savedAt={open.savedAt} onSave={saving?save:undefined} onNew={saving?()=>fresh(kind):undefined}/>;
 return <section className="registration-forms">
  <div className="info-strip registration-note"><p><strong>{saving?'الاستمارات بتنحفظ':'تعبئة وطباعة'}</strong><br/>{saving?'عبّي الاستمارة واضغط «احفظ». المحفوظة بتلاقيها تحت «المحفوظة»، وبيشوفها المشرف الأساسي لهالمسجد بس.':(mosqueId?'فيك تعبّي الاستمارة وتطبعها. الحفظ بيشتغل بس يتحدّث خادم سراج.':'فيك تعبّي الاستمارة وتطبعها.')}</p></div>
  <div className="segmented registration-tabs" role="tablist">
   <button type="button" role="tab" aria-selected={tab==='student'} className={tab==='student'?'is-active':''} onClick={()=>pick('student')}><GraduationCap size={16}/> تسجيل طالب</button>
   <button type="button" role="tab" aria-selected={tab==='teacher'} className={tab==='teacher'?'is-active':''} onClick={()=>pick('teacher')}><UserRoundPlus size={16}/> توظيف معلّمة</button>
   {saving&&<button type="button" role="tab" aria-selected={tab==='saved'} className={tab==='saved'?'is-active':''} onClick={()=>{setTab('saved');load()}}><FolderOpen size={16}/> المحفوظة{forms.length?' ('+forms.length+')':''}</button>}
  </div>
  {tab==='saved'?<div className="panel registration-saved">
   <label className="search-field"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="دوّر بالاسم أو الرقم"/></label>
   {error&&<p className="error" role="alert">{error}</p>}
   {loading&&!forms.length?<p className="muted">عم نحمّل…</p>:!shown.length?<p className="muted">{forms.length?'ما في استمارة بهالاسم.':'ما في استمارات محفوظة بعد.'}</p>:
   <ul className="registration-list">{shown.map(f=><li key={f.id}>
    <span className={'registration-kind kind-'+f.kind}>{f.kind==='student'?<GraduationCap size={16}/>:<UserRoundPlus size={16}/>}</span>
    <div><strong>{f.values.name||'بلا اسم'}</strong><small>{f.kind==='student'?'تسجيل طالب':'توظيف معلّمة'} · {stampText(f.updated_at)}</small></div>
    <button type="button" className="btn secondary" onClick={()=>{setOpen(o=>({kind:f.kind,id:f.id,version:f.version,values:f.values,savedAt:f.updated_at,n:o.n+1}));setTab(f.kind)}}><FolderOpen size={16}/> افتح</button>
    <button type="button" className="icon-btn" aria-label={'احذف استمارة '+(f.values.name||'')} onClick={()=>remove(f)}><Trash2 size={16}/></button>
   </li>)}</ul>}
  </div>:sheet(tab)}
 </section>;
}
