'use client';
import {useCallback,useEffect,useState,type CSSProperties} from 'react';
import {House,BookOpen,Sprout,UserRound,X,Sun,Moon,Check,Sparkles} from 'lucide-react';
import {useMe,beirutToday,FARD,type DayLog,type PrayerMark} from '../../lib/siraj-me';
import {Qibla} from '../siraj-tools';
import {Today} from './today';
import {MushafTab,Reader} from './mushaf';
import {WorshipTab} from './worship';
import {AccountTab} from './account';
import {AdhkarSheet,TasbeehSheet} from './sheets';
import {Sheet,SirajMark,usePrayers,useNow,type AppUser} from './shared';

type Tab='today'|'mushaf'|'worship'|'me';
type Open={kind:'reader';surah:number;ayah?:number}|{kind:'adhkar';cat:string}|{kind:'tasbeeh'}|{kind:'qibla'}|null;
const TABS:[Tab,string,any][]=[['today','اليوم',House],['mushaf','المصحف',BookOpen],['worship','عباداتي',Sprout],['me','حسابي',UserRound]];

export default function SirajApp(){
 const {me,update,updateDay,reset}=useMe();
 const [tab,setTab]=useState<Tab>('today'),[open,setOpen]=useState<Open>(null),[radial,setRadial]=useState(false),[toast,setToast]=useState('');
 const [user,setUser]=useState<AppUser>(null);
 useEffect(()=>{fetch('/api/auth/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{if(d?.user)setUser({id:d.user.id,name:d.user.name,role:d.user.role,mosque_id:d.user.mosque_id})}).catch(()=>{})},[]);
 useEffect(()=>{const t=new URLSearchParams(location.search).get('tab');if(t&&TABS.some(([k])=>k===t))setTab(t as Tab)},[]);
 const now=useNow();
 const prayers=usePrayers(me,user);
 const tell=(m:string)=>{setToast(m);window.setTimeout(()=>setToast(''),2600)};
 const dayUpdate=useCallback((fn:(d:DayLog)=>DayLog)=>updateDay(beirutToday(),fn),[updateDay]);
 const go=(t:Tab)=>{setTab(t);setRadial(false);window.scrollTo({top:0})};
 const openWhat=(what:string,arg?:string)=>{setRadial(false);if(what==='reader')setOpen({kind:'reader',surah:me!.pos.surah,ayah:me!.pos.ayah});else if(what==='adhkar')setOpen({kind:'adhkar',cat:arg||'morning'});else if(what==='tasbeeh')setOpen({kind:'tasbeeh'});else if(what==='qibla')setOpen({kind:'qibla'})};
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',hourCycle:'h23'}).format(new Date(now)));
 /** «صلّيت»: marks the prayer whose time has come most recently. */
 const prayedNow=()=>{setRadial(false);const due=(prayers?.prayers||[]).filter(p=>p.key!=='sunrise'&&p.at<=now).pop();if(!due){tell('لسّا ما دخل وقت الفجر');return}
  dayUpdate(d=>{const p={...(d.prayers||{})};p[due.key]=Math.max(1,p[due.key]||0) as PrayerMark;return {...d,prayers:p}});tell('تقبّل الله، سجّلت صلاة '+due.name)};
 if(!me)return <div className="sj-app"><div className="sj-shell"><div className="sj-loading"><SirajMark size={44}/></div></div></div>;
 const marks=me.days[beirutToday()]?.prayers||{};
 const waiting=FARD.filter(([k])=>{const at=prayers?.prayers.find(p=>p.key===k)?.at;return at!==undefined&&at<=now&&!marks[k]}).length;
 return <div className={'sj-app'+(radial?' radial-open':'')}>
  <span className="sj-bg" aria-hidden="true"/>
  <main className="sj-shell" id="siraj-main">
   {tab==='today'&&<Today me={me} user={user} prayers={prayers} now={now} onDay={dayUpdate} open={openWhat}/>}
   {tab==='mushaf'&&<MushafTab me={me} openReader={(surah,ayah)=>setOpen({kind:'reader',surah,ayah})}/>}
   {tab==='worship'&&<WorshipTab me={me} update={update} updateDay={updateDay}/>}
   {tab==='me'&&<AccountTab me={me} user={user} update={update} reset={()=>{reset();tell('انمسح سجلّك من هالجهاز')}} openQibla={()=>openWhat('qibla')}/>}
  </main>
  {radial&&<div className="sj-radial-veil" onClick={()=>setRadial(false)}>
   <nav className="sj-radial" aria-label="إجراءات سريعة" onClick={e=>e.stopPropagation()}>
    <button type="button" style={{'--i':0} as CSSProperties} onClick={prayedNow}><span><Check size={22}/></span>صلّيت</button>
    <button type="button" style={{'--i':1} as CSSProperties} onClick={()=>openWhat('reader')}><span><BookOpen size={22}/></span>وِردي</button>
    <button type="button" style={{'--i':2} as CSSProperties} onClick={()=>openWhat('adhkar',hour>=15||hour<3?'evening':'morning')}><span>{hour>=15||hour<3?<Moon size={22}/>:<Sun size={22}/>}</span>الأذكار</button>
    <button type="button" style={{'--i':3} as CSSProperties} onClick={()=>openWhat('tasbeeh')}><span><Sparkles size={22}/></span>المسبحة</button>
   </nav>
  </div>}
  <nav className="sj-dock" aria-label="أقسام سراج">
   {TABS.slice(0,2).map(([k,t,Icon])=><button key={k} type="button" className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>go(k)}><Icon size={22}/><span>{t}</span></button>)}
   <button type="button" className="sj-lamp" aria-label={radial?'إغلاق':'إجراءات سريعة'} aria-expanded={radial} onClick={()=>setRadial(r=>!r)}>{radial?<X size={26} color="#FAF8F2"/>:<SirajMark size={30} light/>}{!radial&&waiting>0&&<i className="sj-lamp-badge" aria-label={waiting+' صلوات ما سجّلتها'}>{waiting}</i>}</button>
   {TABS.slice(2).map(([k,t,Icon])=><button key={k} type="button" className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>go(k)}><Icon size={22}/><span>{t}</span></button>)}
  </nav>
  {open?.kind==='reader'&&<Reader me={me} surah={open.surah} ayah={open.ayah} onClose={()=>setOpen(null)} update={update}/>}
  {open?.kind==='adhkar'&&<AdhkarSheet start={open.cat} onClose={()=>setOpen(null)} updateDay={updateDay}/>}
  {open?.kind==='tasbeeh'&&<TasbeehSheet me={me} onClose={()=>setOpen(null)} updateDay={updateDay}/>}
  {open?.kind==='qibla'&&<Sheet title="اتجاه القبلة" onClose={()=>setOpen(null)}><div className="sj-qibla"><Qibla/></div></Sheet>}
  {toast&&<p className="sj-toast" role="status">{toast}</p>}
 </div>;
}
