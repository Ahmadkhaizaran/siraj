'use client';
import {useState} from 'react';
import {Gift,Check,Landmark,Flame} from 'lucide-react';
import {usePrayerLog,TrialNote} from './prayer-race';
import {arabicDigits as ar,readRedemptions,writeRedemptions} from '../lib/prayer-race';

type Item={id:string;name:string;cost:number;from:'mosque'|'siraj';note:string};
/** Sample gifts for the trial. Each mosque will set its own gifts and prices once approved. */
const ITEMS:Item[]=[
 {id:'notebook',name:'دفتر مراجعة',cost:120,from:'mosque',note:'دفتر أنيق لتسجيل وردك ومراجعتك'},
 {id:'bottle',name:'مطرة ماء',cost:180,from:'mosque',note:'رفيقتك بالحلقة والمدرسة'},
 {id:'rug',name:'سجادة صلاة للجيب',cost:250,from:'mosque',note:'خفيفة وبتتطوى بالشنطة'},
 {id:'lamp',name:'قنديل سِراج',cost:400,from:'siraj',note:'قنديل صغير بشعار سِراج'},
 {id:'trip',name:'رحلة مع الحلقة',cost:500,from:'mosque',note:'يوم حلو مع رفقاتك وأستاذك'},
 {id:'pen',name:'قلم مصحف إلكتروني',cost:600,from:'siraj',note:'بيقرأ الآيات بصوت قارئ'},
];
export default function NourStore({uid}:{uid:string}){
 const {balance}=usePrayerLog(uid);
 const [filter,setFilter]=useState<'all'|'can'|'near'>('all'),[pending,setPending]=useState(''),[notice,setNotice]=useState('');
 const near=ITEMS.filter(i=>i.cost>balance).sort((a,b)=>a.cost-b.cost)[0];
 const shown=ITEMS.filter(i=>filter==='all'||(filter==='can'?i.cost<=balance:i.cost>balance&&i.cost-balance<=150));
 function redeem(item:Item){if(item.cost>balance)return;if(pending!==item.id){setPending(item.id);return}
  writeRedemptions(uid,[...readRedemptions(uid),{id:crypto.randomUUID(),gift:item.id,cost:item.cost,at:Date.now()}]);setPending('');setNotice('بدّلت '+ar(item.cost)+' نقطة بـ«'+item.name+'». بالنسخة الحقيقية المشرف بيسلّمك ياها بالمسجد.')}
 return <div className="nour-store">
  <div className="siraj-page-title"><h2>متجر النور</h2><p>بدّل نقاط صلاتك بهدية من المسجد أو من سِراج.</p></div>
  <section className="store-balance"><div><small>رصيدك</small><strong>{ar(balance)} نقطة</strong></div><Flame size={34} aria-hidden="true"/></section>
  {near&&<section className="panel store-goal"><div><small>قرّبت على</small><strong>{near.name}</strong><span>باقيلك {ar(near.cost-balance)} نقطة</span></div><div className="prayer-bar"><span style={{width:Math.round(balance/near.cost*100)+'%'}}/></div></section>}
  <div className="store-filters" role="group" aria-label="فرز الهدايا">{([['all','الكل'],['can','بقدر آخدها'],['near','قرّبت']] as const).map(([k,l])=><button type="button" key={k} aria-pressed={filter===k} className={filter===k?'active':''} onClick={()=>setFilter(k)}>{l}</button>)}</div>
  {notice&&<p className="store-notice" role="status"><Check size={17} aria-hidden="true"/>{notice}</p>}
  <div className="store-grid">{shown.map(item=>{const can=item.cost<=balance;return <article key={item.id} className="panel store-item">
   <span className={'store-from '+item.from}>{item.from==='mosque'?<><Landmark size={13} aria-hidden="true"/>من المسجد</>:<><Flame size={13} aria-hidden="true"/>من سِراج</>}</span>
   <Gift size={30} aria-hidden="true"/><h3>{item.name}</h3><p>{item.note}</p>
   <button type="button" className={'btn '+(can?'primary':'secondary')} disabled={!can} onClick={()=>redeem(item)}>{!can?'باقي '+ar(item.cost-balance)+' نقطة':pending===item.id?'أكّد: '+ar(item.cost)+' نقطة':'بدّل بـ '+ar(item.cost)}</button>
  </article>})}{!shown.length&&<p className="siraj-soft-note">ما في هدايا بهالفرز هلّق.</p>}</div>
  <TrialNote>نسخة تجريبية: الهدايا والأسعار أمثلة، وكل مسجد بيحدّد هداياه. التبديل محفوظ على جهازك بس.</TrialNote>
 </div>;
}
