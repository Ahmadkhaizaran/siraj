'use client';
import {useEffect,useState} from 'react';
import {Award,Printer,Send,X} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {RANKS} from '../lib/student-ranks';
import {rankAppearance} from '../lib/rank-appearance';
import RankIcon from './rank-icon';
import AchievementCard from './achievement-card';
import useConfirmation from './use-confirmation';
type Row=Record<string,any>;
async function get(path:string){const r=await fetchWithDeadline('/api/'+path,{cache:'no-store'});const d:any=await r.json();if(!r.ok)throw Error(d.error||'تعذّر التحميل');return d}

/** Tells staff which students reached a new rank that has no certificate yet. */
export default function RankUpNotice({mosqueId}:{mosqueId:string}){
 const confirmation=useConfirmation();
 const [state,setState]=useState<{items:Row[];can_grant:boolean}|null>(null),[open,setOpen]=useState<Row|null>(null),[card,setCard]=useState<Row|null>(null),[busy,setBusy]=useState(''),[msg,setMsg]=useState(''),[error,setError]=useState('');
 const load=()=>get('rank-ups?mosque='+encodeURIComponent(mosqueId)).then(setState).catch(()=>setState({items:[],can_grant:false}));
 useEffect(()=>{load()},[mosqueId]);
 useEffect(()=>{if(!open){setCard(null);return}let live=true;setCard(null);setError('');get('motivation?mosque='+encodeURIComponent(mosqueId)+'&student_id='+encodeURIComponent(open.id)).then(d=>{if(live)setCard(d)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[open,mosqueId]);
 async function grant(s:Row){
  if(!(await confirmation.ask('إرسال شهادة رتبة '+RANKS[s.index].name+' إلى '+s.name+'؟ تظهر عنده في «سجلّاتي» فورًا.')))return;
  setBusy(s.id);setError('');try{const r=await fetchWithDeadline('/api/student-certificates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mosque_id:mosqueId,student_id:s.id,index:s.index})});const d:any=await r.json();if(!r.ok)throw Error(d.error);setMsg('وصلت الشهادة إلى '+s.name);await load()}catch(e){setError((e as Error).message)}finally{setBusy('')}
 }
 if(!state?.items.length)return null;
 return <section className="rank-up-notice" aria-label="شهادات تنتظر">{confirmation.dialog}
  <header><span className="tool-ico tone-gold" aria-hidden="true"><Award size={20}/></span><div><h3>{state.items.length===1?'طالب وصل لرتبة جديدة':state.items.length+' طلاب وصلوا لرتبة جديدة'}</h3><p>هنّئهم بشهادة: أرسلها لحسابهم، أو اطبعها وسلّمها باليد.</p></div></header>
  <ul>{state.items.slice(0,6).map(s=><li key={s.id}><span className="rank-up-badge" style={rankAppearance(s.index)}><RankIcon index={s.index} size={16}/>{RANKS[s.index].name}</span><strong>{s.name}</strong><div>
   <button type="button" className="btn secondary" onClick={()=>setOpen(s)}><Printer size={15}/>اطبعها</button>
   {state.can_grant&&<button type="button" className="btn primary" disabled={busy===s.id} onClick={()=>grant(s)}><Send size={15}/>{busy===s.id?'جارٍ الإرسال…':'أرسلها له'}</button>}
  </div></li>)}</ul>
  {!state.can_grant&&<small className="muted">إرسال الشهادة لحساب الطالب من صلاحيات المشرف؛ تقدر تطبعها وتسلّمها بإيدك.</small>}
  {msg&&<p className="learning-notice" role="status">{msg}</p>}{error&&!open&&<p className="error" role="alert">{error}</p>}
  {open&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label={'شهادة '+open.name}><header><h2>شهادة {open.name}</h2><button type="button" className="icon-btn" aria-label="إغلاق" onClick={()=>setOpen(null)}><X size={20}/></button></header><div className="modal-form">{card?<AchievementCard data={card} grantedIndex={open.index}/>:<p role="status">{error||'جارٍ تجهيز الشهادة…'}</p>}</div></section></div>}
 </section>;
}
