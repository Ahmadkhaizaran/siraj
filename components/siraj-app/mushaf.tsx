'use client';
import {useEffect,useRef,useState} from 'react';
import {BookOpen,Search,Minus,Plus,Play,Pause,BookmarkCheck,ChevronLeft,ChevronRight,X,Headphones,Download,Check,BookText,Languages,Palette,Bookmark,FileText,Brain,Trophy,Award} from 'lucide-react';
import {transFor,loadTranslation} from '../../lib/translations';
import {SURAH_EN} from '../../lib/i18n';
import {SURAHS,JUZ_STARTS,juzFor,rangeCount,type Range} from '../../lib/quran';
import MemorySky from '../memory-sky';
import {Khatma} from './worship';
import {beirutToday,dailyTarget,markReading,TOTAL_AYAHS,type MeState} from '../../lib/siraj-me';
import {addDays} from '../../lib/islamic-calendar';
import type {AppUser} from './shared';
import {ar,StarNumber,Segmented,Sheet} from './shared';
import {fx} from './feedback';
import {TafsirPanel} from './tafsir';
import {MushafPages,TajweedText} from './pages';
import {RECITERS,DEFAULT_RECITER,usableReciter,audioSrc,keptCount,useDownload,reciterName} from './recitations';

type Ayah={number:number;text:string;juz:number};
export type Mushaf={surahs:{id:number;name:string;count:number;ayahs:Ayah[]}[]};
let mushafCache:Promise<Mushaf>|null=null;
export const loadMushaf=():Promise<Mushaf>=>{if(!mushafCache)mushafCache=fetch('/quran/hafs.json').then(r=>{if(!r.ok)throw Error('تعذّر تحميل المصحف');return r.json() as Promise<Mushaf>}).catch(e=>{mushafCache=null;throw e});return mushafCache!};
const indic=(n:number)=>new Intl.NumberFormat('ar-EG').format(n);

/**
 * The Mushaf opens on what people look for first: reading marks, then surahs and juz. The khatma (its length,
 * the daily wird and progress) and «حفظي» (the memory sky, ranks and memorisation progress) have their own sections.
 */
export function MushafTab({me,user,update,openRecitations,openReader,openTest,openStudent}:{me:MeState;user:AppUser;update:(fn:(s:MeState)=>MeState)=>void;openRecitations:()=>void;openReader:(surah:number,ayah?:number)=>void;openTest:()=>void;openStudent?:(p:'learning')=>void}){
 const memory=useMemory(user);
 const [view,setView]=useState<'surah'|'juz'|'khatma'|'memory'>('surah'),[q,setQ]=useState('');
 const pos=SURAHS[me.pos.surah-1];
 const latin=q.toLowerCase().replace(/[^a-z]/g,'');
 const list=SURAHS.filter(s=>!q||s.name.includes(q.trim())||String(s.id)===q.trim()||(latin.length>1&&SURAH_EN[s.id-1].toLowerCase().replace(/[^a-z]/g,'').includes(latin)));
 return <div className="sj-page">
  <header className="sj-top"><div><h1 className="sj-title-fancy">المصحف</h1><p className="sj-date">رواية حفص عن عاصم</p></div>
   <button type="button" className="sj-chip-btn" onClick={openRecitations}><Headphones size={17}/><span>التلاوات</span></button></header>
  <div className="sj-quick">
   <button type="button" className="gold" onClick={()=>openReader(me.pos.surah,me.pos.ayah)}><Bookmark size={17}/><span><b>علامة القراءة</b><small>{pos.name} {ar(me.pos.ayah)}</small></span></button>
   {me.lastPage&&<button type="button" onClick={()=>openReader(me.lastPage!.surah,me.lastPage!.ayah)}><FileText size={17}/><span><b>آخر صفحة فتحتها</b><small>صفحة {ar(me.lastPage.page)}</small></span></button>}
   {memory?.last&&<button type="button" onClick={()=>openReader(memory.last!.surah,memory.last!.ayah)}><Brain size={17}/><span><b>موضع الحفظ</b><small>{SURAHS[memory.last.surah-1].name} {ar(memory.last.ayah)}</small></span></button>}
  </div>
  <div className="sj-sticky">
   <Segmented label="أقسام المصحف" value={view} onChange={setView} options={[['surah','السور'],['juz','الأجزاء'],['khatma','الختمة'],['memory','حفظي']]}/>
   {view==='surah'&&<label className="sj-search glass-input"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="ابحث عن سورة" aria-label="ابحث عن سورة"/></label>}
  </div>
  {view==='surah'&&<ul className="sj-glass sj-index">{list.map(s=>{const got=memory?.bySurah[s.id]||0,full=got>=s.count;return <li key={s.id} className={full?'kept':got?'kept-part':''}><button type="button" onClick={()=>openReader(s.id)}>
   <StarNumber n={s.id}/><span className="sj-index-name"><b className="sj-surah-name">{s.name}</b><small>{ar(s.count)} آية</small></span><small className="sj-index-juz">{full?'محفوظة':got?`حفظت ${ar(got)} آية`:`الجزء ${ar(juzFor(s.id,1))}`}</small>
  </button></li>})}</ul>}
  {view==='juz'&&<ul className="sj-glass sj-index">{JUZ_STARTS.map(([s,a],i)=><li key={i}><button type="button" onClick={()=>openReader(s,a)}>
   <StarNumber n={i+1}/><span className="sj-index-name"><b>الجزء {ar(i+1)}</b><small>من {SURAHS[s-1].name} · {ar(a)}</small></span><ChevronLeft size={16}/>
  </button></li>)}</ul>}
  {view==='khatma'&&<><Progress me={me} memory={null}/><Khatma me={me} update={update} openReader={(su,ay)=>openReader(su,ay)}/></>}
  {view==='memory'&&<>
   {memory?<><MemorySky memory={memory.raw}/><p className="sj-memory-line"><Brain size={16}/><span>{`حفظك المعتمد من المسجد: ${ar(memory.total)} آية، ${ar(memory.full)} سورة كاملة`}</span></p>
    {openStudent&&<button type="button" className="sj-glass sj-card sj-join" onClick={()=>openStudent('learning')}><span className="sj-join-icon"><Award size={20}/></span><span><b>رتبتي وإنجازاتي</b><small>تقييماتك ورتبتك في الحفظ</small></span><ChevronLeft size={18}/></button>}</>
   :user?.role==='student'?<p className="sj-hint">لا يوجد حفظ معتمد بعد من مسجدك.</p>:<Progress me={me} memory={null}/>}
   <button type="button" className="sj-glass sj-card sj-join" onClick={openTest}><span className="sj-join-icon"><Trophy size={20}/></span><span><b>اختبر محفوظي</b><small>أسئلة من حفظك</small></span><ChevronLeft size={18}/></button>
  </>}
 </div>;
}

export function Reader({me,surah,ayah,onClose,update}:{me:MeState;surah:number;ayah?:number;onClose:()=>void;update:(fn:(s:MeState)=>MeState)=>void}){
 const [data,setData]=useState<Mushaf|null>(null),[error,setError]=useState(''),[current,setCurrent]=useState(surah),[picked,setPicked]=useState<number|null>(null);
 const [playing,setPlaying]=useState<number|null>(null),[saved,setSaved]=useState(''),[keptHere,setKeptHere]=useState(0),[tafsir,setTafsir]=useState<number|null>(null);
 const mode=me.readMode||'pages',pageColor=me.pageColor??true;
 const tr=transFor(me.lang),showTr=mode!=='pages'&&(me.trans??(!!me.lang&&me.lang!=='ar'));
 const [trText,setTrText]=useState<{s:number;t:string[]}|null>(null),[trErr,setTrErr]=useState(false);
 const reciter=usableReciter(me.reciter);const dl=useDownload();const tok=useRef(0);
 const size=me.fontSize||28;const audio=useRef<HTMLAudioElement|null>(null);const body=useRef<HTMLDivElement>(null);
 useEffect(()=>{loadMushaf().then(setData).catch(e=>setError(e.message))},[]);
 useEffect(()=>{if(!data||!ayah||current!==surah)return;const el=body.current?.querySelector(`[data-ayah="${ayah}"]`);el?.scrollIntoView({block:'center'})},[data]);
 useEffect(()=>()=>{audio.current?.pause()},[]);
 useEffect(()=>{if(me.awake===false||!('wakeLock' in navigator))return;let lock:any=null,live=true;
  const take=()=>{(navigator as any).wakeLock.request('screen').then((l:any)=>{if(live)lock=l;else l.release()}).catch(()=>{})};
  const again=()=>{if(!document.hidden)take()};take();document.addEventListener('visibilitychange',again);
  return()=>{live=false;document.removeEventListener('visibilitychange',again);lock?.release?.().catch?.(()=>{})}},[me.awake]);
 const s=data?.surahs[current-1];
 useEffect(()=>{keptCount(reciter,current).then(setKeptHere)},[reciter,current,dl.job]);
 useEffect(()=>{if(!showTr)return;let live=true;setTrErr(false);loadTranslation(tr.code,current).then(t=>{if(live)setTrText({s:current,t})}).catch(()=>{if(live)setTrErr(true)});return()=>{live=false}},[showTr,tr.code,current]);
 const trLine=(n:number)=>trText&&trText.s===current?<p className="sj-tr" lang={tr.code} dir="auto">{trText.t[n-1]}</p>:null;
 const play=async(n:number)=>{if(!s)return;audio.current?.pause();setPlaying(n);const my=++tok.current;
  body.current?.querySelector(`[data-ayah="${n}"]`)?.scrollIntoView({block:'center',behavior:'smooth'});
  const {src,local}=await audioSrc(reciter,current,n);if(my!==tok.current){if(local)URL.revokeObjectURL(src);return}const a=new Audio(src);audio.current=a;
  const free=()=>{if(local)URL.revokeObjectURL(src)};
  a.onended=()=>{free();if(audio.current!==a)return;if(n<s.count)play(n+1);else setPlaying(null)};a.onerror=()=>{free();if(audio.current!==a)return;setPlaying(null);setSaved(local?'تعذّر تشغيل التلاوة':'لا يوجد اتصال بالإنترنت. حمّل السورة لتستمع إليها دون اتصال')};a.play().catch(()=>{if(audio.current===a)setPlaying(null)})};
 const stop=()=>{tok.current++;audio.current?.pause();audio.current=null;setPlaying(null)};
 const mark=(n:number)=>{fx('mark');update(st=>markReading(st,beirutToday(),current,n));setPicked(null);setSaved(`علّمت وقفتك عند الآية ${ar(n)}`);window.setTimeout(()=>setSaved(''),2600)};
 const go=(n:number)=>{stop();setPicked(null);setTafsir(null);setCurrent(n);body.current?.scrollTo({top:0})};
 const font=(d:number)=>update(st=>({...st,fontSize:Math.max(20,Math.min(44,(st.fontSize||28)+d))}));
 const tools=mode==='pages'?undefined:<><button type="button" className="sj-icon" aria-label="تصغير الخط" onClick={()=>font(-2)}><Minus size={18}/></button><button type="button" className="sj-icon" aria-label="تكبير الخط" onClick={()=>font(2)}><Plus size={18}/></button></>;
 const bookmarkHere=me.pos.surah===current?me.pos.ayah:0;
 return <Sheet full title={'سورة '+SURAHS[current-1].name} onClose={onClose} tools={tools}>
  <div className="sj-reader" ref={body}>
   {error&&<p className="sj-error">{error}</p>}
   {!s&&!error&&<p className="sj-muted" role="status">جارٍ تحميل المصحف…</p>}
   <div className="sj-read-mode"><Segmented label="شكل القراءة" value={mode} onChange={m=>{stop();setPicked(null);update(st=>({...st,readMode:m}))}} options={[['pages','صفحات'],['tajweed','مجوّد'],['text','نص']]}/>
    {mode==='pages'&&<button type="button" className={'sj-chip-toggle'+(pageColor?' on':'')} aria-pressed={pageColor} onClick={()=>update(st=>({...st,pageColor:!pageColor}))}><Palette size={15}/>ملوّن</button>}
    {mode!=='pages'&&<button type="button" className={'sj-chip-toggle'+(showTr?' on':'')} aria-pressed={showTr} onClick={()=>update(st=>({...st,trans:!showTr}))}><Languages size={15}/>ترجمة</button>}</div>
   {s&&mode==='pages'&&<MushafPages color={pageColor} onPage={(page,sn,a)=>update(st=>st.lastPage?.page===page?st:({...st,lastPage:{page,surah:sn,ayah:a}}))} surah={current} ayah={ayah&&current===surah?ayah:1} picked={picked} playing={playing} onPick={(sn,a)=>{if(sn!==current){stop();setCurrent(sn)}setPicked(picked===a&&sn===current?null:a)}} onSurah={sn=>{if(sn!==current){stop();setPicked(null);setCurrent(sn)}}}/>}
   {s&&mode!=='pages'&&<>
    <div className="sj-surah-banner"><span className="sj-surah-name">سورة {s.name}</span><small>{ar(s.count)} آية · الجزء {ar(s.ayahs[0].juz)}</small></div>
    {current!==1&&current!==9&&<p className="sj-basmala">{data!.surahs[0].ayahs[0].text}</p>}
    {showTr&&(trErr?<p className="sj-error">تعذّر تحميل الترجمة، تأكّد من الاتصال بالإنترنت</p>:!trText||trText.s!==current?<p className="sj-muted" role="status">جارٍ تحميل الترجمة…</p>:null)}
    {mode==='tajweed'?<TajweedText surah={current} size={size} picked={picked} playing={playing} mark={bookmarkHere} onPick={n=>setPicked(picked===n?null:n)} after={showTr?trLine:undefined}/>:showTr?
    <div className="sj-tr-list">{s.ayahs.map(a=>{const text=current!==1&&a.number===1&&a.text.startsWith('بِسْمِ')?a.text.split(/\s+/).slice(4).join(' '):a.text;
     return <div key={a.number} className="sj-tr-row"><p className="sj-ayahs" style={{fontSize:size}}><span data-ayah={a.number} className={(picked===a.number?'picked ':'')+(playing===a.number?'playing ':'')+(bookmarkHere===a.number+1?'mark ':'')} onClick={()=>setPicked(picked===a.number?null:a.number)}>{text} <i className="sj-ayah-end">{indic(a.number)}</i></span></p>{trLine(a.number)}</div>})}</div>:
    <p className="sj-ayahs" style={{fontSize:size}}>
     {s.ayahs.map(a=>{const text=current!==1&&a.number===1&&a.text.startsWith('بِسْمِ')?a.text.split(/\s+/).slice(4).join(' '):a.text;
      return <span key={a.number} data-ayah={a.number} className={(picked===a.number?'picked ':'')+(playing===a.number?'playing ':'')+(bookmarkHere===a.number+1?'mark ':'')} onClick={()=>setPicked(picked===a.number?null:a.number)}>{text} <i className="sj-ayah-end">{indic(a.number)}</i> </span>})}
    </p>}
    {showTr&&<p className="sj-credit">ترجمة معاني القرآن: {tr.by} · من {tr.via||'QuranEnc'}</p>}
    <nav className="sj-reader-nav">
     {current<114&&<button type="button" className="sj-btn ghost" onClick={()=>go(current+1)}><ChevronRight size={16}/>سورة {SURAHS[current].name}</button>}
     {current>1&&<button type="button" className="sj-btn ghost" onClick={()=>go(current-1)}>سورة {SURAHS[current-2].name}<ChevronLeft size={16}/></button>}
    </nav>
   </>}
  </div>
  <div className="sj-reader-bar sj-glass">
   {picked?<><span className="sj-reader-pick">الآية {ar(picked)}</span>
    <button type="button" className="sj-btn" onClick={()=>mark(picked)}><BookmarkCheck size={17}/>وصلتُ إلى هنا</button>
    <button type="button" className="sj-btn ghost" onClick={()=>playing===picked?stop():play(picked)}>{playing===picked?<Pause size={17}/>:<Play size={17}/>}استمع</button>
    <button type="button" className="sj-btn ghost" onClick={()=>setTafsir(picked)}><BookText size={17}/>تفسير</button>
    <button type="button" className="sj-icon" aria-label="إلغاء" onClick={()=>setPicked(null)}><X size={17}/></button></>
   :<>{playing?<button type="button" className="sj-btn" onClick={stop}><Pause size={17}/>أوقف التلاوة</button>:<button type="button" className="sj-btn" onClick={()=>play(1)}><Play size={17}/>استمع للسورة</button>}
    <select className="sj-select" value={reciter} onChange={e=>{const id=e.target.value;stop();update(st=>({...st,reciter:id}))}} aria-label="القارئ">{RECITERS.map(r=><option key={r.id} value={r.id}>{reciterName(r.id)}</option>)}</select>
    {dl.job?<button type="button" className="sj-icon sj-dl-busy" aria-label="أوقف التحميل" onClick={dl.stop}><span>{ar(Math.floor(dl.job.done/dl.job.total*100))}%</span><X size={14}/></button>
    :keptHere>=(s?.count||1)?<span className="sj-icon sj-kept" role="img" aria-label="السورة محمّلة على جهازك"><Check size={17}/></span>
    :<button type="button" className="sj-icon" aria-label="حمّل السورة لتستمع إليها دون اتصال" onClick={()=>dl.start('s'+current,reciter,[current])}><Download size={17}/></button>}
    <span className="sj-reader-hint">{saved||dl.msg||(mode==='pages'?'اضغط على كلمة لتختار آيتها':'اضغط على آية لتحدّد موضع وقوفك أو تستمع إليها')}</span></>}
  </div>
  {tafsir&&s&&<TafsirPanel surah={current} ayah={tafsir} ayahText={s.ayahs[tafsir-1].text} onAyah={n=>{setTafsir(n);setPicked(n)}} onClose={()=>setTafsir(null)}/>}
 </Sheet>;
}

/* ───────── إنجازك ───────── */
type Memory={total:number;full:number;bySurah:Record<number,number>;last:{surah:number;ayah:number}|null;raw:{surah:number;ranges:Range[]}[]};
/** For a student of a mosque: what the teacher approved as memorised, read from the mosque's records. */
function useMemory(user:AppUser){
 const [memory,setMemory]=useState<Memory|null>(null);
 useEffect(()=>{if(user?.role!=='student')return;let live=true;
  fetch('/api/auth/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{const u=d?.user;if(!u?.student_id||!u?.mosque_id)return null;
   return fetch('/api/student-profile?'+new URLSearchParams({mosque:u.mosque_id,student_id:u.student_id}),{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null)})
  .then((d:any)=>{if(!live||!d||!Array.isArray(d.memory))return;const bySurah:Record<number,number>={};let total=0,full=0,last:Memory['last']=null,lastAt='';
   for(const m of d.memory){const n=rangeCount(m.ranges);if(!n)continue;bySurah[m.surah]=n;total+=n;if(n>=SURAHS[m.surah-1].count)full++;
    if(String(m.updated_at||'')>=lastAt){lastAt=String(m.updated_at||'');const end=Math.max(...m.ranges.map((r:number[])=>r[1]));last={surah:m.surah,ayah:Math.min(SURAHS[m.surah-1].count,end)}}}
   setMemory({total,full,bySurah,last,raw:d.memory.filter((m:any)=>Array.isArray(m.ranges)).map((m:any)=>({surah:Number(m.surah),ranges:m.ranges}))})}).catch(()=>{});
  return()=>{live=false}},[user?.role]);
 return memory;
}
function Progress({me,memory}:{me:MeState;memory:Memory|null}){
 const today=beirutToday();let week=0;for(let i=0;i<7;i++)week+=me.days[addDays(today,-i)]?.ayahs||0;
 const month=Object.entries(me.days).filter(([d])=>d.startsWith(today.slice(0,7))).reduce((n,[,d])=>n+(d.ayahs||0),0);
 const done=new Set(me.wirdDone||[]).size,total=me.khatmaOn?Math.ceil(TOTAL_AYAHS/dailyTarget(me.plan)):0;
 return <section className="sj-glass sj-card sj-progress-card">
  <div className="sj-card-head"><h3>إنجازك</h3><Trophy size={18}/></div>
  <div className="sj-trio">
   <div className="sj-stat"><strong>{ar(week)}</strong><span>آية هذا الأسبوع</span></div>
   <div className="sj-stat"><strong>{ar(month)}</strong><span>آية هذا الشهر</span></div>
   {me.khatmaOn?<div className="sj-stat gold"><strong>{ar(done)}<small>/{ar(total)}</small></strong><span>ورد من الختمة</span></div>
    :<div className="sj-stat"><strong>{ar(Math.round(me.khatmaAyahs/TOTAL_AYAHS*100))}٪</strong><span>من الختمة</span></div>}
  </div>
  {memory&&<p className="sj-memory-line"><Brain size={16}/><span>{`حفظك المعتمد: ${ar(memory.total)} آية، ${ar(memory.full)} سورة كاملة`}</span></p>}
 </section>;
}
