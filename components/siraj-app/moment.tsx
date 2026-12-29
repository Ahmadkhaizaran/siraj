'use client';
/**
 * «نور الوقت»: the lamp in the dock lights up and shows the one good deed this
 * moment calls for (a prayer that is due, the adhkar of the time, Duha, Witr,
 * tomorrow's sunnah fast, the rest of the wird), worked out from the prayer times
 * and what the person already logged today.
 */
import {Check,Users,BookOpen,Sun,Moon,Sparkles,Compass,Sunrise,X,HandHeart} from 'lucide-react';
import {beirutToday,dailyTarget,FARD,type MeState,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {fastingPlan} from '../siraj-tools';
import {addDays} from '../../lib/islamic-calendar';
import {ar,SirajMark,type DayPrayers} from './shared';

type Deed={key:string;title:string;note:string;verse:string;source:string;icon:any;actions:{label:string;icon?:any;run:()=>void;soft?:boolean}[]};

export function MomentPanel({me,prayers,now,onDay,open,onClose,tell}:{me:MeState;prayers:DayPrayers|null;now:number;onDay:(fn:(d:DayLog)=>DayLog)=>void;open:(what:string,arg?:string)=>void;onClose:()=>void;tell:(m:string)=>void}){
 const today=beirutToday(),day=me.days[today]||{},target=dailyTarget(me.plan);
 const list=prayers?.prayers||[];
 const at=(k:string)=>list.find(p=>p.key===k)?.at;
 const fajr=at('fajr'),sunrise=at('sunrise'),dhuhr=at('dhuhr'),asr=at('asr'),maghrib=at('maghrib'),isha=at('isha');
 const deeds:Deed[]=[];
 const mark=(k:string,m:PrayerMark,name:string)=>{onDay(d=>({...d,prayers:{...(d.prayers||{}),[k]:Math.max(m,(d.prayers||{})[k]||0) as PrayerMark}}));tell((m===2?'تقبّل الله، صلاة '+name+' بجماعة':'تقبّل الله، سجّلت صلاة '+name));onClose()};
 const due=FARD.filter(([k])=>{const t=at(k);return t!==undefined&&t<=now&&!day.prayers?.[k]}).pop();
 if(due)deeds.push({key:'prayer',icon:Check,title:'صلاة '+due[1],note:(()=>{const i=FARD.findIndex(([k])=>k===due[0]);const end=due[0]==='fajr'?sunrise:at(FARD[i+1]?.[0]||'');return end!==undefined&&now>=end?'وقتها مضى. إذا صلّيتها سجّلها، وإلا اقضيها هلّق.':'دخل وقتها، سجّلها إذا صلّيت.'})(),verse:'وَأَقِمِ الصَّلَاةَ لِذِكْرِي',source:'طه: 14',
  actions:[{label:'صلّيت',icon:Check,run:()=>mark(due[0],1,due[1])},{label:'بجماعة',icon:Users,run:()=>mark(due[0],2,due[1]),soft:true}]});
 const morning=fajr!==undefined&&dhuhr!==undefined&&now>=fajr&&now<dhuhr,evening=asr!==undefined&&now>=asr&&(isha===undefined||now<isha+90*60000);
 if(morning&&!day.adhkar?.morning)deeds.push({key:'am',icon:Sun,title:'أذكار الصباح',note:'حصن يومك من أوّله.',verse:'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',source:'الرعد: 28',actions:[{label:'ابدأ',icon:Sun,run:()=>open('adhkar','morning')}]});
 // Morning adhkar not marked as done: a reminder for the rest of the day.
 if(!morning&&dhuhr!==undefined&&now>=dhuhr&&!day.adhkar?.morning)deeds.push({key:'am-late',icon:Sun,title:'أذكار الصباح',note:'ما علّمتها اليوم. إذا قلتها علّمها، وإلا قولها هلّق.',verse:'وَاذْكُر رَّبَّكَ كَثِيرًا',source:'آل عمران: 41',actions:[{label:'افتحها',icon:Sun,run:()=>open('adhkar','morning')}]});
 if(evening&&!day.adhkar?.evening)deeds.push({key:'pm',icon:Moon,title:'أذكار المساء',note:'ختام نهارك بذكر الله.',verse:'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',source:'الرعد: 28',actions:[{label:'ابدأ',icon:Moon,run:()=>open('adhkar','evening')}]});
 if(sunrise!==undefined&&dhuhr!==undefined&&now>=sunrise+20*60000&&now<dhuhr-10*60000&&!day.sunnah?.duha)deeds.push({key:'duha',icon:Sunrise,title:'صلاة الضحى',note:'وقتها هلّق، ولو ركعتين.',verse:'وَالضُّحَىٰ',source:'الضحى: 1',
  actions:[{label:'صلّيتها',icon:Check,run:()=>{onDay(d=>({...d,sunnah:{...(d.sunnah||{}),duha:true}}));tell('تقبّل الله');onClose()}}]});
 const night=isha!==undefined&&(now>=isha||(fajr!==undefined&&now<fajr));
 if(night&&!day.sunnah?.witr)deeds.push({key:'witr',icon:Moon,title:'الوتر قبل النوم',note:'ركعة أو أكثر تختم فيها ليلك.',verse:'وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ',source:'الذاريات: 18',
  actions:[{label:'صلّيته',icon:Check,run:()=>{onDay(d=>({...d,sunnah:{...(d.sunnah||{}),witr:true}}));tell('تقبّل الله');onClose()}},{label:'أذكار النوم',run:()=>open('adhkar','bedtime'),soft:true}]});
 const tomorrow=fastingPlan(addDays(today,1),1)[0];
 if(maghrib!==undefined&&now>=maghrib&&tomorrow&&tomorrow.day===addDays(today,1)&&tomorrow.tags.length&&!tomorrow.forbidden)deeds.push({key:'fast',icon:Sparkles,title:'بكرا '+tomorrow.tags.map(t=>t.label).join(' · '),note:'يوم يُستحبّ صيامه، فيك تنويه من هلّق.',verse:'وَأَن تَصُومُوا خَيْرٌ لَّكُمْ',source:'البقرة: 184',actions:[]});
 const read=day.ayahs||0;
 if(read<target)deeds.push({key:'wird',icon:BookOpen,title:'وِردك اليوم',note:`باقيلك ${ar(target-read)} آية لتخلّص وردك.`,verse:'فَاقْرَءُوا مَا تَيَسَّرَ مِنَ الْقُرْآنِ',source:'المزمل: 20',actions:[{label:'كمّل القراءة',icon:BookOpen,run:()=>open('reader')}]});
 const lateAm=deeds.findIndex(d=>d.key==='am-late');if(lateAm>0&&deeds[0].key!=='prayer'){const [x]=deeds.splice(lateAm,1);deeds.splice(1,0,x)}
 const main=deeds[0],more=deeds.slice(1,3);
 /* The prayer of this time and the ones before it today, with what is logged. */
 const passed=FARD.filter(([k])=>{const t=at(k);return t!==undefined&&t<=now});
 const strip=passed.length?passed:FARD.slice(0,1);
 const grown=FARD.filter(([k])=>day.prayers?.[k]).length+(day.adhkar?.morning?1:0)+(day.adhkar?.evening?1:0)+((day.ayahs||0)>=target?1:0);
 const moment=fajr!==undefined&&now<fajr?'آخر الليل':sunrise!==undefined&&now<sunrise?'بعد الفجر':dhuhr!==undefined&&now<dhuhr?'الضحى':asr!==undefined&&now<asr?'بعد الظهر':maghrib!==undefined&&now<maghrib?'بعد العصر':isha!==undefined&&now<isha?'بعد المغرب':'الليل';
 return <div className="sj-moment-veil" onClick={onClose}>
  <section className="sj-moment" role="dialog" aria-modal="true" aria-label="نور الوقت" onClick={e=>e.stopPropagation()}>
   <svg className="sj-arch" viewBox="0 0 320 70" aria-hidden="true" preserveAspectRatio="xMidYMax meet"><path d="M10 70 V58 C10 30 70 22 120 18 C140 16 152 8 160 0 C168 8 180 16 200 18 C250 22 310 30 310 58 V70" fill="none" stroke="currentColor" strokeWidth="1.4"/><path d="M28 70 V60 C28 38 80 32 124 28 C142 26 153 19 160 12 C167 19 178 26 196 28 C240 32 292 38 292 60 V70" fill="none" stroke="currentColor" strokeWidth=".8" opacity=".6"/></svg>
   <header><Sapling stage={Math.min(4,Math.floor(grown/2))}/><div><b>نور الوقت</b><small>{moment}</small></div><button type="button" className="sj-icon" aria-label="إغلاق" onClick={onClose}><X size={18}/></button></header>
   <ol className="sj-moment-prayers" aria-label="صلوات اليوم لهلّق">{strip.map(([k,name],i)=>{const m=day.prayers?.[k]||0,isNow=i===strip.length-1;return <li key={k} className={(m?'done ':'')+(isNow?'now':'')}><span>{m?<Check size={13} strokeWidth={3}/>:null}</span><b>{name}</b><small>{m===2?'بجماعة':m?'صلّيت':isNow?'وقتها':'ما سجّلتها'}</small></li>})}</ol>
   {main?<article className="sj-deed">
    <span className="sj-deed-icon"><main.icon size={24}/></span>
    <h3>{main.title}</h3><p>{main.note}</p>
    <blockquote>﴿{main.verse}﴾<cite>{main.source}</cite></blockquote>
    {main.actions.length>0&&<div className="sj-deed-actions">{main.actions.map(a=><button key={a.label} type="button" className={'sj-btn'+(a.soft?' ghost':'')} onClick={a.run}>{a.icon&&<a.icon size={17}/>}{a.label}</button>)}</div>}
   </article>:<article className="sj-deed calm"><span className="sj-deed-icon"><Check size={24}/></span><h3>ما شاء الله، يومك مرتّب</h3><p>ما في شي فاتك هلّق. ذكر خفيف بيطيّب الوقت.</p><div className="sj-deed-actions"><button type="button" className="sj-btn" onClick={()=>open('tasbeeh')}><Sparkles size={17}/>المسبحة</button></div></article>}
   {more.length>0&&<><p className="sj-moment-sub">بعدها</p><ul className="sj-moment-next">{more.map(d=><li key={d.key}><button type="button" onClick={()=>d.actions[0]?d.actions[0].run():onClose()}><span className="sj-mini-icon"><d.icon size={18}/></span><span><b>{d.title}</b><small>{d.note}</small></span></button></li>)}</ul></>}
   <nav className="sj-moment-tools" aria-label="أدوات"><button type="button" onClick={()=>open('reader')}><BookOpen size={17}/>الورد</button><button type="button" onClick={()=>open('adhkar',morning?'morning':evening?'evening':'prayer-fajr')}><HandHeart size={17}/>الأذكار</button><button type="button" onClick={()=>open('tasbeeh')}><Sparkles size={17}/>المسبحة</button><button type="button" onClick={()=>open('qibla')}><Compass size={17}/>القبلة</button></nav>
  </section>
 </div>;
}

/** A sapling that grows through the day with what the person logs (prayers, adhkar, wird). */
function Sapling({stage}:{stage:number}){
 return <span className={'sj-sapling s'+stage} aria-hidden="true"><svg viewBox="0 0 40 40">
  <path className="pot" d="M12 30h16l-2 8H14Z"/>
  <path className="stem" d={stage>=2?'M20 30V14':'M20 30V22'}/>
  {stage>=1&&<path className="leaf" d="M20 25c-5 0-8-3-8-7 5 0 8 3 8 7Z"/>}
  {stage>=2&&<path className="leaf" d="M20 21c5 0 8-3 8-7-5 0-8 3-8 7Z"/>}
  {stage>=3&&<path className="leaf" d="M20 16c-4 0-6.5-2.5-6.5-6 4 0 6.5 2.5 6.5 6Z"/>}
  {stage>=4&&<circle className="bloom" cx="20" cy="10" r="3.2"/>}
 </svg></span>;
}
