import {ArrowRight} from 'lucide-react';
import ThemeSwitcher from './theme-switcher';
export const SIRAJ_WHATSAPP='https://wa.me/96181358618';
export default function LegalPage({eyebrow,title,updated,children}:{eyebrow:string;title:string;updated:string;children:React.ReactNode}){
 return <div className="about-public legal-public"><header><a href="/" className="student-home-brand" aria-label="سِراج — الرئيسية">سِراج</a><div className="about-header-actions"><ThemeSwitcher/><a href="/" className="btn secondary"><ArrowRight size={16}/>العودة إلى المنصّة</a></div></header><main id="siraj-main"><div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p className="muted">آخر تحديث: {updated}</p></div></div><article className="panel legal-body">{children}</article></main></div>
}
