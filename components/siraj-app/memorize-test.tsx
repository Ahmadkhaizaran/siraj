'use client';
/**
 * «اختبر محفوظي»: self-test on what the person memorised. One question a screen; the person recites
 * from memory, may ask for a hint, then shows the answer and rates themself. It is practice only:
 * the official memorisation record stays with the teacher.
 */
import {useEffect,useMemo,useState} from 'react';
import {Check,BookOpen,Lightbulb,BookMarked,RotateCcw,ChevronDown} from 'lucide-react';
import {SURAHS,rangeCount} from '../../lib/quran';
import {ayahIndex,fromIndex,TOTAL_AYAHS} from '../../lib/siraj-me';
import {ar,Sheet,type AppUser} from './shared';
import {loadMushaf,type Mushaf} from './mushaf';
import {fx} from './feedback';

type Kind='mixed'|'complete'|'link2'|'linkMany'|'pages'|'pageFirst'|'pageLast'|'next'|'prev'|'start';
const KINDS:[Kind,string][]=[['mixed','اختبار متنوع'],['complete','أكمل من قوله تعالى'],['link2','ربط آيتين'],['linkMany','ربط عدة آيات'],['pages','انتقال الصفحات'],['pageFirst','أول آية في الصفحة'],['pageLast','آخر آية في الصفحة'],['next','ماذا بعد؟'],['prev','ماذا قبل؟ (متقدم)'],['start','ابدأ من موضع دون تلميح']];
type Question={kind:Kind;title:string;ask:string;shown:string|null;answer:number[];hint:string|null;where:string;place?:string};

let pageIndex:Promise<number[][]>|null=null;
const loadPages=()=>{if(!pageIndex)pageIndex=fetch('/quran/v2/index.json').then(r=>{if(!r.ok)throw Error('');return r.json() as Promise<number[][]>}).catch(e=>{pageIndex=null;throw e});return pageIndex!};

/** The approved memorisation of a mosque student, as ayah positions in the whole mushaf. */
function useMemorised(user:AppUser){
 const [list,setList]=useState<number[]|null>(null);
 useEffect(()=>{if(user?.role!=='student'){setList([]);return}let live=true;
  fetch('/api/auth/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{const u=d?.user;if(!u?.student_id)return null;
   return fetch('/api/student-profile?'+new URLSearchParams({mosque:u.mosque_id,student_id:u.student_id}),{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null)})
  .then((d:any)=>{if(!live)return;const out:number[]=[];for(const m of d?.memory||[]){if(!rangeCount(m.ranges))continue;for(const [a,b] of m.ranges)for(let n=a;n<=Math.min(b,SURAHS[m.surah-1].count);n++)out.push(ayahIndex(m.surah,n))}setList(out)}).catch(()=>{if(live)setList([])});
  return()=>{live=false}},[user?.role]);
 return list;
}

const pick=<T,>(a:T[])=>a[Math.floor(Math.random()*a.length)];
function shuffle<T>(a:T[]){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}

export function MemorizeTest({user,onClose,openReader}:{user:AppUser;onClose:()=>void;openReader:(surah:number,ayah:number)=>void}){
 const memorised=useMemorised(user);
 const [mushaf,setMushaf]=useState<Mushaf|null>(null),[pages,setPages]=useState<number[][]|null>(null),[error,setError]=useState('');
 useEffect(()=>{Promise.all([loadMushaf(),loadPages()]).then(([m,p])=>{setMushaf(m);setPages(p)}).catch(()=>setError('تعذّر تحميل المصحف، تأكّد من الاتصال بالإنترنت'))},[]);
 const [from,setFrom]=useState({surah:83,ayah:1}),[to,setTo]=useState({surah:83,ayah:36});
 const [count,setCount]=useState(5),[kind,setKind]=useState<Kind>('mixed');
 const [quiz,setQuiz]=useState<Question[]|null>(null),[at,setAt]=useState(0),[shown,setShown]=useState(false),[hint,setHint]=useState(false),[marks,setMarks]=useState<boolean[]>([]);
 const [note,setNote]=useState('');

 const text=(i:number)=>{const p=fromIndex(i),a=mushaf!.surahs[p.surah-1].ayahs[p.ayah-1].text;return Number(p.surah)!==1&&p.ayah===1&&a.startsWith('بِسْمِ')?a.split(/\s+/).slice(4).join(' '):a};
 const label=(i:number)=>{const p=fromIndex(i);return `${SURAHS[p.surah-1].name}، الآية ${ar(p.ayah)}`};
 const pageOf=(i:number)=>{const p=fromIndex(i);return pages![p.surah-1][p.ayah-1]};
 const firstWords=(i:number,n=2)=>text(i).split(/\s+/).slice(0,n).join(' ')+'…';

 /** Builds one question of a kind from a position in the pool; null when that kind does not fit there. */
 const make=(k:Kind,i:number,pool:Set<number>):Question|null=>{
  const inPool=(n:number)=>n>=0&&n<TOTAL_AYAHS&&pool.has(n);
  if(k==='next'&&inPool(i+1))return {kind:k,title:'ماذا بعد؟',ask:'اقرأ الآية التي تلي هذه الآية.',shown:text(i),answer:[i+1],hint:firstWords(i+1),where:label(i+1)};
  if(k==='prev'&&inPool(i-1))return {kind:k,title:'ماذا قبل؟',ask:'اقرأ الآية التي تسبق هذه الآية.',shown:text(i),answer:[i-1],hint:firstWords(i-1),where:label(i-1)};
  if(k==='link2'&&inPool(i+1)){const w=text(i).split(/\s+/);return {kind:k,title:'ربط آيتين',ask:'أكمل الآية واربطها بما بعدها.',shown:'…'+w.slice(-3).join(' '),answer:[i,i+1],hint:firstWords(i+1),where:label(i)}}
  if(k==='linkMany'&&inPool(i+1)&&inPool(i+2)&&inPool(i+3))return {kind:k,title:'ربط عدة آيات',ask:'اقرأ الآيات الثلاث التي تلي هذه الآية.',shown:text(i),answer:[i+1,i+2,i+3],hint:firstWords(i+1),where:label(i+1)};
  if(k==='complete'){const w=text(i).split(/\s+/);if(w.length<4)return null;const cut=Math.max(2,Math.floor(w.length/2));return {kind:k,title:'أكمل من قوله تعالى',ask:'أكمل الآية.',shown:w.slice(0,cut).join(' ')+' …',answer:[i],hint:w.slice(cut,cut+2).join(' ')+'…',where:label(i)}}
  if(k==='start')return {kind:k,title:'ابدأ من موضع',ask:'اقرأ هذه الآية دون تلميح:',shown:null,place:label(i),answer:[i],hint:null,where:label(i)};
  const pg=pageOf(i);
  const onPage=[...pool].filter(n=>pageOf(n)===pg).sort((a,b)=>a-b);
  const first=onPage[0],last=onPage[onPage.length-1];
  const wholePage=(n:number)=>n===first&&(n===0||pageOf(n-1)!==pg);
  if(k==='pageFirst'&&wholePage(first))return {kind:k,title:'أول آية في الصفحة',ask:`اقرأ أول آية في الصفحة ${ar(pg)}.`,shown:null,answer:[first],hint:firstWords(first),where:label(first)};
  if(k==='pageLast'&&(last===TOTAL_AYAHS-1||pageOf(last+1)!==pg))return {kind:k,title:'آخر آية في الصفحة',ask:`اقرأ آخر آية في الصفحة ${ar(pg)}.`,shown:null,answer:[last],hint:firstWords(last),where:label(last)};
  if(k==='pages'&&(last===TOTAL_AYAHS-1||pageOf(last+1)!==pg)&&inPool(last+1))return {kind:k,title:'انتقال الصفحات',ask:'هذه آخر آية في الصفحة. اقرأ أول آية في الصفحة التالية.',shown:text(last),answer:[last+1],hint:firstWords(last+1),where:label(last+1)};
  return null;
 };
 const start=(pool:number[])=>{
  if(!mushaf||!pages)return;
  if(!pool.length){setNote('لا توجد آيات في هذا المدى.');return}
  const set=new Set(pool),out:Question[]=[];
  for(const i of shuffle(pool)){
   if(out.length>=count)break;
   const k=kind==='mixed'?pick(KINDS.slice(1).map(([x])=>x)):kind;
   const q=make(k,i,set)||(kind==='mixed'?make('next',i,set)||make('complete',i,set):null);
   if(q&&!out.some(o=>o.where===q.where&&o.kind===q.kind))out.push(q);
  }
  if(!out.length){setNote('لا يناسب هذا النوعُ هذا المدى. وسّع المدى أو اختر نوعًا آخر.');return}
  setNote('');fx('mark');setQuiz(out);setAt(0);setShown(false);setHint(false);setMarks([]);
 };
 const range=()=>{const a=ayahIndex(from.surah,Math.min(from.ayah,SURAHS[from.surah-1].count)),b=ayahIndex(to.surah,Math.min(to.ayah,SURAHS[to.surah-1].count));const [x,y]=a<=b?[a,b]:[b,a];return Array.from({length:y-x+1},(_,n)=>x+n)};
 const rate=(ok:boolean)=>{fx(ok?'done':'mark');setMarks(m=>[...m,ok]);setAt(n=>n+1);setShown(false);setHint(false)};

 const q=quiz?.[at];
 return <Sheet full title="اختبار الحفظ" onClose={onClose}>
  <div className="sj-test">
   {error&&<p className="sj-error">{error}</p>}
   {!quiz&&<>
    <h3 className="sj-test-label">ابدأ مباشرة</h3>
    <button type="button" className="sj-choice" disabled={!memorised?.length} onClick={()=>memorised&&start(memorised)}><BookMarked size={22}/><span><b>اختبر محفوظي</b><small>{memorised===null?'جارٍ تحميل حفظك…':memorised.length?`أسئلة متفرقة من ${ar(memorised.length)} آية تحفظها`:'يظهر حفظك هنا عندما يعتمده معلّمك. اختر المدى في الأسفل.'}</small></span></button>
    <h3 className="sj-test-label">الآيات</h3>
    <RangeRow label="من سورة" value={from} onChange={setFrom}/>
    <RangeRow label="إلى سورة" value={to} onChange={setTo}/>
    <h3 className="sj-test-label">عدد الأسئلة</h3>
    <div className="sj-test-count">{[3,5,10].map(n=><button key={n} type="button" className={count===n?'on':''} aria-pressed={count===n} onClick={()=>setCount(n)}>{count===n&&<Check size={15}/>}{ar(n)}</button>)}</div>
    <h3 className="sj-test-label">نوع الأسئلة</h3>
    <div className="sj-chips">{KINDS.map(([k,t])=><button key={k} type="button" className={kind===k?'on':''} aria-pressed={kind===k} onClick={()=>setKind(k)}>{kind===k&&<Check size={14}/>}{t}</button>)}</div>
    <p className="sj-hint">اقرأ غيبًا، ثم قارن بالجواب وقيّم نفسك. النتيجة للتدريب فقط، والحفظ الرسمي يعتمده معلّمك.</p>
    {note&&<p className="sj-email-error" role="alert">{note}</p>}
    <button type="button" className="sj-btn wide sj-test-go" disabled={!mushaf} onClick={()=>start(range())}>{mushaf?'ابدأ الاختبار':'جارٍ تحميل…'}</button>
   </>}
   {quiz&&q&&mushaf&&<>
    <p className="sj-test-count-label">{`السؤال ${ar(at+1)} من ${ar(quiz.length)}`}</p>
    <span className="sj-test-bar" aria-hidden="true"><i style={{width:(at+1)/quiz.length*100+'%'}}/></span>
    <h2 className="sj-test-title">{q.title}</h2>
    <p className="sj-test-ask">{q.ask}</p>
    {q.place&&<p className="sj-test-place">{q.place}</p>}
    {q.shown&&<div className="sj-test-card"><p className="sj-ayahs">{q.shown}</p></div>}
    {hint&&q.hint&&!shown&&<div className="sj-test-card hint"><small>تلميح</small><p className="sj-ayahs">{q.hint}</p></div>}
    {shown&&<div className="sj-test-card answer"><small>الجواب · {q.where}</small>{q.answer.map(n=><p key={n} className="sj-ayahs">{text(n)} <span className="sj-test-num">{ar(fromIndex(n).ayah)}</span></p>)}</div>}
    {shown&&<button type="button" className="sj-test-open" onClick={()=>{const p=fromIndex(q.answer[0]);onClose();openReader(p.surah,p.ayah)}}><BookOpen size={15}/>افتحها بالمصحف</button>}
    <div className="sj-test-actions">
     {!shown?<><button type="button" className="sj-btn wide" onClick={()=>setShown(true)}>أظهر الجواب</button>
      {q.hint&&<button type="button" className="sj-btn ghost" disabled={hint} onClick={()=>setHint(true)}><Lightbulb size={16}/>تلميح</button>}</>
     :<div className="sj-welcome-row"><button type="button" className="sj-btn" onClick={()=>rate(true)}><Check size={16}/>أتقنتها</button><button type="button" className="sj-btn ghost" onClick={()=>rate(false)}>تحتاج مراجعة</button></div>}
    </div>
   </>}
   {quiz&&!q&&<section className="sj-test-done">
    <h2>{`أتقنت ${ar(marks.filter(Boolean).length)} من ${ar(quiz.length)}`}</h2>
    <p className="sj-hint">هذه النتيجة لك للتدريب. الحفظ الرسمي يعتمده معلّمك.</p>
    {marks.some(m=>!m)&&<><h3 className="sj-test-label">تحتاج مراجعة</h3><ul className="sj-wird-list">{quiz.map((x,i)=>marks[i]?null:<li key={i}><b>{x.title}</b><button type="button" className="sj-test-open" onClick={()=>{const p=fromIndex(x.answer[0]);onClose();openReader(p.surah,p.ayah)}}>{x.where}</button></li>)}</ul></>}
    <div className="sj-welcome-row"><button type="button" className="sj-btn" onClick={()=>setQuiz(null)}><RotateCcw size={16}/>اختبار جديد</button><button type="button" className="sj-btn ghost" onClick={onClose}>انتهيت</button></div>
   </section>}
  </div>
 </Sheet>;
}

function RangeRow({label,value,onChange}:{label:string;value:{surah:number;ayah:number};onChange:(v:{surah:number;ayah:number})=>void}){
 const max=SURAHS[value.surah-1].count;
 return <div className="sj-test-range">
  <label><span>{label}</span><span className="sj-select"><select value={value.surah} onChange={e=>{const s=Number(e.target.value);onChange({surah:s,ayah:Math.min(value.ayah,SURAHS[s-1].count)})}}>{SURAHS.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><ChevronDown size={16}/></span></label>
  <label><span>الآية</span><input type="number" inputMode="numeric" min={1} max={max} value={value.ayah} onChange={e=>onChange({...value,ayah:Math.max(1,Math.min(max,Number(e.target.value)||1))})}/></label>
 </div>;
}
