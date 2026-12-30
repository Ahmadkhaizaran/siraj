'use client';
/**
 * Personal worship log for the Siraj app («سراج لي»). Kept only on this device
 * (localStorage), so it works for anyone, with or without a mosque account.
 */
import {useCallback,useEffect,useState} from 'react';
import {SURAHS} from './quran';

export type PrayerMark=0|1|2; // 0 not yet · 1 prayed · 2 prayed in congregation
export type DayLog={
 prayers?:Record<string,PrayerMark>;
 sunnah?:Record<string,boolean>;
 fast?:boolean;
 adhkar?:Record<string,boolean>;
 ayahs?:number;
 tasbeeh?:number;
 qada?:'owed'|'made'; // a Ramadan day not fasted (owed), or a day fasted to make one up (made)
 wird?:boolean; // «أتممت وردي اليوم» pressed (once a day)
};
export type MeState={
 v:1;
 city:string;
 coords?:{lat:number;lng:number};
 name?:string;
 age?:number;
 welcomeStep?:number; // where the first-open steps stopped when the language changed
 fontSize?:number;
 reciter?:string;
 readMode?:'pages'|'tajweed'|'text';lang?:'ar'|'en'|'tr'|'fa'|'hi'|'id'|'fr'|'it'|'es'|'ru';trans?:boolean;pageColor?:boolean;onboarded?:boolean;
 savedAt?:number; // last change on this device, for syncing with the account
 plan:number; // days for one khatma
 khatmaStart?:string;
 khatmaAyahs:number; // ayahs read since the khatma started
 khatmaOn?:boolean; // a planned khatma (start date + length) is running
 wirdDone?:number[]; // which daily portions of that khatma are marked done
 qada?:number; // fasting days still owed
 qadaSeen?:string; // month (YYYY-MM) the reminder about them was last shown
 pos:{surah:number;ayah:number};
 lastPage?:{page:number;surah:number;ayah:number}; // last mushaf page opened
 look?:'white'|'cream'|'night'|'phone'; uiSize?:'phone'|'small'|'normal'|'large'|'larger'; seasonal?:boolean;
 awake?:boolean; mushafLook?:'app'|'white'|'cream'|'night';
 days:Record<string,DayLog>;
};
const KEY='siraj:me:v1';
const fresh=():MeState=>({v:1,city:'saida',plan:30,khatmaAyahs:0,pos:{surah:1,ayah:1},days:{}});
export const TOTAL_AYAHS=6236;
const STARTS:number[]=(()=>{let n=0;return SURAHS.map(s=>{const at=n;n+=s.count;return at})})();
/** Position of an ayah in the whole mushaf, from 0. */
export const ayahIndex=(surah:number,ayah:number)=>STARTS[surah-1]+ayah-1;
export const fromIndex=(index:number)=>{let s=SURAHS.length;while(s>1&&STARTS[s-1]>index)s--;return {surah:s,ayah:index-STARTS[s-1]+1}};
export const dailyTarget=(plan:number)=>Math.ceil(TOTAL_AYAHS/Math.max(1,plan));

export const beirutToday=(at=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);

function read():MeState{
 try{const raw=localStorage.getItem(KEY);if(!raw)return fresh();const v=JSON.parse(raw);return {...fresh(),...v,days:v.days||{}}}catch{return fresh()}
}
let cache:MeState|null=null;const listeners=new Set<(s:MeState)=>void>();
// With an account, every change is also saved on the server (a short pause groups quick taps).
let syncing=false,timer:ReturnType<typeof setTimeout>|undefined;
function push(){
 if(!syncing||!cache)return;
 if(timer)clearTimeout(timer);
 timer=setTimeout(()=>{const data=cache;fetch('/api/account/data',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})}).catch(()=>{})},1500);
}
/** Starts saving to the signed-in account: takes the account's copy when it is newer, otherwise sends this device's. */
export async function startSync(){
 if(syncing)return;syncing=true;
 try{
  const r=await fetch('/api/account/data',{credentials:'same-origin',cache:'no-store'});if(!r.ok){syncing=false;return}
  const d:any=await r.json();const local=cache||read();
  if(d.data&&Number(d.updated_at)>(local.savedAt||0)){
   write({...fresh(),...d.data,days:d.data.days||{},lang:local.lang??d.data.lang,trans:local.trans??d.data.trans,onboarded:true,savedAt:Number(d.updated_at)},false);
  }else{if(!local.savedAt)local.savedAt=Date.now();cache=local;push()}
 }catch{syncing=false}
}
function write(next:MeState,mark=true){if(mark&&syncing)next.savedAt=Date.now();
 // keep about four months of days so the device copy stays small
 const keys=Object.keys(next.days).sort();if(keys.length>130)for(const k of keys.slice(0,keys.length-130))delete next.days[k];
 cache=next;try{localStorage.setItem(KEY,JSON.stringify(next))}catch{}
 listeners.forEach(fn=>fn(next));
 if(mark)push();
}
export function useMe(){
 const [state,setState]=useState<MeState|null>(null);
 useEffect(()=>{if(!cache)cache=read();setState(cache);const fn=(s:MeState)=>setState(s);listeners.add(fn);
  const storage=(e:StorageEvent)=>{if(e.key===KEY){cache=read();listeners.forEach(f=>f(cache!))}};window.addEventListener('storage',storage);
  return()=>{listeners.delete(fn);window.removeEventListener('storage',storage)}},[]);
 const update=useCallback((fn:(s:MeState)=>MeState)=>{const base=cache||read();write(fn(structuredClone(base)))},[]);
 const updateDay=useCallback((day:string,fn:(d:DayLog)=>DayLog)=>{update(s=>{s.days[day]=fn(s.days[day]||{});return s})},[update]);
 const reset=useCallback(()=>{const keep=cache||read();write({...fresh(),lang:keep.lang,onboarded:keep.onboarded})},[]);
 return {me:state,update,updateDay,reset};
}

/** Moves the reading mark; ayahs read forward are counted for today and for the khatma. */
export function markReading(s:MeState,day:string,surah:number,ayah:number):MeState{
 const from=ayahIndex(s.pos.surah,s.pos.ayah),to=ayahIndex(surah,ayah)+1;
 const gained=to>from?to-from:0;
 s.pos=to>=TOTAL_AYAHS?{surah:1,ayah:1}:fromIndex(to);
 if(!s.khatmaStart)s.khatmaStart=day;
 s.khatmaAyahs=Math.min(TOTAL_AYAHS,s.khatmaAyahs+gained);
 const d=s.days[day]||{};d.ayahs=(d.ayahs||0)+gained;s.days[day]=d;
 return s;
}

export const SUNNAH:[string,string,string][]=[
 ['fajr_before','سنّة الفجر','ركعتان قبل الفجر'],
 ['duha','الضحى','بعد الشروق بربع ساعة'],
 ['dhuhr','سنّة الظهر','أربع ركعات'],
 ['maghrib_after','بعدية المغرب','ركعتان'],
 ['isha_after','بعدية العشاء','ركعتان'],
 ['witr','الوتر','ركعة أو أكثر'],
 ['qiyam','قيام الليل','ولو ركعتين'],
];
export const FARD:[string,string][]=[['fajr','الفجر'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];

/* ───────── النقاط ───────── */
/** Points per act, as Siraj counts them. They start again at zero every month. Ramadan fasting is decided later, so it earns none for now. */
export const POINTS={fard:{fajr:10,dhuhr:5,asr:5,maghrib:5,isha:5} as Record<string,number>,sunnah:{fajr_before:5,duha:2,dhuhr:2,maghrib_after:2,isha_after:2,witr:2,qiyam:5} as Record<string,number>,fast:5};
export const POINT_ROWS:[string,string][]=[['صلاة الفجر','10'],['الظهر، العصر، المغرب، العشاء','5 لكل صلاة'],['سنّة الفجر','5'],['الضحى','2'],['سنّة الظهر، بعدية المغرب، بعدية العشاء، الوتر','2 لكل صلاة'],['قيام الليل، ولو ركعتين','5'],['صيام يوم بالأيام العادية','5']];
export function dayPoints(d:DayLog|undefined,ramadan:boolean){
 if(!d)return 0;let n=0;
 for(const [k,v] of Object.entries(d.prayers||{}))if(v)n+=POINTS.fard[k]||0;
 for(const [k,v] of Object.entries(d.sunnah||{}))if(v)n+=POINTS.sunnah[k]||0;
 if(d.fast&&!ramadan)n+=POINTS.fast;
 return n;
}
