/* Siraj's own tool icons: one line style on a 24 grid, cream strokes with one gold detail each. */
import type {ReactNode} from 'react';
export type SirajIconKey='quran'|'adhkar'|'tasbeeh'|'qibla'|'prayers'|'fasting'|'hijri'|'umrah'|'calendar'|'about'|'morningEvening'|'bedtime'|'waking'|'salah'|'hisn'|'dua';
const ICONS:Record<SirajIconKey,ReactNode>={
 quran:<><path d="M4 5.8c2.7-.6 5.3-.2 8 1.4 2.7-1.6 5.3-2 8-1.4v8.6c-2.7-.6-5.3-.2-8 1.4-2.7-1.6-5.3-2-8-1.4Z"/><path d="M12 7.2v8.6"/><path d="M7 17.5l10 3.5M17 17.5 7 21" className="acc"/></>,
 adhkar:<><path d="M3 18.5h18"/><path d="M7 18.5a5 5 0 0 1 10 0"/><path d="M12 10.5V8.3M6.2 13l-1.6-1.4M17.8 13l1.6-1.4"/><path d="M16.6 3.2a2.6 2.6 0 1 0 2.7 3.9 2.1 2.1 0 0 1-2.7-3.9Z" className="acc fill"/></>,
 tasbeeh:<><circle cx="12" cy="3.6" r="1.5"/><circle cx="16.4" cy="5.4" r="1.5"/><circle cx="18.2" cy="9.8" r="1.5"/><circle cx="16.4" cy="14.2" r="1.5"/><circle cx="7.6" cy="14.2" r="1.5"/><circle cx="5.8" cy="9.8" r="1.5"/><circle cx="7.6" cy="5.4" r="1.5"/><path d="M12 15.9v3.2" className="acc"/><path d="M12 19.1l1.4 1.9h-2.8Z" className="acc fill"/></>,
 qibla:<><circle cx="12" cy="12" r="8.6"/><path d="M15.6 8.4 13.2 13.2 8.4 15.6l2.4-4.8Z" className="acc fill"/><path d="M12 3.4v1.8M20.6 12h-1.8M12 20.6v-1.8M3.4 12h1.8"/></>,
 prayers:<><path d="M5 20.5V14a7 7 0 0 1 14 0v6.5Z"/><path d="M3.5 20.5h17"/><path d="M12 11v3.4l2.2 1.4"/><path d="M12.6 3a1.8 1.8 0 1 0 1.1 3.2 1.5 1.5 0 0 1-1.1-3.2Z" className="acc fill"/></>,
 fasting:<><path d="M4 13.5h16c0 3.9-3.6 6.5-8 6.5s-8-2.6-8-6.5Z"/><path d="M9 20h6"/><path d="M13.2 2.8a4 4 0 1 0 3.9 6.4 3.3 3.3 0 0 1-3.9-6.4Z" className="acc fill"/></>,
 hijri:<><path d="M6 5h12a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 18 21H6a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 6 5Z"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M12.6 12.2a3.3 3.3 0 1 0 3 5.2 2.7 2.7 0 0 1-3-5.2Z" className="acc fill"/></>,
 umrah:<><path d="M12 3 20 7 12 11 4 7Z" className="solid"/><path d="M4 7v9.5L12 21l8-4.5V7Z M12 11v10" className="solid"/><path d="M4 10.2l8 4.4 8-4.4" className="acc"/></>,
 calendar:<><path d="M6 5h12a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 18 21H6a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 6 5Z"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="8" cy="14.2" r="1.25" className="dot acc"/><circle cx="12" cy="14.2" r="1.25" className="dot acc"/><circle cx="16" cy="14.2" r="1.25" className="dot acc"/><circle cx="8" cy="17.6" r="1.25" className="dot"/><circle cx="12" cy="17.6" r="1.25" className="dot"/></>,
 about:<><path d="M3 12.8h13.2l4.6-2.3-2 3.7c-1.5 2.6-4.3 3.9-7.8 3.9-4.4 0-8-2-8-5.3Z"/><path d="M9.6 12.8c0-1.5 1.1-2.5 2.6-2.5s2.6 1 2.6 2.5"/><path d="M8.6 18.1 7.8 20.8h8.4l-.8-2.7"/><path d="M20 8.9c-1.3-1-1.3-2.8-.3-4.6.7 1.2 2 1.9 1.9 3.4-.1 1-.8 1.5-1.6 1.2Z" className="acc fill"/></>,
 morningEvening:<><circle cx="8" cy="12.6" r="3.1"/><path d="M8 6v1.4M8 17.8v1.4M2.2 12.6h1.4M4 8.6l1 1M4 16.6l1-1"/><path d="M18 7.4a5.2 5.2 0 1 0 3.3 9.4 4.2 4.2 0 0 1-3.3-9.4Z" className="acc fill"/></>,
 bedtime:<><path d="M13.6 3.6a8.4 8.4 0 1 0 6.9 13.2 6.8 6.8 0 0 1-6.9-13.2Z"/><path d="M17.8 3.4l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z" className="acc fill"/><circle cx="20.4" cy="10.4" r=".95" className="dot acc"/></>,
 waking:<><path d="M3 19.5h18"/><path d="M7 19.5a5 5 0 0 1 10 0"/><path d="M4.6 14.4l1.4 1M19.4 14.4l-1.4 1"/><path d="M12 12.2V3.8M9 6.8l3-3 3 3" className="acc"/></>,
 salah:<><rect x="6" y="3.4" width="12" height="17.2" rx="1.6"/><path d="M9.2 20.6v-8.4a2.8 2.8 0 0 1 5.6 0v8.4" className="acc"/><path d="M8.4 3.4V1.8M12 3.4V1.8M15.6 3.4V1.8M8.4 22.2v-1.6M12 22.2v-1.6M15.6 22.2v-1.6"/></>,
 hisn:<><path d="M12 2.8l7.4 2.8v5.6c0 4.8-3.1 8.4-7.4 10-4.3-1.6-7.4-5.2-7.4-10V5.6Z"/><path d="M13.2 7.8a3.6 3.6 0 1 0 2.6 6 3 3 0 0 1-2.6-6Z" className="acc fill"/></>,
 dua:<><path d="M4 11.6c0 4.6 3.6 8.4 8 8.4s8-3.8 8-8.4"/><path d="M4 11.6V9.4a1.2 1.2 0 0 1 2.4 0v2.6M20 11.6V9.4a1.2 1.2 0 0 0-2.4 0v2.6M12 20v-4"/><path d="M12 3.4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8Z" className="acc fill"/></>
};
export default function SirajIcon({name,size=26}:{name:SirajIconKey;size?:number}){
 return <svg className="siraj-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONS[name]}</svg>;
}
