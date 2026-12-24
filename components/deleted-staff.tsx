'use client';
import {fetchWithDeadline} from '../lib/client-request';
import {useState} from 'react';
import {RotateCcw} from 'lucide-react';
type Row=Record<string,any>;
const daysLeft=(at:string)=>Math.max(1,30-Math.floor((Date.now()-new Date(at).getTime())/864e5));
// The main supervisor brings back a deleted supervisor or teacher within 30 days. After that the account is anonymised on the server.
export default function DeletedStaff({items,onRestored}:{items:Row[];onRestored:()=>Promise<void>|void}){
 const [busy,setBusy]=useState(''),[error,setError]=useState('');
 if(!items?.length)return null;
 async function restore(a:Row){setBusy(a.id);setError('');try{const r=await fetchWithDeadline('/api/administration/cancel',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'account',action:'restore',id:a.id})});const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر رجّع الحساب');await onRestored()}catch(e){setError((e as Error).message)}finally{setBusy('')}}
 return <details className="panel" style={{padding:16,marginBottom:16}}><summary>الحسابات المحذوفة ({items.length})</summary><p className="muted">بترجع خلال ٣٠ يوم من الحذف. بعدها بينمحى الاسم وبيانات الدخول، وبيضل سجلّ الحلقات والتقييمات باسم «حساب محذوف».</p>{error&&<p className="error" role="alert">{error}</p>}{items.map(a=><div className="toolbar" key={a.id}><span>{a.name} · {a.role==='supervisor'?'مشرف':'مدرّس'} · بيضل {daysLeft(a.cancelled_at)} يوم</span><button type="button" className="btn secondary" disabled={!!busy} onClick={()=>restore(a)}><RotateCcw size={16}/>{busy===a.id?'عم يرجع…':'رجّع الحساب'}</button></div>)}</details>;
}
