'use client';
import {useEffect,useMemo,useState} from 'react';
import {KeyRound,Search,Save,RefreshCw,Sparkles,Ban,UserRound,X} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import useConfirmation from './use-confirmation';
import SpecialAccountPanel from './special-account-panel';
import {SERVICES,enabled,emptyControls,type Service,type ServiceConfig} from '../lib/service-controls';
import {emptyGrants,grantState,setGrant,type GrantState,type Grants} from '../lib/access-grants';
type Account={id:string;name:string;role:string;mosque_id:string|null;mosque_name?:string|null};
const ROLES:Record<string,string>={student:'طالب',teacher:'مدرّس',supervisor:'مشرف',primary:'مشرف أساسي',platform_supervisor:'فريق المنصّة',admin:'صاحب المنصّة'};
const FILTERS=[['all','الكل'],['student','الطلاب'],['teacher','المدرّسون'],['supervisor','المشرفون'],['primary','المشرفون الأساسيون'],['platform_supervisor','فريق المنصّة']] as const;
const normalize=(v:string)=>v.normalize('NFKC').replace(/[ً-ٰٟـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().trim();
/** Owner-only: pick any account and open or close a service for that one person. */
export default function AccessGrantsPanel({initialPerson}:{initialPerson?:string}={}){
 const confirmation=useConfirmation();
 const [accounts,setAccounts]=useState<Account[]>([]),[grants,setGrants]=useState<Grants>(emptyGrants),[controls,setControls]=useState<ServiceConfig>(emptyControls),[version,setVersion]=useState(''),[writes,setWrites]=useState(false);
 const [query,setQuery]=useState(''),[role,setRole]=useState('all'),[picked,setPicked]=useState(initialPerson||'');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){setLoading(true);setError('');try{const r=await fetchWithDeadline('/api/access-grants',{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setAccounts(d.accounts);setGrants(d.grants);setControls(d.controls);setVersion(d.version);setWrites(!!d.writes);setDirty(false)}catch(e){setError((e as Error).message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[]);
 const byId=useMemo(()=>new Map(accounts.map(a=>[a.id,a])),[accounts]);
 const list=useMemo(()=>{const q=normalize(query);return accounts.filter(a=>(role==='all'||a.role===role)&&(!q||normalize(a.name).includes(q)||normalize(a.mosque_name||'').includes(q))).slice(0,60)},[accounts,query,role]);
 const withExceptions=Object.keys(grants.users).map(id=>byId.get(id)).filter(Boolean) as Account[];
 const person=byId.get(picked);
 const base=(a:Account,key:Service)=>enabled(controls,key,a.mosque_id,a.role==='student',a.role,a.id);
 function change(key:Service,state:GrantState){if(!person)return;setNotice('');setDirty(true);setGrants(g=>setGrant(g,person.id,key,state))}
 async function save(){setBusy(true);setError('');setNotice('');try{const r=await fetchWithDeadline('/api/access-grants',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grants,version})}),d:any=await r.json();if(!r.ok)throw Error(d.error);setVersion(d.version);setDirty(false);setNotice('انحفظت الصلاحيات. الواجهات المفتوحة بتتحدّث خلال ١٥ ثانية.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const count=(id:string)=>{const g=grants.users[id];return (g?.on?.length||0)+(g?.off?.length||0)};
 return <section className="access-panel" aria-busy={loading||busy}>{confirmation.dialog}
  <div className="access-hero"><KeyRound size={30}/><div><h2>صلاحيات الأشخاص</h2><p>اختار أي حساب عالمنصّة، وافتح إلو خدمة أو سكّرها عنو هو بس. «افتحها إلو» بتشتغل حتى لو الخدمة مطفاية عند الكل، فبتنفع لتجرّب ميزة جديدة مع شخص واحد.</p></div></div>
  {!writes&&<p className="info-strip">فيك تجرّب الشاشة وتغيّر، والحفظ بيشتغل بس يتحدّث خادم سراج.</p>}
  {error&&<p role="alert" className="danger-text">{error}</p>}{notice&&<p role="status" className="learning-notice">{notice}</p>}
  {withExceptions.length>0&&<div className="access-exceptions"><h3>عندهم استثناءات</h3><div>{withExceptions.map(a=><button key={a.id} type="button" className={'access-chip'+(picked===a.id?' is-picked':'')} onClick={()=>setPicked(a.id)}><span>{a.name}</span><small>{count(a.id)}</small></button>)}</div></div>}
  <div className="access-layout">
   <div className="access-finder panel">
    <label className="field access-search"><span><Search size={15}/> دوّر على حساب</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="الاسم أو المسجد"/></label>
    <div className="access-filters" role="group" aria-label="نوع الحساب">{FILTERS.map(([k,l])=><button key={k} type="button" className={role===k?'is-on':''} aria-pressed={role===k} onClick={()=>setRole(k)}>{l}</button>)}</div>
    {loading?<p role="status">جارٍ تحميل الحسابات…</p>:<ul className="access-list">{list.map(a=><li key={a.id}><button type="button" className={picked===a.id?'is-picked':''} onClick={()=>setPicked(a.id)}><span className="avatar">{a.name.trim().charAt(0)}</span><span><strong>{a.name}</strong><small>{ROLES[a.role]||a.role}{a.mosque_name?' · '+a.mosque_name:''}</small></span>{count(a.id)>0&&<em>{count(a.id)}</em>}</button></li>)}{!list.length&&<li className="muted">ما في حساب بهالاسم.</li>}</ul>}
   </div>
   <div className="access-person panel">
    {!person?<div className="access-empty"><UserRound size={34}/><p>اختار حساب من القائمة لتشوف شو بيقدر يستعمل، وتغيّر إلو.</p></div>:<>
     <header><span className="avatar">{person.name.trim().charAt(0)}</span><div><h3>{person.name}</h3><p>{ROLES[person.role]||person.role}{person.mosque_name?' · '+person.mosque_name:''}</p></div>{count(person.id)>0&&<button type="button" className="text-button danger-text" onClick={async()=>{if(await confirmation.ask('شيل كل الاستثناءات عن '+person.name+'؟ برجع متل غيرو.')){setDirty(true);setGrants(g=>{const users={...g.users};delete users[person.id];return {users}})}}}><X size={15}/>رجّعو متل الكل</button>}</header>
     <ul className="access-services">{SERVICES.map(([key,label])=>{const st=grantState(grants,person.id,key),b=base(person,key),now=st==='on'?true:st==='off'?false:b;return <li key={key} className={'is-'+st}><div><strong>{label}</strong><small>{st==='on'&&!b?<><Sparkles size={13}/> تجربة مبكرة: مفتوحة إلو بس</>:st==='off'&&b?<><Ban size={13}/> مسكّرة عنو بس</>:now?'متاحة إلو متل غيرو':'مطفاية عند الكل'}</small></div><div className="access-seg" role="radiogroup" aria-label={label}>{([['default','متل الكل'],['on','افتحها إلو'],['off','سكّرها عنو']] as [GrantState,string][]).map(([s,l])=><button key={s} type="button" role="radio" aria-checked={st===s} className={st===s?'is-on':''} onClick={()=>change(key,s)}>{l}</button>)}</div></li>})}</ul>
     <p className="muted">هيدا بيفتح أو بيسكّر الخدمة بس. شغلات متل إنو المدرّس يعدّل ملفات الطلاب لسّا ماشية حسب نوع الحساب.</p>
     <SpecialAccountPanel uid={person.id} name={person.name}/>
    </>}
   </div>
  </div>
  <div className="panel service-save"><span>{dirty?'في تعديلات مش محفوظة':'المحفوظ هو المعتمد'}</span><button className="btn secondary" disabled={busy||loading} onClick={async()=>{if(!dirty||(await confirmation.ask('تتجاهل التعديلات وترجع تحمّل؟')))load()}}><RefreshCw size={16}/>إعادة تحميل</button><button className="btn primary" disabled={!dirty||loading||busy} onClick={save}><Save size={17}/>{busy?'جارٍ الحفظ…':'حفظ'}</button></div>
 </section>;
}
