'use client';
/**
 * Mosque work inside the app: teachers and supervisors no longer leave for a separate dashboard. Each tool opens
 * the same mosque page they had before, in a full sheet of the app, without that page's own header and bar.
 */
import {useState} from 'react';
import {Users,UserRoundCog,BookOpen,CalendarClock,ClipboardCheck,TrendingUp,ChevronLeft,LogOut} from 'lucide-react';
import {Sheet,type AppUser} from './shared';

export type MosquePage='students'|'team'|'circles'|'my-circles'|'individual-recitation'|'attendance'|'reports';
const TITLES:Record<MosquePage,string>={students:'الطلاب','team':'المعلّمون والصلاحيات',circles:'الحلقات','my-circles':'حلقاتي','individual-recitation':'مواعيد التسميع',attendance:'الحضور والغياب',reports:'التقارير'};

export function MosquePanel({page,day,onClose}:{page:MosquePage;day?:string;onClose:()=>void}){
 const src='/?embed=1&go='+page+(day?'&day='+encodeURIComponent(day):'');
 return <Sheet full title={TITLES[page]} onClose={onClose}>
  <iframe className="sj-mosque-frame" src={src} title={TITLES[page]}/>
 </Sheet>;
}

/** The tools each role uses, as one glass card. Teachers see their own students, halaqat and appointments. */
export function StaffTools({user,onOpen}:{user:NonNullable<AppUser>;onOpen:(p:MosquePage)=>void}){
 const manager=user.role==='primary'||user.role==='supervisor';
 const rows:[MosquePage,string,string,any][]=manager?[
  ['students','الطلاب','إضافة الطلاب وملفاتهم وبيانات دخولهم',Users],
  ['team','المعلّمون والصلاحيات','حسابات الفريق وما يحق لكل حساب',UserRoundCog],
  ['circles','الحلقات','الحلقات ومواعيدها ومعلّموها',BookOpen],
  ['individual-recitation','مواعيد التسميع','جدول التسميع الفردي لكل الطلاب',CalendarClock],
  ['attendance','الحضور والغياب','تسجيل الحضور ومتابعته',ClipboardCheck],
  ['reports','التقارير','ملخّص الحضور والحفظ',TrendingUp],
 ]:[
  ['students','طلابي','طلاب حلقاتك وملفاتهم',Users],
  ['my-circles','حلقاتي','حلقاتك ودروسها',BookOpen],
  ['individual-recitation','كل المواعيد','مواعيد التسميع الفردي',CalendarClock],
 ];
 return <section className="sj-glass sj-card sj-set-card">
  <div className="sj-card-head"><h3>{manager?'إدارة المسجد':'عملي في المسجد'}</h3></div>
  {rows.map(([k,t,s,Icon])=><button key={k} type="button" className="sj-set-row" onClick={()=>onOpen(k)}><span className="sj-set-icon"><Icon size={20}/></span><span><b>{t}</b><small>{s}</small></span><ChevronLeft size={18}/></button>)}
 </section>;
}

export function useMosquePanel(){
 const [panel,setPanel]=useState<{page:MosquePage;day?:string}|null>(null);
 return {open:(page:MosquePage,day?:string)=>setPanel({page,day}),view:panel&&<MosquePanel page={panel.page} day={panel.day} onClose={()=>setPanel(null)}/>};
}

export function SignOut(){
 return <button type="button" className="sj-btn ghost wide sj-danger-text" onClick={()=>fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}).finally(()=>location.replace('/app?tab=me'))}><LogOut size={16}/>تسجيل الخروج</button>;
}
