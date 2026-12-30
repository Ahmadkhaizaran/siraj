'use client';
import {useCallback,useEffect,useState} from 'react';
import {House,BookOpen,Sprout,UserRound} from 'lucide-react';
import {useMe,beirutToday,FARD,startSync,type DayLog} from '../../lib/siraj-me';
import {Today} from './today';
import {MushafTab,Reader} from './mushaf';
import {RecitationsSheet,usableReciter} from './recitations';
import {WorshipTab} from './worship';
import {AccountTab} from './account';
import {AdhkarSheet,TasbeehSheet,QiblaSheet} from './sheets';
import {CITIES} from '../../lib/prayer-calc';
import {MomentPanel} from './moment';
import {MemorizeTest} from './memorize-test';
import {SettingsSheet,LockScreen,useLook,lockId} from './settings';
import {StudentSheet,type StudentPage} from './student-space';
import {Sheet,SirajMark,usePrayers,useNow,type AppUser} from './shared';
import {fx,type Fx} from './feedback';
import {Welcome} from './welcome';
import {SURAHS} from '../../lib/quran';
import {setLang,loadLang,translateDom,langInfo,setSurahNames,toEnglish} from '../../lib/i18n';

type Tab='today'|'mushaf'|'worship'|'me';
type Open={kind:'reader';surah:number;ayah?:number}|{kind:'adhkar';cat:string}|{kind:'tasbeeh'}|{kind:'qibla'}|{kind:'recite'}|{kind:'test'}|{kind:'settings'}|{kind:'student';page:StudentPage}|null;
/* Right to left: اليوم، عباداتي، then the lamp, then المصحف، حسابي. */
const TABS:[Tab,string,any][]=[['today','اليوم',House],['worship','عباداتي',Sprout],['mushaf','المصحف',BookOpen],['me','حسابي',UserRound]];

export default function SirajApp(){
 const {me,update,updateDay,reset}=useMe();
 const [tab,setTab]=useState<Tab>('today'),[open,setOpen]=useState<Open>(null),[radial,setRadial]=useState(false),[toast,setToast]=useState('');
 const [user,setUser]=useState<AppUser>(null),[checked,setChecked]=useState(false),[ready,setReady]=useState(false),[welcomed,setWelcomed]=useState(false);
 useEffect(()=>{fetch('/api/auth/status',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then((d:any)=>{if(d?.user){setUser({id:d.user.id,name:d.user.name,role:d.user.role,mosque_id:d.user.mosque_id,username:d.user.username});startSync()}}).catch(()=>{}).finally(()=>setChecked(true))},[]);
 setLang(me?.lang);
 const langCode=me?me.lang||'ar':null;
 /* Another language: set the page direction and translate the app's words in place, then show it. */
 useEffect(()=>{if(!langCode)return;const root=document.documentElement,info=langInfo(langCode),before=[root.lang,root.dir];root.lang=info.code;root.dir=info.dir;
  if(langCode==='ar'){setReady(true);return()=>{root.lang=before[0];root.dir=before[1]}}
  let stop=()=>{},live=true;setSurahNames(SURAHS);loadLang(langCode).then(()=>{if(!live)return;stop=translateDom(document.body);const tt=toEnglish(document.title);if(tt)document.title=tt;setReady(true)});
  return()=>{live=false;stop();root.lang=before[0];root.dir=before[1]}},[langCode]);
 /* The app is light only for now: keep the page light while it is open, then hand the theme back. */
 useEffect(()=>{const root=document.documentElement,before=root.getAttribute('data-theme'),scheme=root.style.colorScheme;
  const force=()=>{if(root.getAttribute('data-theme')!=='light')root.setAttribute('data-theme','light');if(root.style.colorScheme!=='light')root.style.colorScheme='light'};force();
  const watch=new MutationObserver(force);watch.observe(root,{attributes:true,attributeFilter:['data-theme','style']});
  return()=>{watch.disconnect();if(before)root.setAttribute('data-theme',before);root.style.colorScheme=scheme}},[]);
 useEffect(()=>{const t=new URLSearchParams(location.search).get('tab');if(t&&TABS.some(([k])=>k===t))setTab(t as Tab)},[]);
 const now=useNow();
 const look=useLook(me);
 const [locked,setLocked]=useState(()=>typeof window!=='undefined'&&!!lockId());
 useEffect(()=>{let away=0;const fn=()=>{if(document.hidden){away=Date.now();return}if(lockId()&&away&&Date.now()-away>60000)setLocked(true)};document.addEventListener('visibilitychange',fn);return()=>document.removeEventListener('visibilitychange',fn)},[]);
 const prayers=usePrayers(me,user);
 const tell=(m:string,sound:Fx|null='mark')=>{if(sound)fx(sound);setToast(m);window.setTimeout(()=>setToast(''),2600)};
 const dayUpdate=useCallback((fn:(d:DayLog)=>DayLog)=>updateDay(beirutToday(),fn),[updateDay]);
 const go=(t:Tab)=>{setTab(t);setRadial(false);window.scrollTo({top:0})};
 const openWhat=(what:string,arg?:string)=>{setRadial(false);if(what==='reader')setOpen({kind:'reader',surah:me!.pos.surah,ayah:me!.pos.ayah});else if(what==='adhkar')setOpen({kind:'adhkar',cat:arg||'morning'});else if(what==='tasbeeh')setOpen({kind:'tasbeeh'});else if(what==='qibla')setOpen({kind:'qibla'})};
 if(!me||!ready)return <div className="sj-app"><div className="sj-shell"><div className="sj-loading"><SirajMark size={44}/></div></div></div>;
 const marks=me.days[beirutToday()]?.prayers||{};
 const waiting=FARD.filter(([k])=>{const at=prayers?.prayers.find(p=>p.key===k)?.at;return at!==undefined&&at<=now&&!marks[k]}).length;
 return <div className={'sj-app look-'+look.shown+(radial?' radial-open':'')+(look.zoom!==1?' ui-zoomed':'')} data-mushaf={look.mushaf} style={look.zoom!==1?{['--ui-zoom' as string]:look.zoom}:undefined}>
  <span className="sj-bg" aria-hidden="true"/>
  <main className="sj-shell" id="siraj-main">
   {tab==='today'&&<Today me={me} user={user} prayers={prayers} now={now} onDay={dayUpdate} update={update} open={openWhat}/>}
   {tab==='mushaf'&&<MushafTab me={me} user={user} update={update} openStudent={user?.role==='student'?page=>setOpen({kind:'student',page}):undefined} openRecitations={()=>setOpen({kind:'recite'})} openReader={(surah,ayah)=>setOpen({kind:'reader',surah,ayah})} openTest={()=>setOpen({kind:'test'})}/>}
   {tab==='worship'&&<WorshipTab me={me} user={user} signedIn={!!user} update={update} updateDay={updateDay} openReader={(surah,ayah)=>setOpen({kind:'reader',surah,ayah})} openTool={(w,arg)=>openWhat(w,arg)} openStudent={page=>setOpen({kind:'student',page})}/>}
   {tab==='me'&&<AccountTab me={me} user={user} update={update} reset={()=>{reset();tell('مُسح سجلّك من هذا الجهاز',null)}} openQibla={()=>openWhat('qibla')} openSettings={()=>setOpen({kind:'settings'})} openStudent={page=>setOpen({kind:'student',page})}/>}
  </main>
  {radial&&<MomentPanel me={me} prayers={prayers} now={now} onDay={dayUpdate} open={openWhat} onClose={()=>setRadial(false)} tell={tell}/>}
  <nav className="sj-dock" aria-label="أقسام سراج">
   {TABS.slice(0,2).map(([k,t,Icon])=><button key={k} type="button" className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>go(k)}><Icon size={22}/><span>{t}</span></button>)}
   <button type="button" className={'sj-lamp'+(radial?' lit':'')} aria-label={radial?'إغلاق نور الوقت':'نور الوقت: عمل هذا الوقت'} aria-expanded={radial} onClick={()=>setRadial(r=>!r)}><span className="sj-lamp-star" aria-hidden="true"/><span className="sj-lamp-core"><SirajMark size={28} light/></span>{!radial&&waiting>0&&<i className="sj-lamp-badge" aria-label={waiting+' صلوات لم تسجّلها'}>{waiting}</i>}</button>
   {TABS.slice(2).map(([k,t,Icon])=><button key={k} type="button" className={tab===k?'on':''} aria-current={tab===k?'page':undefined} onClick={()=>go(k)}><Icon size={22}/><span>{t}</span></button>)}
  </nav>
  {open?.kind==='reader'&&<Reader me={me} surah={open.surah} ayah={open.ayah} onClose={()=>setOpen(null)} update={update}/>}
  {open?.kind==='student'&&<StudentSheet page={open.page} onClose={()=>setOpen(null)}/>}
  {open?.kind==='settings'&&<SettingsSheet me={me} update={update} onClose={()=>setOpen(null)} openRecitations={()=>setOpen({kind:'recite'})}/>}
  {open?.kind==='test'&&<MemorizeTest user={user} onClose={()=>setOpen(null)} openReader={(surah,ayah)=>setOpen({kind:'reader',surah,ayah})}/>}
  {open?.kind==='recite'&&<RecitationsSheet value={usableReciter(me.reciter)} onPick={id=>update(st=>({...st,reciter:id}))} onClose={()=>setOpen(null)}/>}
  {open?.kind==='adhkar'&&<AdhkarSheet start={open.cat} onClose={()=>setOpen(null)} updateDay={updateDay}/>}
  {open?.kind==='tasbeeh'&&<TasbeehSheet me={me} onClose={()=>setOpen(null)} updateDay={updateDay}/>}
  {open?.kind==='qibla'&&(()=>{const c=CITIES.find(x=>x.id===me.city)||CITIES[0],here=me.city==='here'&&me.coords;return <QiblaSheet lat={here?me.coords!.lat:c.lat} lng={here?me.coords!.lng:c.lng} place={here?'موقعك':c.name} onClose={()=>setOpen(null)}/>})()}
  {toast&&<p className="sj-toast" role="status">{toast}</p>}
  {locked&&<LockScreen onOpen={()=>setLocked(false)}/>}
  {checked&&!user&&!me.onboarded&&!welcomed&&<Welcome me={me} update={update} onDone={()=>setWelcomed(true)}/>}
 </div>;
}
