'use client';
import {dateLocale} from '../../lib/i18n';
import {useEffect,useState,type ReactNode} from 'react';
import {X} from 'lucide-react';
import {createPortal} from 'react-dom';
import {CITIES,computePrayers,fromSchedule,type CalcPrayer} from '../../lib/prayer-calc';
import {beirutToday,type MeState} from '../../lib/siraj-me';
import {addDays} from '../../lib/islamic-calendar';

export type Row=Record<string,any>;
export type AppUser={id:string;name:string;role:string;mosque_id?:string|null;username?:string}|null;
export const ar=(n:number)=>new Intl.NumberFormat('en-US').format(n);
export const to12=(t:string)=>{const m=/^(\d{1,2}):(\d{2})/.exec(t);if(!m)return t;const h=Number(m[1]);return `${h%12||12}:${m[2]} ${h<12?'ص':'م'}`};
export const gregLabel=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString(dateLocale(),{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});
export const hijriFull=(day:string)=>new Intl.DateTimeFormat(dateLocale('islamic'),{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(day+'T12:00:00Z'));
export const hijriShort=(day:string)=>new Intl.DateTimeFormat(dateLocale('islamic'),{timeZone:'UTC',day:'numeric',month:'long'}).format(new Date(day+'T12:00:00Z'));
export const wait=(minutes:number)=>{if(minutes<1)return 'الآن';const h=Math.floor(minutes/60),m=minutes%60;if(!h)return `بعد ${ar(m)} دقيقة`;return `بعد ${h===1?'ساعة':h===2?'ساعتين':ar(h)+' ساعات'}${m?` و${ar(m)} دقيقة`:''}`};

/** The Siraj lamp (book + flame), drawn from the identity kit. */
export function SirajMark({size=28,light=false}:{size?:number;light?:boolean}){
 const page=light?'#FAF8F2':'#104D40';
 return <svg width={size} height={size*1.02} viewBox="0 0 100 102" aria-hidden="true">
  <path d="M0 43C20 46 38 56 46.5 75V102C36 95 24 91 14 89Q0 86 0 69V64C14 66 26 72 36 81C30 69 18 63 9 59C3 56 0 51 0 43Z" fill={page}/>
  <g transform="translate(100 0) scale(-1 1)"><path d="M0 43C20 46 38 56 46.5 75V102C36 95 24 91 14 89Q0 86 0 69V64C14 66 26 72 36 81C30 69 18 63 9 59C3 56 0 51 0 43Z" fill={page}/></g>
  <path d="M56 0C55 16 72 23 72 39C72 51 60 60 51 66C52 54 44 52 44 43C44 34 51 29 52 20C47 30 31 38 39 56C9 32 46 17 56 0Z" fill="#E5C486"/>
 </svg>;
}
/** Eight-point star (Rub el Hizb) that frames surah and juz numbers. */
/** Surah number in a small niche topped by the lamp's flame, after Siraj's mark; the number sits clear in the middle. */
export function StarNumber({n}:{n:number}){
 return <span className="sj-star" aria-hidden="true"><svg viewBox="0 0 40 44"><path className="sj-star-frame" d="M8 41V19C8 12.4 13.4 8 20 8s12 4.4 12 11v22Z"/><path className="sj-star-flame" d="M20 1.2c2.6 2.4 3.5 4.3 3.5 5.9 0 2-1.6 3.4-3.5 3.4s-3.5-1.4-3.5-3.4c0-1.6.9-3.5 3.5-5.9Z"/></svg><b>{ar(n)}</b></span>;
}
export function Ring({value,max,size=64,stroke=6,children}:{value:number;max:number;size?:number;stroke?:number;children?:ReactNode}){
 const r=(size-stroke)/2,c=2*Math.PI*r,p=max?Math.min(1,value/max):0;
 return <span className="sj-ring" style={{width:size,height:size}}><svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}><circle cx={size/2} cy={size/2} r={r} className="sj-ring-track" strokeWidth={stroke} fill="none"/><circle cx={size/2} cy={size/2} r={r} className="sj-ring-fill" strokeWidth={stroke} fill="none" strokeDasharray={c} strokeDashoffset={c*(1-p)} strokeLinecap="round" transform={`rotate(-90 ${size/2} ${size/2})`}/></svg><span>{children}</span></span>;
}
export function Segmented<T extends string>({value,options,onChange,label}:{value:T;options:[T,string][];onChange:(v:T)=>void;label:string}){
 return <div className="sj-seg" role="tablist" aria-label={label}>{options.map(([k,t])=><button key={k} type="button" role="tab" aria-selected={value===k} className={value===k?'on':''} onClick={()=>onChange(k)}>{t}</button>)}</div>;
}
/** Puts overlays at the top of the app, outside any glass card: on iPhone a fixed layer inside a blurred card gets trapped in that card. */
export function Layer({children}:{children:ReactNode}){
 const [el,setEl]=useState<Element|null>(null);
 useEffect(()=>{setEl(document.querySelector('.sj-app')||document.body)},[]);
 return el?createPortal(children,el):null;
}
/** Stops the page behind from scrolling while an overlay is open. */
export function useScrollLock(on=true){useEffect(()=>{if(!on)return;const h=document.documentElement;h.classList.add('sj-locked');return()=>h.classList.remove('sj-locked')},[on])}
export function Sheet({title,onClose,children,full=false,tools}:{title:string;onClose:()=>void;children:ReactNode;full?:boolean;tools?:ReactNode}){
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};document.addEventListener('keydown',fn);document.documentElement.classList.add('sj-locked');return()=>{document.removeEventListener('keydown',fn);document.documentElement.classList.remove('sj-locked')}},[onClose]);
 return <Layer><div className="sj-sheet-wrap" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <section className={'sj-sheet '+(full?'full':'')} role="dialog" aria-modal="true" aria-label={title}>
   {!full&&<span className="sj-grabber" aria-hidden="true"/>}
   <header><button type="button" className="sj-icon" aria-label="إغلاق" onClick={onClose}><X size={20}/></button><h2>{title}</h2><div className="sj-sheet-tools">{tools}</div></header>
   <div className="sj-sheet-body">{children}</div>
  </section>
 </div></Layer>;
}

export type DayPrayers={prayers:CalcPrayer[];source:string;approx:boolean;tomorrowFajr:CalcPrayer};
/** Prayer times: the mosque's published times for signed-in accounts, else computed for the chosen place. */
export function usePrayers(me:MeState|null,user:AppUser):DayPrayers|null{
 const [remote,setRemote]=useState<{prayers:CalcPrayer[];source:string}|null>(null);
 const today=beirutToday();
 useEffect(()=>{if(!user||user.role==='member')return;let live=true;
  fetch('/api/prayer-times',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{
   const s=d?.schedule;if(!live||!s?.prayers?.length)return;
   setRemote({prayers:fromSchedule(s.prayers,to12),source:s.mosque?'توقيت '+s.mosque:'توقيت مسجدك'});
  }).catch(()=>{});return()=>{live=false}},[user?.id]);
 if(!me)return null;
 const city=CITIES.find(c=>c.id===me.city)||CITIES[0];
 const lat=me.city==='here'&&me.coords?me.coords.lat:city.lat,lng=me.city==='here'&&me.coords?me.coords.lng:city.lng;
 const here=me.city==='here'&&!!me.coords,placeName=here?'موقعك':city.name;
 // Abroad, the day and the clock are the phone's own (London, for example), not Beirut's.
 const day=here?localDay():today,tz=(d:string)=>here?-new Date(d+'T12:00:00').getTimezoneOffset():undefined;
 const computed=computePrayers(day,lat,lng,tz(day)),tomorrowFajr=computePrayers(addDays(day,1),lat,lng,tz(addDays(day,1)))[0];
 if(remote)return {prayers:remote.prayers,source:remote.source,approx:false,tomorrowFajr};
 return {prayers:computed,source:'توقيت '+placeName+' · تقريبي',approx:true,tomorrowFajr};
}
export const localDay=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export function useNow(step=30000){const [now,setNow]=useState(()=>Date.now());useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),step);return()=>clearInterval(t)},[step]);return now}
