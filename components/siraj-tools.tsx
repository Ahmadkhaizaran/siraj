'use client';
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {Compass,LocateFixed,RotateCcw,Minus} from 'lucide-react';
import usePrayerDay from './use-prayer-day';
import {beirutDay,addDays,hijriParts,hijriLabel,islamicOccasions} from '../lib/islamic-calendar';
import {UNLIMITED} from '../lib/adhkar';

const ar=(n:number)=>new Intl.NumberFormat('ar-LB').format(n);
const dayName=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('ar-LB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'});

/* ───────── المسبحة ───────── */
export function Tasbeeh({userId}:{userId?:string}){
 const presets=[...UNLIMITED.map(([,t])=>t),'أستغفر الله'];
 const key=userId?'siraj:tasbeeh:'+userId+':'+beirutDay():null;
 const [phrase,setPhrase]=useState(presets[0]),[target,setTarget]=useState(33),[count,setCount]=useState(0),[total,setTotal]=useState(0),[ready,setReady]=useState(false);
 useEffect(()=>{try{const raw=key?localStorage.getItem(key):null;if(raw){const v=JSON.parse(raw);if(Number.isSafeInteger(v.total))setTotal(v.total);if(Number.isSafeInteger(v.count))setCount(v.count);if(typeof v.phrase==='string'&&presets.includes(v.phrase))setPhrase(v.phrase);if([33,99,100,0].includes(v.target))setTarget(v.target)}}catch{}setReady(true)},[key]);
 useEffect(()=>{if(!ready||!key)return;try{localStorage.setItem(key,JSON.stringify({count,total,phrase,target}))}catch{}},[count,total,phrase,target,ready,key]);
 const done=target>0&&count>=target;
 const tap=()=>{if(done)return;const next=count+1;setCount(next);setTotal(t=>t+1);if(target&&next===target&&'vibrate' in navigator)navigator.vibrate?.([60,40,60])};
 const ring=target?Math.min(1,count/target):(count%33)/33;
 return <section className="siraj-tool tasbeeh">
  <div className="page-heading"><div><h1>المسبحة</h1><p>اضغط على الحلقة مع كل تسبيحة. العدد يبقى محفوظًا على جهازك لليوم.</p></div></div>
  <div className="tasbeeh-phrases" role="radiogroup" aria-label="الذكر">{presets.map(p=><button type="button" role="radio" aria-checked={p===phrase} key={p} className={p===phrase?'is-on':''} onClick={()=>{setPhrase(p);setCount(0)}}>{p}</button>)}</div>
  <button type="button" className={'tasbeeh-bead'+(done?' is-done':'')} onClick={tap} aria-label={'تسبيحة، العدد '+count} style={{'--ring':ring} as CSSProperties}>
   <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" className="track"/><circle cx="60" cy="60" r="52" className="fill" pathLength={100} strokeDasharray={`${ring*100} 100`}/></svg>
   <span className="tasbeeh-phrase">{phrase}</span><strong>{ar(count)}</strong><small>{done?'اكتمل العدد':target?'من '+ar(target):'عدّ مفتوح'}</small>
  </button>
  <div className="tasbeeh-controls">
   <label className="field"><span>العدد</span><select value={target} onChange={e=>{setTarget(Number(e.target.value));setCount(0)}}><option value={33}>٣٣</option><option value={99}>٩٩</option><option value={100}>١٠٠</option><option value={0}>مفتوح</option></select></label>
   <button type="button" className="btn secondary" disabled={!count} onClick={()=>{setCount(c=>c-1);setTotal(t=>Math.max(0,t-1))}}><Minus size={16}/>تراجع</button>
   <button type="button" className="btn secondary" onClick={()=>setCount(0)}><RotateCcw size={16}/>من جديد</button>
  </div>
  <p className="tasbeeh-total">مجموع تسبيحك اليوم: <strong>{ar(total)}</strong></p>
 </section>;
}

/* ───────── القبلة ───────── */
const KAABA={lat:21.4225,lng:39.8262},SAIDA={lat:33.5571,lng:35.3729};
function bearingTo(from:{lat:number;lng:number}){const r=Math.PI/180,φ1=from.lat*r,φ2=KAABA.lat*r,Δ=(KAABA.lng-from.lng)*r;const y=Math.sin(Δ)*Math.cos(φ2),x=Math.cos(φ1)*Math.sin(φ2)-Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δ);return (Math.atan2(y,x)/r+360)%360}
export function Qibla(){
 const [place,setPlace]=useState<{lat:number;lng:number;label:string}>({...SAIDA,label:'صيدا (افتراضي)'}),[heading,setHeading]=useState<number|null>(null),[msg,setMsg]=useState('');
 const qibla=useMemo(()=>bearingTo(place),[place]);
 useEffect(()=>{const on=(e:any)=>{const h=typeof e.webkitCompassHeading==='number'?e.webkitCompassHeading:e.absolute&&typeof e.alpha==='number'?(360-e.alpha)%360:null;if(h!=null)setHeading(h)};window.addEventListener('deviceorientationabsolute',on as any);window.addEventListener('deviceorientation',on as any);return()=>{window.removeEventListener('deviceorientationabsolute',on as any);window.removeEventListener('deviceorientation',on as any)}},[]);
 const locate=()=>{setMsg('');if(!navigator.geolocation){setMsg('المتصفّح لا يدعم تحديد الموقع.');return}navigator.geolocation.getCurrentPosition(p=>setPlace({lat:p.coords.latitude,lng:p.coords.longitude,label:'موقعك الحالي'}),()=>setMsg('لم نحصل على الموقع؛ نعتمد صيدا.'),{enableHighAccuracy:true,timeout:12000})};
 const compass=async()=>{setMsg('');const D:any=(window as any).DeviceOrientationEvent;try{if(D?.requestPermission){const s=await D.requestPermission();if(s!=='granted'){setMsg('لم يُسمح باستخدام البوصلة.');return}}if(heading==null)setMsg('حرّك الهاتف قليلًا لتفعيل البوصلة. على الكمبيوتر تظهر الزاوية فقط.')}catch{setMsg('البوصلة غير متاحة على هذا الجهاز.')}};
 const needle=heading==null?qibla:qibla-heading,aligned=heading!=null&&Math.abs(((needle+540)%360)-180)<5;
 return <section className="siraj-tool qibla">
  <div className="page-heading"><div><h1>اتجاه القبلة</h1><p>{place.label} · الزاوية من الشمال: <strong>{ar(Math.round(qibla))}°</strong></p></div></div>
  <div className={'qibla-dial'+(aligned?' is-aligned':'')}>
   <div className="qibla-rose" style={{transform:`rotate(${heading==null?0:-heading}deg)`}}>{['ش','شر','ج','غ'].map((d,i)=><span key={d} style={{transform:`rotate(${i*90}deg) translateY(-118px) rotate(${-i*90}deg)`}}>{d}</span>)}</div>
   <div className="qibla-needle" style={{transform:`rotate(${needle}deg)`}}><i/><b aria-hidden="true">🕋</b></div>
   <strong className="qibla-state">{aligned?'أنت باتجاه القبلة':heading==null?'الشمال إلى الأعلى':'أدر الهاتف حتى تلتقي الإشارة بالأعلى'}</strong>
  </div>
  <div className="tasbeeh-controls"><button type="button" className="btn primary" onClick={locate}><LocateFixed size={16}/>استخدم موقعي</button><button type="button" className="btn secondary" onClick={compass}><Compass size={16}/>شغّل البوصلة</button></div>
  {msg&&<p className="learning-notice" role="status">{msg}</p>}
  <small className="muted">الموقع يُستعمل على جهازك فقط لحساب الزاوية، ولا يُحفظ. أبعد الهاتف عن المعادن للحصول على قراءة أدق.</small>
 </section>;
}

/* ───────── أوقات الصلاة ───────── */
export function PrayerTimesTool(){
 const {day,now,failed}=usePrayerDay();
 const to12=(t:string)=>{const [h,m]=t.split(':').map(Number);return ar(h%12||12)+':'+String(m).padStart(2,'0').replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d])+(h<12?' ص':' م')};
 return <section className="siraj-tool prayer-times-tool">
  <div className="page-heading"><div><h1>أوقات الصلاة</h1><p>توقيت صيدا من «مسجدي» · {hijriLabel(beirutDay())}</p></div></div>
  {!day?<p role="status" className="muted">{failed?'تعذّر جلب الأوقات الآن. حاول لاحقًا.':'جارٍ جلب أوقات اليوم…'}</p>:
  <ol className="prayer-times-list">{day.prayers.map(p=>{const next=day.next?.key===p.key,past=p.at<now&&!next;const left=next?Math.max(0,Math.round((p.at-now)/60000)):0;return <li key={p.key} className={(next?'is-next ':'')+(past?'is-past':'')}><span className={'pt-dot pt-'+p.key}/><strong>{p.name}</strong><bdi>{to12(p.time)}</bdi>{next&&<small>بعد {left>=60?ar(Math.floor(left/60))+' س و'+ar(left%60)+' د':ar(left)+' دقيقة'}</small>}</li>})}</ol>}
 </section>;
}

/* ───────── جدول الصيام ───────── */
type FastDay={day:string;hijri:string;tags:{label:string;tone:string}[];forbidden?:string};
export function fastingPlan(from:string,days=60):FastDay[]{
 const out:FastDay[]=[];
 for(let i=0;i<days;i++){
  const day=addDays(from,i),h=hijriParts(day),wd=new Date(day+'T12:00:00Z').getUTCDay(),tags:FastDay['tags']=[];
  let forbidden='';
  if(h.month===10&&h.day===1)forbidden='عيد الفطر: لا يُصام';
  if(h.month===12&&h.day===10)forbidden='عيد الأضحى: لا يُصام';
  if(h.month===12&&h.day>=11&&h.day<=13)forbidden='أيام التشريق: لا تُصام';
  if(h.month===9)tags.push({label:'رمضان',tone:'gold'});
  if(!forbidden&&h.month!==9){
   if(h.month===12&&h.day===9)tags.push({label:'يوم عرفة',tone:'rose'});
   if(h.month===1&&h.day===9)tags.push({label:'تاسوعاء',tone:'violet'});
   if(h.month===1&&h.day===10)tags.push({label:'عاشوراء',tone:'violet'});
   if(h.month===10&&h.day>=2)tags.push({label:'من ستّ شوّال',tone:'teal'});
   if(h.day>=13&&h.day<=15)tags.push({label:'الأيام البيض',tone:'sky'});
   if(wd===1)tags.push({label:'الإثنين',tone:'green'});
   if(wd===4)tags.push({label:'الخميس',tone:'green'});
  }
  if(tags.length||forbidden)out.push({day,hijri:hijriLabel(day),tags,forbidden:forbidden||undefined});
 }
 return out;
}
export function FastingCalendar(){
 const today=beirutDay();
 const plan=useMemo(()=>fastingPlan(today,60),[today]);
 const occasions=useMemo(()=>islamicOccasions(today).slice(0,4),[today]);
 const [filter,setFilter]=useState<'all'|'special'>('all');
 const shown=filter==='all'?plan:plan.filter(d=>d.forbidden||d.tags.some(t=>!['الإثنين','الخميس'].includes(t.label)));
 return <section className="siraj-tool fasting">
  <div className="page-heading"><div><h1>جدول الصيام</h1><p>أيام الصيام المستحبّ في الشهرين القادمين، مع المناسبات.</p></div></div>
  <div className="fasting-occasions">{occasions.map((o:any)=><article key={o.title}><strong>{o.title}</strong><span>{dayName(o.date)}</span><small>{o.days_left===0?'اليوم':'بعد '+ar(o.days_left)+' يومًا'}</small></article>)}</div>
  <div className="tasbeeh-phrases"><button type="button" className={filter==='all'?'is-on':''} onClick={()=>setFilter('all')}>كل الأيام</button><button type="button" className={filter==='special'?'is-on':''} onClick={()=>setFilter('special')}>البيض والمناسبات فقط</button></div>
  <ol className="fasting-list">{shown.map(d=><li key={d.day} className={d.forbidden?'is-forbidden':d.day===today?'is-today':''}><div><strong>{dayName(d.day)}</strong><small>{d.hijri}</small></div><div className="fasting-tags">{d.forbidden?<span className="fast-tag tone-red">{d.forbidden}</span>:d.tags.map(t=><span key={t.label} className={'fast-tag tone-'+t.tone}>{t.label}</span>)}</div></li>)}</ol>
  <small className="muted">التواريخ الهجرية بحسب تقويم أم القرى، وقد تختلف يومًا بحسب رؤية الهلال في لبنان.</small>
 </section>;
}
