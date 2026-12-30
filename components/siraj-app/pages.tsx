'use client';
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {SURAHS,juzFor} from '../../lib/quran';
import {ar} from './shared';

/* Madina mushaf pages (KFGQPC V2, 1421H print) and tajweed text, both from QUL (qul.tarteel.ai).
   Page layout and word glyphs are bundled in /quran/v2; each page's glyph font comes from QUL's CDN through /qfont.
   The coloured tajweed pages use QUL's QPC V4 tajweed fonts: same 15-line layout and same glyph codes as V2,
   only the font differs, so one page file serves both. */

type Seg=[number,number,string[]];
type Line={t:'s';s:number}|{t:'b'}|{t:'a';c:0|1;w:Seg[]};
type PageData={p:number;l:Line[]};
const once=<T,>(cache:Map<string,Promise<T>>,key:string,make:()=>Promise<T>)=>{let p=cache.get(key);if(!p){p=make().catch(e=>{cache.delete(key);throw e});cache.set(key,p)}return p};
const json=<T,>(url:string)=>fetch(url).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json() as Promise<T>});
const files=new Map<string,Promise<unknown>>();
const loadIndex=()=>once(files,'idx',()=>json<number[][]>('/quran/v2/index.json')) as Promise<number[][]>;
const loadPage=(p:number)=>once(files,'p'+p,()=>json<PageData>(`/quran/v2/${p}.json`)) as Promise<PageData>;
type Ver='v2'|'v4';
const loadFont=(p:number,v:Ver)=>once(files,'f'+v+p,()=>new FontFace(`qpc-${v}-p${p}`,`url(/qfont/${v}/p${p}.woff2) format("woff2")`,{display:'block'}).load().then(f=>{document.fonts.add(f)})) as Promise<void>;
/**
 * Each mushaf line must fit the page width. Some pages carry longer lines than the
 * font size allows, so after the page font loads (and whenever the page resizes)
 * the lines get one shared scale that keeps the widest line inside the page.
 */
function useFitLines(ref:{current:HTMLDivElement|null},key:unknown){
 useLayoutEffect(()=>{const box=ref.current;if(!box)return;
  const fit=()=>{box.style.setProperty('--fit','1');let worst=1;
   box.querySelectorAll<HTMLElement>('.sj-mline:not(.sj-mline-surah):not(.sj-mline-basmala)').forEach(line=>{
    const room=line.clientWidth;if(!room)return;let used=0;line.childNodes.forEach(n=>{if(n instanceof HTMLElement)used+=n.getBoundingClientRect().width});
    if(used>room)worst=Math.min(worst,room/used)});
   if(worst<1)box.style.setProperty('--fit',String(Math.floor(worst*1000)/1000-0.004))};
  fit();const ro=new ResizeObserver(fit);ro.observe(box);document.fonts?.ready.then(fit).catch(()=>{});
  return()=>ro.disconnect()},[key]);
}
const BASMALA='بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

export function MushafPages({surah,ayah,picked,playing,color,onPick,onSurah,onPage}:{surah:number;ayah:number;picked:number|null;playing:number|null;color:boolean;onPick:(s:number,a:number)=>void;onSurah:(s:number)=>void;onPage?:(page:number,surah:number,ayah:number)=>void}){
 const ver:Ver=color?'v4':'v2';
 const [shownVer,setShownVer]=useState<Ver>(ver);
 const [idx,setIdx]=useState<number[][]|null>(null),[page,setPage]=useState(0),[data,setData]=useState<PageData|null>(null),[err,setErr]=useState('');
 const touch=useRef<number|null>(null),lines=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{loadIndex().then(i=>{setIdx(i);setPage(i[surah-1]?.[Math.max(1,ayah)-1]||1)}).catch(()=>setErr('تعذّر تحميل صفحات المصحف، تأكّد من الاتصال بالإنترنت'))},[]);
 useEffect(()=>{if(!idx||!playing)return;const p=idx[surah-1]?.[playing-1];if(p&&p!==page)setPage(p)},[playing,surah]);
 useEffect(()=>{if(!page)return;let live=true;setErr('');
  Promise.all([loadPage(page),loadFont(page,ver)]).then(([d])=>{if(!live)return;setData(d);setShownVer(ver);
   const here=new Set<number>();d.l.forEach(l=>{if(l.t==='s')here.add(l.s);if(l.t==='a')l.w.forEach(w=>here.add(w[0]))});
   const first=d.l.find(l=>l.t==='a') as {w:Seg[]}|undefined;
   if(first)onPage?.(page,first.w[0][0],first.w[0][1]);
   if(!here.has(surah)&&first)onSurah(first.w[0][0])})
  .catch(()=>{if(live)setErr('تعذّر تحميل الصفحة، تأكّد من الاتصال بالإنترنت')});
  [page+1,page-1,page+2].filter(p=>p>=1&&p<=604).forEach(p=>{loadPage(p).catch(()=>{});loadFont(p,ver).catch(()=>{})});
  return()=>{live=false}},[page,ver]);
 const turn=(d:number)=>setPage(p=>Math.min(604,Math.max(1,p+d)));
 const shown=data&&data.p===page?data:null;
 useFitLines(lines,shown&&shownVer);
 const firstAyah=shown?.l.find(l=>l.t==='a') as {w:Seg[]}|undefined;
 const names=shown?[...new Set(shown.l.flatMap(l=>l.t==='a'?l.w.map(w=>w[0]):l.t==='s'?[l.s]:[]))].map(s=>SURAHS[s-1].name).join(' · '):'';
 return <div className="sj-mpage-wrap" onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{const x=touch.current;touch.current=null;if(x===null)return;const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>60)turn(dx>0?1:-1)}}>
  {err&&<p className="sj-error">{err}</p>}
  {!shown&&!err&&<p className="sj-muted" role="status">جارٍ تحميل الصفحة…</p>}
  {shown&&<article className="sj-mpage" aria-label={`صفحة ${page}`}>
   <header className="sj-mpage-head"><span className="sj-surah-name">{names}</span><span>الجزء {ar(firstAyah?juzFor(firstAyah.w[0][0],firstAyah.w[0][1]):1)}</span></header>
   <div className={'sj-mpage-lines'+(shownVer==='v4'?' color':'')} ref={lines} style={{fontFamily:`qpc-${shownVer}-p${page}`}}>
    {shown.l.map((l,i)=>l.t==='s'?<div key={i} className="sj-mline sj-mline-surah"><span className="sj-surah-name">سورة {SURAHS[l.s-1].name}</span></div>
     :l.t==='b'?<div key={i} className="sj-mline sj-mline-basmala">{BASMALA}</div>
     :<div key={i} className={'sj-mline'+(l.c?' c':'')}>{l.w.flatMap(([s,a,ws])=>ws.map((g,k)=><span key={s+':'+a+':'+k} className={s===surah&&a===picked?'picked':s===surah&&a===playing?'playing':''} onClick={()=>onPick(s,a)}>{g}</span>))}</div>)}
   </div>
   <footer className="sj-mpage-foot">{ar(page)}</footer>
  </article>}
  <nav className="sj-mpage-nav">
   <button type="button" className="sj-btn ghost" disabled={page>=604} onClick={()=>turn(1)}><ChevronRight size={16}/>الصفحة التالية</button>
   <button type="button" className="sj-btn ghost" disabled={page<=1} onClick={()=>turn(-1)}>الصفحة السابقة<ChevronLeft size={16}/></button>
  </nav>
  <p className="sj-credit">{shownVer==='v4'?'مصحف المدينة الملوّن بأحكام التجويد، مجمع الملك فهد · من مكتبة QUL':'مصحف المدينة، طبعة ١٤٢١هـ، مجمع الملك فهد · من مكتبة QUL'}</p>
 </div>;
}

type Part=[string,string];
const loadTajweed=(s:number)=>once(files,'t'+s,()=>json<Part[][]>(`/quran/tajweed/${s}.json`)) as Promise<Part[][]>;
export const TAJWEED_KEY:[string,string][]=[['tj-ghunnah','غنّة'],['tj-ikhafa','إخفاء'],['tj-idgham_ghunnah','إدغام بغنّة'],['tj-idgham_wo_ghunnah','إدغام بلا غنّة'],['tj-iqlab','إقلاب'],['tj-qalaqah','قلقلة'],['tj-madda_normal','مدّ طبيعي'],['tj-madda_obligatory_mottasel','مدّ واجب أو جائز'],['tj-madda_necessary','مدّ لازم'],['tj-ham_wasl','لا يُلفظ']];

export function TajweedText({surah,size,picked,playing,mark,onPick,after}:{surah:number;size:number;picked:number|null;playing:number|null;mark:number;onPick:(a:number)=>void;after?:(a:number)=>ReactNode}){
 const [ayahs,setAyahs]=useState<{s:number;a:Part[][]}|null>(null),[err,setErr]=useState('');
 useEffect(()=>{let live=true;setErr('');loadTajweed(surah).then(a=>{if(live)setAyahs({s:surah,a})}).catch(()=>{if(live)setErr('تعذّر تحميل التجويد، تأكّد من الاتصال بالإنترنت')});return()=>{live=false}},[surah]);
 const indic=(n:number)=>new Intl.NumberFormat('ar-EG').format(n);
 if(err)return <p className="sj-error">{err}</p>;
 if(!ayahs||ayahs.s!==surah)return <p className="sj-muted" role="status">جارٍ تحميل التجويد…</p>;
 return <>
  <details className="sj-tj-key"><summary>ألوان التجويد</summary><div>{TAJWEED_KEY.map(([c,t])=><span key={c} className={c}>{t}</span>)}</div></details>
  {(()=>{const one=(parts:Part[],n:number)=><span key={n} data-ayah={n} className={(picked===n?'picked ':'')+(playing===n?'playing ':'')+(mark===n+1?'mark ':'')} onClick={()=>onPick(n)}>
    {parts.map(([k,t],j)=>k?<b key={j} className={'tj-'+k}>{t}</b>:t)} <i className="sj-ayah-end">{indic(n)}</i> </span>;
   return after?<div className="sj-tr-list">{ayahs.a.map((parts,i)=><div key={i} className="sj-tr-row"><p className="sj-ayahs sj-tajweed" style={{fontSize:size}}>{one(parts,i+1)}</p>{after(i+1)}</div>)}</div>
    :<p className="sj-ayahs sj-tajweed" style={{fontSize:size}}>{ayahs.a.map((parts,i)=>one(parts,i+1))}</p>})()}
  <p className="sj-credit">تجويد مجمع الملك فهد (QPC Hafs) · من مكتبة QUL</p>
 </>;
}
