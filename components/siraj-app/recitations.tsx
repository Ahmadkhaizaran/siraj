'use client';
import {useEffect,useRef,useState} from 'react';
import {Headphones,Download,Check,Trash2,X,Pause} from 'lucide-react';
import {SURAHS} from '../../lib/quran';
import {ar,Sheet} from './shared';

/**
 * Recitations come per ayah from EveryAyah and play in the reader's browser.
 * "Download" keeps the files on this phone only (the browser's Cache Storage),
 * so they play without internet. Siraj's own server stores and serves none of them.
 */
export type Reciter={id:string;name:string;style:string};
export const RECITERS:Reciter[]=[
 {id:'Husary_128kbps',name:'محمود خليل الحصري',style:'مرتّل'},
 {id:'Minshawy_Murattal_128kbps',name:'محمد صدّيق المنشاوي',style:'مرتّل'},
 {id:'Hudhaify_128kbps',name:'علي بن عبد الرحمن الحذيفي',style:'مرتّل'},
 {id:'Abdurrahmaan_As-Sudais_64kbps',name:'عبد الرحمن السديس',style:'مرتّل'},
 {id:'Ghamadi_40kbps',name:'سعد الغامدي',style:'مرتّل'},
 {id:'MaherAlMuaiqly128kbps',name:'ماهر المعيقلي',style:'مرتّل'},
 {id:'Yasser_Ad-Dussary_128kbps',name:'ياسر الدوسري',style:'مرتّل'},
 {id:'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',name:'أحمد بن علي العجمي',style:'مرتّل'},
 {id:'khalefa_al_tunaiji_64kbps',name:'خليفة الطنيجي',style:'مرتّل'},
 {id:'Abdul_Basit_Murattal_192kbps',name:'عبد الباسط عبد الصمد',style:'مرتّل'},
 {id:'Husary_128kbps_Mujawwad',name:'محمود خليل الحصري',style:'مجوّد'},
 {id:'Minshawy_Mujawwad_192kbps',name:'محمد صدّيق المنشاوي',style:'مجوّد'},
 {id:'Abdul_Basit_Mujawwad_128kbps',name:'عبد الباسط عبد الصمد',style:'مجوّد'},
 /* The meanings read in English (Saheeh International), ayah by ayah. */
 {id:'English/Sahih_Intnl_Ibrahim_Walk_192kbps',name:'إبراهيم ووك',style:'ترجمة إنجليزية'},
];
export const DEFAULT_RECITER=RECITERS[0].id;
/** A saved reciter that is no longer offered falls back to the default. */
export const usableReciter=(id?:string)=>id&&RECITERS.some(r=>r.id===id)?id:DEFAULT_RECITER;
export const reciterName=(id:string)=>{const r=RECITERS.find(x=>x.id===id);return r?(r.style!=='مرتّل'?r.name+' ('+r.style+')':r.name):RECITERS[0].name};
export const audioUrl=(r:string,s:number,a:number)=>`https://everyayah.com/data/${r}/${String(s).padStart(3,'0')}${String(a).padStart(3,'0')}.mp3`;

const CACHE='siraj-recitations-v1';
const TOTAL=SURAHS.reduce((n,s)=>n+s.count,0);
const hasCache=()=>typeof caches!=='undefined';

/** The URL to give an <audio> element: the copy kept on this phone if there is one, else the internet file. */
export async function audioSrc(r:string,s:number,a:number):Promise<{src:string;local:boolean}>{
 const url=audioUrl(r,s,a);
 if(hasCache()){try{const c=await caches.open(CACHE);const hit=await c.match(url);if(hit){const b=await hit.blob();if(b.size)return {src:URL.createObjectURL(b),local:true}}}catch{}}
 return {src:url,local:false};
}
/** How many ayahs of this reciter are kept on this phone. */
export async function keptCount(r:string,surah?:number):Promise<number>{
 if(!hasCache())return 0;
 try{const c=await caches.open(CACHE);const keys=await c.keys();const pre=`https://everyayah.com/data/${r}/`+(surah?String(surah).padStart(3,'0'):'');return keys.filter(k=>k.url.startsWith(pre)).length}catch{return 0}
}
export async function removeKept(r:string){
 if(!hasCache())return;const c=await caches.open(CACHE);const keys=await c.keys();
 await Promise.all(keys.filter(k=>k.url.startsWith(`https://everyayah.com/data/${r}/`)).map(k=>c.delete(k)));
}
/** Downloads the listed surahs, four files at a time, skipping files already kept. */
export async function download(r:string,surahs:number[],onStep:(done:number,total:number)=>void,signal:AbortSignal):Promise<void>{
 if(!hasCache())throw Error('لا يستطيع هذا المتصفح حفظ التلاوات');
 const c=await caches.open(CACHE);
 const urls=surahs.flatMap(s=>Array.from({length:SURAHS[s-1].count},(_,i)=>audioUrl(r,s,i+1)));
 const have=new Set((await c.keys()).map(k=>k.url));
 let done=0,failed=0;const todo=urls.filter(u=>{if(have.has(u)){done++;return false}return true});onStep(done,urls.length);
 let next=0;
 const worker=async()=>{while(next<todo.length&&!signal.aborted){const u=todo[next++];
  try{const res=await fetch(u,{mode:'cors',signal});if(!res.ok)throw Error();await c.put(u,res);done++}
  catch(e){if(signal.aborted)return;failed++;if(failed>12)throw Error('تأوقف التحميل. تأكّد من الاتصال بالإنترنت وحاول مرة أخرى')}
  onStep(done,urls.length)}};
 await Promise.all([worker(),worker(),worker(),worker()]);
 if(signal.aborted)throw Error('أوقفتَ التحميل');
 if(failed)throw Error(`حُمّلت كلّها إلا ${ar(failed)} آية، حاول مرة أخرى لإكمالها`);
}

/** Small hook for one download at a time, with progress and stop. */
export function useDownload(){
 const [job,setJob]=useState<{key:string;done:number;total:number}|null>(null),[msg,setMsg]=useState('');
 const ctl=useRef<AbortController|null>(null);
 useEffect(()=>()=>ctl.current?.abort(),[]);
 const start=async(key:string,r:string,surahs:number[],after?:()=>void)=>{
  ctl.current?.abort();const c=new AbortController();ctl.current=c;setMsg('');setJob({key,done:0,total:1});
  try{await download(r,surahs,(done,total)=>setJob({key,done,total}),c.signal);setMsg('اكتمل التحميل، وتعمل دون اتصال')}
  catch(e:any){setMsg(e?.message||'تعذّر التحميل')}
  finally{if(ctl.current===c){ctl.current=null;setJob(null)}after?.()}
 };
 const stop=()=>ctl.current?.abort();
 return {job,msg,start,stop,setMsg};
}

/** «التلاوات»: pick your reciter, listen to a sample, keep the whole mushaf on the phone. */
export function RecitationsSheet({value,onPick,onClose}:{value:string;onPick:(id:string)=>void;onClose:()=>void}){
 const [kept,setKept]=useState<Record<string,number>>({});const dl=useDownload();
 const [sample,setSample]=useState<string|null>(null);const audio=useRef<HTMLAudioElement|null>(null);
 const refresh=()=>Promise.all(RECITERS.map(async r=>[r.id,await keptCount(r.id)] as const)).then(v=>setKept(Object.fromEntries(v)));
 useEffect(()=>{refresh();return()=>{audio.current?.pause()}},[]);
 const listen=async(id:string)=>{audio.current?.pause();if(sample===id){setSample(null);return}
  const {src}=await audioSrc(id,1,1);const a=new Audio(src);audio.current=a;setSample(id);a.onended=()=>setSample(null);a.onerror=()=>setSample(null);a.play().catch(()=>setSample(null))};
 return <Sheet full title="التلاوات" onClose={onClose}>
  <div className="sj-recite">
   <p className="sj-muted">اختر القارئ الذي تحب أن تسمعه في المصحف. إذا حمّلت المصحف كاملًا، يعمل دون اتصال على هذا الجهاز.</p>
   <ul className="sj-glass sj-reciters">{RECITERS.map(r=>{const k=kept[r.id]||0,full=k>=TOTAL,mine=value===r.id,busy=dl.job?.key===r.id;
    return <li key={r.id} className={mine?'on':''}>
     <button type="button" className="sj-reciter-pick" onClick={()=>onPick(r.id)} aria-pressed={mine}>
      <span className="sj-reciter-check" aria-hidden="true">{mine?<Check size={16}/>:null}</span>
      <span className="sj-index-name"><b>{r.name}</b><small>{r.style}{full?' · محمّل كاملًا':k?` · محمّل ${ar(Math.max(1,Math.round(k/TOTAL*100)))}%`:''}</small></span>
     </button>
     <button type="button" className="sj-icon" aria-label={(sample===r.id?'وقّف ':'اسمع ')+r.name} onClick={()=>listen(r.id)}>{sample===r.id?<Pause size={18}/>:<Headphones size={18}/>}</button>
     {busy?<button type="button" className="sj-icon sj-dl-busy" aria-label="أوقف التحميل" onClick={dl.stop}><span>{ar(Math.floor(dl.job!.done/dl.job!.total*100))}%</span><X size={14}/></button>
     :full?<button type="button" className="sj-icon" aria-label={'احذف التحميل '+r.name} onClick={()=>removeKept(r.id).then(refresh)}><Trash2 size={17}/></button>
     :<button type="button" className="sj-icon sj-dl" aria-label={'حمّل المصحف كاملًا بصوت '+r.name} disabled={!!dl.job} onClick={()=>dl.start(r.id,r.id,SURAHS.map(s=>s.id),refresh)}><Download size={18}/></button>}
    </li>})}</ul>
   {dl.msg&&<p className="sj-muted" role="status">{dl.msg}</p>}
   <p className="sj-credit">التلاوات من موقع EveryAyah. يأخذ التحميل الكامل مساحة كبيرة (مئات الميغابايت)، فأبقِ الصفحة مفتوحة حتى ينتهي.</p>
  </div>
 </Sheet>;
}
