'use client';
import {useEffect,useState} from 'react';
import {X,Link2,Copy,Check,Share2,Ban,RefreshCw} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {SITE_URL} from '../lib/site-url';

type Invite={id:string;state:'open'|'used'|'revoked'|'expired';created_at:string;expires_at:number;opened:boolean;student_name:string|null;used_at:string|null};
async function request(path:string,body?:Record<string,unknown>){const r=await fetchWithDeadline('/api/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const d:any=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'تعذّر الطلب');return d}
const time=(v:string|number)=>{try{return new Intl.DateTimeFormat('ar-LB',{timeZone:'Asia/Beirut',hour:'numeric',minute:'2-digit',weekday:'short'}).format(new Date(v))}catch{return ''}};
const STATE:Record<Invite['state'],[string,string]>={open:['بانتظار الطالب','amber'],used:['انستعمل','green'],revoked:['ملغى','neutral'],expired:['خلص وقته','neutral']};

/** Main supervisor: one link = one student account, for this mosque only, ends after an hour. */
export default function StudentInvite({mosqueId,mosqueName,onClose,kind='student'}:{mosqueId:string;mosqueName?:string;onClose:()=>void;kind?:'student'|'teacher'}){
 const teacher=kind==='teacher',who=teacher?'معلّم أو معلّمة':'طالب';
 const [link,setLink]=useState<{url:string;expires:number;id:string}|null>(null);
 const [list,setList]=useState<Invite[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState(false),[tick,setTick]=useState(Date.now());
 async function load(){try{const d=await request('student-invites?mosque='+encodeURIComponent(mosqueId)+'&kind='+kind);setList(d.invites||[])}catch(e){setError((e as Error).message)}}
 useEffect(()=>{load();const t=setInterval(()=>setTick(Date.now()),15000);const r=setInterval(load,30000);return()=>{clearInterval(t);clearInterval(r)}},[])
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};document.addEventListener('keydown',fn);return()=>document.removeEventListener('keydown',fn)},[onClose]);
 async function create(){
  setBusy(true);setError('');setCopied(false);
  try{const d=await request('student-invites',{mosque_id:mosqueId,action:'create',kind});setLink({url:SITE_URL+'/join#'+d.token,expires:d.expires_at,id:d.id});await load()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function copy(){if(!link)return;try{await navigator.clipboard.writeText(link.url);setCopied(true);setTimeout(()=>setCopied(false),2500)}catch{setError('ما قدرنا ننسخ. علّم على اللينك وانسخه بإيدك.')}}
 async function share(){if(!link)return;const text=(teacher?'عبّي استمارة التسجيل كمعلّم بـ':'سجّل حالك بحلقات ')+(mosqueName||'المسجد')+' على سراج (اللينك لشخص واحد وبيخلص بعد ساعة):';try{if(navigator.share)await navigator.share({title:(teacher?'تسجيل معلّم':'تسجيل طالب')+' · سراج',text,url:link.url});else window.open('https://wa.me/?text='+encodeURIComponent(text+'\n'+link.url),'_blank','noopener')}catch{}}
 async function revoke(id:string){if(!window.confirm('توقّف هيدا اللينك؟ ما حدا رح يقدر يسجّل فيه بعدها.'))return;try{await request('student-invites',{mosque_id:mosqueId,action:'revoke',id});if(link?.id===id)setLink(null);await load()}catch(e){setError((e as Error).message)}}
 const left=link?Math.max(0,Math.ceil((link.expires-tick)/60000)):0;
 const current=link&&list.find(i=>i.id===link.id);
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="modal student-invite" role="dialog" aria-modal="true" aria-label={teacher?"لينك تسجيل معلّم":"لينك تسجيل طالب"} style={{maxWidth:620,width:'100%'}}>
  <header><h2>{teacher?'لينك تسجيل معلّم':'لينك تسجيل طالب'}</h2><button className="icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20}/></button></header>
  <div className="modal-form">
   <p className="muted">{teacher?'المعلّم أو المعلّمة بيفتح اللينك، بيعبّي استمارة التوظيف، وبيصير عنده حساب معلّم بـ'+(mosqueName||'المسجد')+' بلا حلقات، لحدّ ما توزّعله حلقة. نتيجة اختبار التلاوة بتعبّيها إنت بعدين من «الاستمارات».':'الطالب بيفتح اللينك، بيعبّي استمارته، وبيصير عنده حساب بـ'+(mosqueName||'المسجد')+' دغري.'} كل لينك بيفتح حساب واحد بس، وبيخلص بعد ساعة. لكل {who} جديد اعمل لينك جديد.</p>
   {!link&&<button type="button" className="btn primary" disabled={busy} onClick={create}><Link2 size={16}/>{busy?'عم نجهّز اللينك…':'اعمل لينك جديد'}</button>}
   {link&&<div className="invite-box">
    {current?.state==='used'
     ?<p role="status"><Check size={16}/> <strong>{current.student_name}</strong> سجّل بهيدا اللينك. بتلاقيه {teacher?'بفريق التعليم':'بقائمة الطلاب'}.</p>
     :<p className="muted" role="status">{left>0?'بيخلص بعد '+left+' دقيقة':'خلص وقت هيدا اللينك'} · لشخص واحد بس</p>}
    <input className="invite-url" dir="ltr" readOnly value={link.url} onFocus={e=>e.currentTarget.select()} aria-label="لينك التسجيل"/>
    <div className="toolbar" style={{flexWrap:'wrap',gap:8}}>
     <button type="button" className="btn primary" onClick={copy}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?'انتسخ':'انسخ اللينك'}</button>
     <button type="button" className="btn secondary" onClick={share}><Share2 size={16}/>ابعته</button>
     <button type="button" className="btn secondary" disabled={busy} onClick={create}><RefreshCw size={16}/>{teacher?'لينك لمعلّم تاني':'لينك لطالب تاني'}</button>
    </div>
    <small className="muted">اللينك ما بينعرض مرّة تانية بعد ما تسكّر هالشباك، لأن سراج ما بيحفظ إلا بصمته.</small>
   </div>}
   {error&&<p className="error" role="alert">{error}</p>}
   {list.length>0&&<><h3 style={{marginTop:16}}>آخر اللينكات</h3><div className="table-wrap"><table><thead><tr><th>انعمل</th><th>الحالة</th><th>{teacher?'الاسم':'الطالب'}</th><th/></tr></thead><tbody>
    {list.map(i=><tr key={i.id}><td>{time(i.created_at)}</td><td><span className={'badge '+STATE[i.state][1]}>{STATE[i.state][0]}</span>{i.state==='open'&&i.opened&&<small className="muted"> · فاتحه هلّق</small>}</td><td>{i.student_name||'—'}</td><td>{i.state==='open'&&<button type="button" className="btn secondary" onClick={()=>revoke(i.id)}><Ban size={14}/>وقّفه</button>}</td></tr>)}
   </tbody></table></div></>}
   <footer className="modal-footer"><button type="button" className="btn secondary" onClick={onClose}>سكّر</button></footer>
  </div>
 </section></div>;
}
