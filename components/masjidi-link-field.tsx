'use client';
import {useState} from 'react';
import {fetchWithDeadline} from '../lib/client-request';

/**
 * Owner-only field in the mosque form: the mosque's page number on tv.masjidi.app,
 * which gives its prayer times. «تحقّق» reads that page now, so the owner sees the
 * times before saving. Empty = Zaytouna's times in Saida (or the built-in page).
 */
export default function MasjidiLinkField({value,onChange,fallback}:{value:string;onChange:(v:string)=>void;fallback?:number|null}){
 const [state,setState]=useState<{busy?:boolean;ok?:string;error?:string}>({});
 async function check(){
  const n=value.trim();
  if(!/^\d{1,6}$/.test(n)){setState({error:'اكتب رقم صحيح، متل 67'});return}
  setState({busy:true});
  try{
   const r=await fetchWithDeadline('/api/prayer-times?source='+n,{cache:'no-store'},20000);const d:any=await r.json();
   if(!r.ok||!d.schedule){setState({error:d.error||'ما قدرنا نقرأ هالصفحة'});return}
   const s=d.schedule,at=(k:string)=>s.prayers.find((p:any)=>p.key===k)?.time||'—';
   setState({ok:'مواقيت '+s.city+' اليوم: الفجر '+at('Fajr')+' · الظهر '+at('Dhuhr')+' · المغرب '+at('Maghrib')});
  }catch{setState({error:'ما قدرنا نوصل لمسجدي، جرّب كمان شوي'})}
 }
 return <div className="field masjidi-link-field">
  <span>رقم المسجد على منصة مسجدي</span>
  <div style={{display:'flex',gap:8,alignItems:'center'}}>
   <input dir="ltr" inputMode="numeric" pattern="\d{1,6}" maxLength={6} placeholder={fallback?String(fallback):'67'} value={value} onChange={e=>{onChange(e.target.value.replace(/[^\d]/g,''));setState({})}} style={{flex:1}}/>
   <button type="button" className="btn secondary" disabled={state.busy||!value.trim()} onClick={check}>{state.busy?'عم نتحقّق…':'تحقّق'}</button>
  </div>
  <small>الرقم بآخر رابط صفحة المسجد، متل tv.masjidi.app/<b>67</b>. إذا تركته فاضي، بتطلع مواقيت {fallback?'الصفحة '+fallback:'مسجد الزيتونة بصيدا'}.</small>
  {state.ok&&<small role="status" style={{color:'var(--success, #2f7d4f)'}}>✓ {state.ok}</small>}
  {state.error&&<small role="alert" className="error">{state.error}</small>}
 </div>;
}
