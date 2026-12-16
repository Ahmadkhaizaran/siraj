'use client';
import {useState,type ReactNode} from 'react';
import {GraduationCap,Printer,RotateCcw,UserRoundPlus} from 'lucide-react';

type Field={key:string;label:string;type?:'text'|'date'|'tel'|'textarea'|'choice'|'multi';options?:string[];wide?:boolean};
type Section={title:string;fields:Field[];note?:string};

const NATIONALITY=['لبنانية','فلسطينية','سورية'];
const STUDY=['شرعي','أكاديمي'];
const YESNO=['نعم','لا'];
const TAJWEED=['التيسير','التحفة','الجزرية','غير ذلك'];

export const STUDENT_FORM:Section[]=[
 {title:'المعلومات الشخصية',fields:[{key:'name',label:'الاسم الثلاثي',wide:true},{key:'birth',label:'تاريخ الولادة',type:'date'},{key:'nationality',label:'الجنسية',type:'choice',options:NATIONALITY},{key:'address',label:'العنوان',wide:true},{key:'phone',label:'رقم الهاتف',type:'tel'}]},
 {title:'الدراسة',fields:[{key:'study_kind',label:'نوع الدراسة',type:'choice',options:STUDY},{key:'level',label:'الصف أو المستوى'},{key:'school',label:'اسم المدرسة أو الجامعة',wide:true}]},
 {title:'المراكز القرآنية',fields:[{key:'joined',label:'هل انتسب سابقًا لمركز قرآني؟',type:'choice',options:YESNO},{key:'centre',label:'اسم المركز'},{key:'reciter',label:'اسم المُقرئ'},{key:'memorised',label:'مقدار الحفظ'},{key:'tajweed_level',label:'مستوى التجويد',type:'choice',options:TAJWEED}]},
 {title:'دورات ومهارات',fields:[{key:'courses',label:'دورات أخرى خضعها',type:'textarea',wide:true},{key:'skills',label:'المهارات والهوايات',type:'textarea',wide:true}]},
 {title:'المتابِع في البيت',fields:[{key:'follower',label:'مين بيتابع الطالب؟',type:'choice',options:['الأب','الأم','غير ذلك']},{key:'follower_name',label:'الاسم'},{key:'follower_education',label:'المستوى التعليمي'},{key:'follower_knows',label:'هل يتقن التجويد؟',type:'choice',options:YESNO},{key:'follower_studies',label:'هل يدرس التجويد حاليًا؟',type:'choice',options:YESNO},{key:'follower_centre',label:'المركز'},{key:'follower_reciter',label:'المُقرئ'},{key:'follower_level',label:'المستوى'}]},
 {title:'التواصل',fields:[{key:'contact_mode',label:'التواصل يكون مع',type:'choice',options:['الطالب','الأهل']},{key:'emergency',label:'رقم للطوارئ',type:'tel'},{key:'father_work',label:'مكان عمل الأب',wide:true}]},
];

export const TEACHER_FORM:Section[]=[
 {title:'المعلومات الشخصية',fields:[{key:'name',label:'الاسم الثلاثي',wide:true},{key:'birth',label:'تاريخ الولادة',type:'date'},{key:'nationality',label:'الجنسية',type:'choice',options:[...NATIONALITY,'غير ذلك']},{key:'address',label:'العنوان',wide:true},{key:'phone',label:'رقم الهاتف',type:'tel'}]},
 {title:'الدراسة',fields:[{key:'study_kind',label:'نوع الدراسة',type:'choice',options:STUDY},{key:'level',label:'المستوى أو الاختصاص'},{key:'school',label:'الجامعة أو المعهد',wide:true}]},
 {title:'القرآن والتجويد',fields:[{key:'centre',label:'المركز اللي تعلّمت فيه التجويد'},{key:'reciter',label:'اسم المُقرئ'},{key:'memorised',label:'مقدار الحفظ'},{key:'ijaza_from',label:'الإجازة: من مين؟'},{key:'ijaza_where',label:'الإجازة: وين؟'}]},
 {title:'المتون',fields:[{key:'taysir',label:'التيسير: المقدار'},{key:'tuhfa',label:'التحفة: إجازة؟',type:'choice',options:YESNO},{key:'tuhfa_from',label:'التحفة: من مين؟'},{key:'jazariyya',label:'الجزرية: إجازة؟',type:'choice',options:YESNO},{key:'jazariyya_from',label:'الجزرية: من مين؟'},{key:'other_course',label:'دورة أخرى'},{key:'other_teacher',label:'مع مين؟'}]},
 {title:'الدورات',fields:[{key:'courses_done',label:'دورات خضعتها',type:'textarea',wide:true},{key:'courses_now',label:'دورات حاليًا',type:'textarea',wide:true}]},
 {title:'التدريس',fields:[{key:'experience',label:'هل عندك خبرة بالتدريس؟',type:'choice',options:YESNO},{key:'where',label:'وين درّستِ؟',wide:true},{key:'preferred_ages',label:'الأعمار المفضّلة'},{key:'mode',label:'نوع التدريس',type:'multi',options:['حلقات','فردي']},{key:'ages_experience',label:'أعمار عندك خبرة معهم'},{key:'satisfaction',label:'تقييمك لتجربتك',type:'choice',options:['راضية','غير راضية']}]},
 {title:'المهارات',fields:[{key:'skills',label:'المهارات',type:'textarea',wide:true}]},
 {title:'لجنة الاختبار',note:'يعبّيها الفاحص بعد اختبار التلاوة.',fields:[{key:'test_result',label:'نتيجة اختبار التلاوة'},{key:'examiner',label:'اسم الفاحص'},{key:'examiner_notes',label:'ملاحظات الفاحص',type:'textarea',wide:true}]},
];

function FieldInput({field,value,onChange}:{field:Field;value:string;onChange:(v:string)=>void}){
 const id='f-'+field.key;
 if(field.type==='choice'||field.type==='multi'){
  const picked=value?value.split('،'):[];
  const toggle=(o:string)=>{
   if(field.type==='choice')return onChange(value===o?'':o);
   onChange((picked.includes(o)?picked.filter(p=>p!==o):[...picked,o]).join('،'));
  };
  return <fieldset className={'form-field form-choice'+(field.wide?' is-wide':'')}><legend>{field.label}</legend><div className="choice-pills">{field.options!.map(o=><button type="button" key={o} className={'choice-pill'+(picked.includes(o)?' is-on':'')} aria-pressed={picked.includes(o)} onClick={()=>toggle(o)}>{o}</button>)}</div></fieldset>;
 }
 return <label className={'form-field'+(field.wide||field.type==='textarea'?' is-wide':'')} htmlFor={id}><span>{field.label}</span>
  {field.type==='textarea'?<textarea id={id} rows={3} value={value} onChange={e=>onChange(e.target.value)}/>:<input id={id} type={field.type||'text'} dir={field.type==='tel'?'ltr':undefined} value={value} onChange={e=>onChange(e.target.value)}/>}
 </label>;
}

function FormSheet({title,sections,mosque,icon}:{title:string;sections:Section[];mosque?:string;icon:ReactNode}){
 const [values,setValues]=useState<Record<string,string>>({});
 const filled=Object.values(values).filter(Boolean).length,total=sections.reduce((n,s)=>n+s.fields.length,0);
 return <div className="registration-sheet">
  <header className="registration-sheet-head">
   <span className="tool-ico">{icon}</span>
   <div><span className="eyebrow">{mosque||'سراج'}</span><h3>{title}</h3><small>{filled} من {total} معبّى</small></div>
   <div className="registration-actions">
    <button type="button" className="btn secondary" onClick={()=>{if(!filled||window.confirm('بدك تمسح كل الخانات؟'))setValues({})}}><RotateCcw size={16}/> امسح</button>
    <button type="button" className="btn primary" onClick={()=>window.print()}><Printer size={16}/> اطبع</button>
   </div>
  </header>
  {sections.map((s,i)=><section className="registration-section" key={s.title}>
   <h4><b>{i+1}</b>{s.title}</h4>{s.note&&<p className="muted">{s.note}</p>}
   <div className="registration-grid">{s.fields.map(f=><FieldInput key={f.key} field={f} value={values[f.key]||''} onChange={v=>setValues(c=>({...c,[f.key]:v}))}/>)}</div>
  </section>)}
  <footer className="registration-sign"><span>توقيع {title.includes('طالب')?'وليّ الأمر':'المتقدّمة'}: ............</span><span>التاريخ: ............</span></footer>
 </div>;
}

/** Trial screen: forms can be filled and printed; nothing is saved yet. */
export default function RegistrationForms({mosque}:{mosque?:string}){
 const [tab,setTab]=useState<'student'|'teacher'>('student');
 return <section className="registration-forms">
  <div className="info-strip registration-note"><p><strong>تجربة</strong><br/>هلّق فيك تعبّي الاستمارة وتطبعها. ما في شي بينحفظ بقاعدة البيانات لحتى نتفق على مكان حفظها.</p></div>
  <div className="segmented registration-tabs" role="tablist">
   <button type="button" role="tab" aria-selected={tab==='student'} className={tab==='student'?'is-active':''} onClick={()=>setTab('student')}><GraduationCap size={16}/> تسجيل طالب</button>
   <button type="button" role="tab" aria-selected={tab==='teacher'} className={tab==='teacher'?'is-active':''} onClick={()=>setTab('teacher')}><UserRoundPlus size={16}/> توظيف معلّمة</button>
  </div>
  {tab==='student'?<FormSheet key="s" title="استمارة تسجيل طالب" sections={STUDENT_FORM} mosque={mosque} icon={<GraduationCap/>}/>:<FormSheet key="t" title="استمارة توظيف معلّمة" sections={TEACHER_FORM} mosque={mosque} icon={<UserRoundPlus/>}/>}
 </section>;
}
