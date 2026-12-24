'use client';
import {useState} from 'react';
import {X,KeyRound,Landmark,ShieldCheck,Trash2,Pencil,UserRound} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import useConfirmation from './use-confirmation';
import StaffCredentials from './staff-credentials';
import WhatsAppContact from './whatsapp-contact';
import SpecialAccountPanel from './special-account-panel';
type Row=Record<string,any>;
const ROLES:Row={platform_supervisor:'فريق المنصّة',admin:'صاحب المنصّة',primary:'مشرف أساسي',supervisor:'مشرف',teacher:'مدرّس'};
async function call(path:string,body:Row,method='POST'){const r=await fetchWithDeadline('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر إتمام العملية');return d}
/** Owner-only: everything about one staff or platform account in one place. */
export default function PersonProfile({person,mosques,onClose,onChanged,onPermissions,onEdit}:{person:Row;mosques:Row[];onClose:()=>void;onChanged:()=>Promise<void>;onPermissions:(id:string)=>void;onEdit?:(person:Row)=>void}){
 const confirmation=useConfirmation();
 const [mosque,setMosque]=useState<string>(person.mosque_id||''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const platform=person.role==='platform_supervisor',staff=['primary','supervisor','teacher'].includes(person.role);
 const mosqueName=mosques.find(m=>m.id===person.mosque_id)?.name;
 async function run(task:()=>Promise<void>,done:string,close=false){setBusy(true);setError('');setNotice('');try{await task();await onChanged();if(close)onClose();else setNotice(done)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const assign=()=>run(()=>call('platform-users',{id:person.id,name:person.name,username:person.username,phone:person.phone||'',active:person.active===0?0:1,mosque_id:mosque||null},'PATCH').then(()=>{}),mosque?'انسند لـ'+(mosques.find(m=>m.id===mosque)?.name||'المسجد')+'.':'صار بلا مسجد.');
 async function promote(){if(!await confirmation.ask('تضمّ '+person.name+' لفريق المنصّة؟ بيصير مشرف منصّة وبيضل مسنود لـ'+(mosqueName||'جهته')+'، وبيطلع من حسابه ولازم يفوت من جديد.',{cancel:'تراجع',confirm:'ضمّه'}))return;await run(()=>call('platform-users',{promote_id:person.id}).then(()=>{}),'صار من فريق المنصّة.',true)}
 async function remove(){if(!await confirmation.ask('تحذف حساب '+person.name+'؟ ما بقى يقدر يفوت، وبيختفي من كل القوائم. إذا غلطت، بترجّعه من «الحسابات الملغاة» خلال ٣٠ يوم، وبعدها بينمحى اسمه وبيانات دخوله.',{cancel:'تراجع',confirm:'احذف الحساب'}))return;await run(()=>call('administration/cancel',{kind:'account',id:person.id,action:'cancel'}).then(()=>{}),'',true)}
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>{confirmation.dialog}
  <section className="modal person-profile" role="dialog" aria-modal="true" aria-label={'ملف '+person.name}>
   <header><span className="avatar">{person.name.trim().charAt(0)}</span><div><h2>{person.name}</h2><p>{ROLES[person.role]||person.role}{mosqueName?' · '+mosqueName:''}</p></div><button type="button" className="icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20}/></button></header>
   <div className="modal-form">
    <dl className="person-facts">
     <div><dt>اسم الدخول</dt><dd dir="ltr">{person.username||'—'}</dd></div>
     <div><dt>الهاتف</dt><dd>{person.phone?<WhatsAppContact phone={person.phone}/>:'—'}</dd></div>
     <div><dt>الحالة</dt><dd>{person.active===0?'موقوف':'فعّال'}</dd></div>
     {person.english_name&&<div><dt>بالإنجليزي</dt><dd dir="ltr">{person.english_name}</dd></div>}
    </dl>
    <div className="person-actions">
     <StaffCredentials id={person.id}/>
     <button type="button" className="btn secondary" onClick={()=>onPermissions(person.id)}><KeyRound size={16}/>صلاحياته</button>
     {onEdit&&<button type="button" className="btn secondary" onClick={()=>onEdit(person)}><Pencil size={16}/>تعديل البيانات</button>}
    </div>
    {platform&&<div className="person-assign"><label className="field"><span><Landmark size={15}/> مسنود لمسجد</span><select value={mosque} onChange={e=>setMosque(e.target.value)}><option value="">بلا مسجد</option>{mosques.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><button type="button" className="btn primary" disabled={busy||mosque===(person.mosque_id||'')} onClick={assign}>احفظ الإسناد</button></div>}
    {staff&&<button type="button" className="btn secondary person-promote" disabled={busy} onClick={promote}><ShieldCheck size={16}/>ضمّه لفريق المنصّة</button>}
    {error&&<p role="alert" className="danger-text">{error}</p>}{notice&&<p role="status" className="learning-notice">{notice}</p>}
    <SpecialAccountPanel uid={person.id} name={person.name}/>
    <p className="muted person-note"><UserRound size={14}/> الإنجازات والرتب للطلاب بس، فما في إنجازات لحسابات الفريق.</p>
    <button type="button" className="btn secondary danger-text person-delete" disabled={busy} onClick={remove}><Trash2 size={16}/>حذف الحساب</button>
   </div>
  </section>
 </div>;
}
