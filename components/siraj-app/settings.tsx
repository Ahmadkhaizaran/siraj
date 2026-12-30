'use client';
/**
 * Settings: how the app looks (mode, text size, seasonal touches), what this phone does (screen on with the
 * mushaf, app lock, mushaf look, offline libraries, notifications) and about Siraj. Everything is kept in the
 * personal log, so it follows a signed-in account to other devices.
 */
import {useEffect,useState,type ReactNode} from 'react';
import {Sun,Fingerprint,Palette,Library,Headphones,Bell,ChevronLeft,Sparkles,Volume2,Target,ShieldCheck,UserX} from 'lucide-react';
import {type MeState} from '../../lib/siraj-me';
import {hijriParts} from '../../lib/islamic-calendar';
import {Sheet,Segmented} from './shared';
import {fx,soundOn,setSoundOn} from './feedback';
import {GoalSheet} from './goal';

export type Look='white'|'cream'|'night'|'phone';
export type UiSize='phone'|'small'|'normal'|'large'|'larger';
export type MushafLook='app'|'white'|'cream'|'night';
export const UI_ZOOM:Record<UiSize,number>={phone:1,small:.92,normal:1,large:1.1,larger:1.22};

/** The mode actually shown: «كهاتفي» follows the phone's light or dark setting. */
export function useLook(me:MeState|null){
 const [dark,setDark]=useState(false);
 useEffect(()=>{const q=window.matchMedia('(prefers-color-scheme: dark)');const fn=()=>setDark(q.matches);fn();q.addEventListener('change',fn);return()=>q.removeEventListener('change',fn)},[]);
 const look=me?.look||'cream';
 const shown=look==='phone'?(dark?'night':'cream'):look;
 const mushaf=(me?.mushafLook&&me.mushafLook!=='app')?me.mushafLook:shown;
 return {shown,mushaf,zoom:UI_ZOOM[me?.uiSize||'phone']};
}

/** The season shown on «اليوم», when seasonal touches are on: Ramadan, the two Eids and the first ten of Dhul Hijja. */
export function season(day:string):null|{key:'ramadan'|'fitr'|'adha'|'ten';title:string;line:string}{
 if(typeof location!=='undefined'){const t=new URLSearchParams(location.search).get('season');if(t==='ramadan'||t==='fitr'||t==='adha'||t==='ten')return SEASONS[t]}
 const h=hijriParts(day);
 if(h.month===9)return SEASONS.ramadan;
 if(h.month===10&&h.day<=3)return SEASONS.fitr;
 if(h.month===12&&h.day>=10&&h.day<=13)return SEASONS.adha;
 if(h.month===12&&h.day<10)return SEASONS.ten;
 return null;
}
const SEASONS={
 ramadan:{key:'ramadan' as const,title:'رمضان مبارك',line:'شهر القرآن. تقبّل الله صيامك وقيامك.'},
 fitr:{key:'fitr' as const,title:'عيد فطر مبارك',line:'تقبّل الله منّا ومنكم، وكل عام وأنت بخير.'},
 adha:{key:'adha' as const,title:'عيد أضحى مبارك',line:'تقبّل الله منّا ومنكم، وكل عام وأنت بخير.'},
 ten:{key:'ten' as const,title:'العشر من ذي الحجة',line:'أفضل أيام الدنيا. أكثِر من الذكر والعمل الصالح.'},
};

const LOCK_KEY='siraj:lock:v1';
export const lockId=()=>{try{return localStorage.getItem(LOCK_KEY)}catch{return null}};
const b64=(buf:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function lockSupported(){try{return !!window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}catch{return false}}
/** Asks the phone for the fingerprint, face or device code. True when the person passed it. */
export async function unlock(){const id=lockId();if(!id)return true;
 try{await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:unb64(id)}],userVerification:'required',timeout:60000}});return true}catch{return false}}

export function SettingsSheet({me,update,onClose,openRecitations}:{me:MeState;update:(fn:(s:MeState)=>MeState)=>void;onClose:()=>void;openRecitations:()=>void}){
 const set=<K extends keyof MeState>(k:K,v:MeState[K])=>{fx('mark');update(s=>({...s,[k]:v}))};
 const [lockOn,setLockOn]=useState(false),[lockMsg,setLockMsg]=useState(''),[canLock,setCanLock]=useState<boolean|null>(null);
 const [perm,setPerm]=useState<string>(''),[sound,setSound]=useState(()=>typeof window==='undefined'?true:soundOn()),[goal,setGoal]=useState(false);
 useEffect(()=>{setLockOn(!!lockId());lockSupported().then(setCanLock);setPerm(typeof Notification==='undefined'?'none':Notification.permission)},[]);
 const toggleLock=async()=>{setLockMsg('');
  if(lockOn){if(!await unlock()){setLockMsg('يجب أن تفتح بالبصمة أو الرمز لإلغاء القفل.');return}localStorage.removeItem(LOCK_KEY);setLockOn(false);fx('mark');return}
  try{const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'سراج'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'siraj',displayName:'سراج'},
   pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000}}) as PublicKeyCredential|null;
   if(!c)throw Error();localStorage.setItem(LOCK_KEY,b64(c.rawId));setLockOn(true);fx('done')}catch{setLockMsg('لم يعمل القفل. حاول مرة أخرى.')}};
 const askNotify=async()=>{if(typeof Notification==='undefined')return;const p=await Notification.requestPermission();setPerm(p)};
 const size=me.uiSize||'phone';
 return <Sheet full title="الإعدادات" onClose={onClose}>
  <div className="sj-settings">
   <h3 className="sj-set-label">المظهر</h3>
   <section className="sj-glass sj-card sj-set-card">
    <p className="sj-set-name">الوضع</p>
    <Segmented label="الوضع" value={me.look||'cream'} onChange={v=>set('look',v)} options={[['phone','حسب الهاتف'],['night','ليلي'],['cream','كريمي'],['white','أبيض']]}/>
    <p className="sj-set-name">حجم النص</p>
    <Segmented label="حجم النص" value={size} onChange={v=>set('uiSize',v)} options={[['phone','حسب الهاتف'],['small','صغير'],['normal','عادي'],['large','كبير'],['larger','أكبر']]}/>
    <p className="sj-set-preview">هكذا يظهر النص في سراج. للمصحف حجم خط خاص به من داخل المصحف.</p>
    <Row icon={<Volume2 size={20}/>} title="الأصوات" sub="رنّة عند إتمام الذكر، وعند التوجّه إلى القبلة"><Switch on={sound} label="الأصوات" onChange={v=>{setSound(v);setSoundOn(v);if(v)fx('done')}}/></Row>
    <Row icon={<Sparkles size={20}/>} title="زينة المواسم" sub="تهنئة وزينة خفيفة برمضان والعيدين والعشر، على «اليوم»"><Switch on={me.seasonal!==false} label="زينة المواسم" onChange={v=>set('seasonal',v)}/></Row>
   </section>

   <h3 className="sj-set-label">على هذا الجهاز</h3>
   <section className="sj-glass sj-card sj-set-card">
    <Row icon={<Sun size={20}/>} title="إبقاء الشاشة مضاءة" sub="ما دام المصحف مفتوحًا"><Switch on={me.awake!==false} label="إبقاء الشاشة مضاءة" onChange={v=>set('awake',v)}/></Row>
    <Row icon={<Fingerprint size={20}/>} title="قفل سراج" sub={canLock===false?'لا يدعم جهازك أو متصفّحك القفل بالبصمة هنا':'ببصمتك أو رمز جهازك لفتحه، عند عودتك إليه بعد دقيقة'}>
     <Switch on={lockOn} label="قفل سراج" disabled={!canLock&&!lockOn} onChange={toggleLock}/></Row>
    {lockMsg&&<p className="sj-email-error" role="alert">{lockMsg}</p>}
    <div className="sj-set-row col"><span className="sj-set-icon"><Palette size={20}/></span><span><b>شكل المصحف</b><small>لون صفحات المصحف، أو مثل التطبيق</small></span></div>
    <Segmented label="شكل المصحف" value={me.mushafLook||'app'} onChange={v=>set('mushafLook',v)} options={[['app','كالتطبيق'],['white','أبيض'],['cream','كريمي'],['night','ليلي']]}/>
    <Row icon={<Library size={20}/>} title="مكتبة التفاسير" sub="تفاسير تُحمّل وتُقرأ دون اتصال"><span className="sj-soon">قريبًا</span></Row>
    <Row icon={<Headphones size={20}/>} title="التلاوات على الجهاز" sub="حمّل قارئك لتستمع دون اتصال" onClick={()=>{onClose();openRecitations()}}><ChevronLeft size={18}/></Row>
    <Row icon={<Bell size={20}/>} title="الإشعارات" sub={perm==='granted'?'مسموحة في هذا المتصفّح. ستأتي التنبيهات والتطبيق مغلقًا مع تطبيق أندرويد.':perm==='denied'?'مغلقة. يمكنك فتحها من إعدادات المتصفّح أو الهاتف.':perm==='none'?'لا يدعم هذا المتصفّح الإشعارات.':'لم تسمح بها بعد'}>
     {perm==='default'?<button type="button" className="sj-btn ghost" onClick={askNotify}>اسمح</button>:<span className={'sj-soon'+(perm==='granted'?' ok':'')}>{perm==='granted'?'مفعّلة':'—'}</span>}</Row>
   </section>

   <h3 className="sj-set-label">عن سراج</h3>
   <section className="sj-glass sj-card sj-set-card">
    <Row icon={<Target size={20}/>} title="هدفنا من سراج" sub="لماذا بدأنا سراج، وإلى أين نمضي" onClick={()=>setGoal(true)}><ChevronLeft size={18}/></Row>
    <Row icon={<ShieldCheck size={20}/>} title="سياسة الخصوصية" sub="ما نجمعه من بيانات وكيف نحميها" onClick={()=>{location.href='/privacy'}}><ChevronLeft size={18}/></Row>
    <Row icon={<UserX size={20}/>} title="طلب حذف الحساب" sub="كيف تحذف حسابك وبياناتك" onClick={()=>{location.href='/delete-account'}}><ChevronLeft size={18}/></Row>
   </section>
  </div>
  {goal&&<GoalSheet onClose={()=>setGoal(false)}/>}
 </Sheet>;
}

function Row({icon,title,sub,children,onClick}:{icon:ReactNode;title:string;sub:string;children?:ReactNode;onClick?:()=>void}){
 const body=<><span className="sj-set-icon">{icon}</span><span><b>{title}</b><small>{sub}</small></span>{children}</>;
 return onClick?<button type="button" className="sj-set-row" onClick={onClick}>{body}</button>:<div className="sj-set-row">{body}</div>;
}
function Switch({on,label,onChange,disabled}:{on:boolean;label:string;onChange:(v:boolean)=>void;disabled?:boolean}){
 return <button type="button" className={'sj-switch '+(on?'on':'')} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={()=>onChange(!on)}><span/></button>;
}

/** Covers the app until the phone confirms it is the owner. */
export function LockScreen({onOpen}:{onOpen:()=>void}){
 const [fails,setFails]=useState(0);
 const go=async()=>{if(await unlock()){fx('done');onOpen()}else setFails(n=>n+1)};
 useEffect(()=>{go()},[]);// eslint-disable-line react-hooks/exhaustive-deps
 return <div className="sj-lock" role="dialog" aria-modal="true" aria-label="سراج مقفل">
  <span className="sj-lock-mark"><Fingerprint size={40}/></span>
  <h2>سراج مقفل</h2>
  <p>افتحه ببصمتك أو رمز جهازك.</p>
  <button type="button" className="sj-btn" onClick={go}>افتح</button>
  {fails>=3&&<button type="button" className="sj-email-link" onClick={()=>{if(!confirm('سيُمسح سجلّ سراج من هذا الجهاز ويُلغى القفل. إذا كان لديك حساب، يعود سجلّك عند دخولك.'))return;localStorage.removeItem(LOCK_KEY);localStorage.removeItem('siraj:me:v1');location.reload()}}>البصمة لا تعمل؟ امسح سجلّ هذا الجهاز وافتح</button>}
 </div>;
}
