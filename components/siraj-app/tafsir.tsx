'use client';
import {useEffect,useState} from 'react';
import {X,ChevronRight,ChevronLeft} from 'lucide-react';
import {SURAHS} from '../../lib/quran';
import {ar,Segmented} from './shared';
import {transFor,loadTranslation} from '../../lib/translations';
import {lang} from '../../lib/i18n';

/**
 * Tafsir al-Muyassar and Tafsir al-Tabari, from the Quranic Universal Library (QUL) exports,
 * kept inside Siraj under /tafsir so they load from our own site.
 */
export type TafsirKind='muyassar'|'tabari'|'tr';
const KEY='siraj:tafsir';
const muyassarCache=new Map<number,Promise<Record<string,string>>>();
const loadMuyassar=(s:number)=>{if(!muyassarCache.has(s))muyassarCache.set(s,fetch(`/tafsir/muyassar/${s}.json`).then(r=>{if(!r.ok)throw Error();return r.json() as Promise<Record<string,string>>}).catch(e=>{muyassarCache.delete(s);throw e}));return muyassarCache.get(s)!};
async function loadText(kind:TafsirKind,s:number,a:number):Promise<string>{
 if(kind==='tr'){const t=await loadTranslation(transFor(lang()).code,s);return t[a-1]||''}
 if(kind==='muyassar'){const m=await loadMuyassar(s);return m[String(a)]||''}
 const r=await fetch(`/tafsir/tabari/${s}/${a}.json`);if(r.status===404)return '';if(!r.ok)throw Error();return ((await r.json()) as {t:string}).t||'';
}

/** Turns the plain text into paragraphs; Muyassar's surah intro comes before «[التفسير]». */
function Body({text}:{text:string}){
 const parts=text.split('[التفسير]');const intro=parts.length>1?parts[0].trim():'';const main=(parts.length>1?parts.slice(1).join(' '):text).trim();
 const paras=(t:string)=>t.split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);
 return <>
  {intro&&<details className="sj-tafsir-intro"><summary>عن السورة</summary>{paras(intro).map((p,i)=><p key={i}>{p}</p>)}</details>}
  {paras(main).map((p,i)=><p key={i}>{p}</p>)}
 </>;
}

export function TafsirPanel({surah,ayah,ayahText,onAyah,onClose}:{surah:number;ayah:number;ayahText:string;onAyah:(n:number)=>void;onClose:()=>void}){
 const [kind,setKind]=useState<TafsirKind>(()=>{try{const k=localStorage.getItem(KEY);return k==='tabari'||k==='tr'?k:lang()!=='ar'?'tr':'muyassar'}catch{return 'muyassar'}});
 const tr=transFor(lang());
 const [text,setText]=useState<string|null>(null),[err,setErr]=useState('');
 const count=SURAHS[surah-1].count;
 useEffect(()=>{let live=true;setText(null);setErr('');loadText(kind,surah,ayah).then(t=>{if(live)setText(t)}).catch(()=>{if(live)setErr('تعذّر تحميل التفسير، تأكّد من الاتصال بالإنترنت')});return()=>{live=false}},[kind,surah,ayah]);
 const pick=(k:TafsirKind)=>{setKind(k);try{localStorage.setItem(KEY,k)}catch{}};
 return <div className="sj-tafsir" role="dialog" aria-label={'تفسير الآية '+ar(ayah)}>
  <header className="sj-tafsir-head">
   <button type="button" className="sj-icon" aria-label="إغلاق التفسير" onClick={onClose}><X size={18}/></button>
   <b>تفسير الآية {ar(ayah)}</b>
   <span className="sj-tafsir-nav">
    <button type="button" className="sj-icon" aria-label="الآية السابقة" disabled={ayah<=1} onClick={()=>onAyah(ayah-1)}><ChevronRight size={18}/></button>
    <button type="button" className="sj-icon" aria-label="الآية التالية" disabled={ayah>=count} onClick={()=>onAyah(ayah+1)}><ChevronLeft size={18}/></button>
   </span>
  </header>
  <Segmented label="التفسير" value={kind} onChange={pick} options={[['muyassar','الميسّر'],['tabari','الطبري للمتقدّمين'],['tr','الترجمة']]}/>
  {kind==='tabari'&&<p className="sj-hint sj-tafsir-level">تفسير موسّع للمتقدّمين. إن كنت في البداية، فالميسّر أسهل.</p>}
  <div className="sj-tafsir-body">
   <p className="sj-tafsir-ayah">{ayahText}</p>
   {err?<p className="sj-error">{err}</p>:text===null?<p className="sj-muted" role="status">جارٍ تحميل التفسير…</p>:text?(kind==='tr'?<div className="sj-tafsir-text sj-tr" lang={tr.code} dir="auto"><p>{text}</p></div>:<div className="sj-tafsir-text"><Body text={text}/></div>):<p className="sj-muted">لا يوجد تفسير لهذه الآية في هذا الكتاب، انظر الآية التي قبلها أو بعدها.</p>}
   <p className="sj-credit">{kind==='tr'?<>ترجمة معاني القرآن: {tr.by} · من {tr.via||'QuranEnc'}</>:<>{kind==='tabari'?'جامع البيان عن تأويل آي القرآن، للإمام الطبري':'التفسير الميسّر، مجمع الملك فهد'} · من مكتبة QUL</>}</p>
  </div>
 </div>;
}
