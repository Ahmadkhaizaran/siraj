/** A "special account": a private theme, a display name and private notes that only the platform owner
 * sets for one person. Stored as one settings row per account (approved by the owner, Dec 20). */
export const profileKey=(uid:string)=>'user-profile:'+uid;
export const THEMES=[
 {id:'yasmina',name:'ياسمينة',note:'أبيض الياسمين، قلب أصفر هادي، وورق أخضر.',swatch:['#FCFAF3','#F3DE8A','#3E6A4B']},
] as const;
export type ThemeId=typeof THEMES[number]['id'];
export type ProfileMessage={id:string;text:string;at:string};
export type ProfileLink={label:string;url:string};
export type UserProfile={theme?:ThemeId;display_name?:string;email?:string;link?:ProfileLink;books?:boolean;messages?:ProfileMessage[]};
/** Only plain https addresses, so a button can never run script or open an app. */
export function safeLink(url:unknown):string{if(typeof url!=='string')return '';try{const u=new URL(url.trim());return u.protocol==='https:'&&!u.username&&!u.password?u.toString():''}catch{return ''}}
const THEME_IDS=new Set<string>(THEMES.map(t=>t.id));
const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim().slice(0,max):'';
export function parseProfile(raw?:string|null):UserProfile{
 try{const p=raw?JSON.parse(raw):null;return p&&typeof p==='object'&&!Array.isArray(p)?normalizeProfile(p):{}}catch{return {}}
}
/** Keeps only known fields with safe lengths; drops anything else. */
export function normalizeProfile(v:any):UserProfile{
 const out:UserProfile={};
 if(v&&THEME_IDS.has(v.theme))out.theme=v.theme;
 const name=clean(v?.display_name,60);if(name)out.display_name=name;
 const email=clean(v?.email,120).toLowerCase();if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))out.email=email;
 const linkUrl=safeLink(v?.link?.url),linkLabel=clean(v?.link?.label,40);if(linkUrl)out.link={label:linkLabel||'افتح الرابط',url:linkUrl};
 if(v?.books===true)out.books=true;
 if(Array.isArray(v?.messages)){
  const messages=v.messages.slice(0,20).map((m:any)=>({id:clean(m?.id,40)||Math.random().toString(36).slice(2,10),text:clean(m?.text,600),at:clean(m?.at,40)||new Date().toISOString()})).filter((m:ProfileMessage)=>m.text);
  if(messages.length)out.messages=messages;
 }
 return out;
}
export const emptyProfile=(p:UserProfile)=>!p.theme&&!p.display_name&&!p.email&&!p.link&&!p.books&&!p.messages?.length;
/** Yasmina: jasmine petals (ivory), a soft yellow heart and leaf green. Text stays dark on light and cream on dark. */
export const THEME_TOKENS:Record<ThemeId,Record<string,string>>={
 yasmina:{'--mosque-primary':'#3E6A4B','--mosque-hover':'#2E5139','--mosque-bright':'#F3DE8A','--mosque-glow':'#E6CF74','--mosque-soft':'#F4F0E2','--mosque-page':'#FCFAF3','--mosque-line':'#E7E0CB','--mosque-night':'#141A15','--mosque-surface':'#1B231D','--mosque-night-soft':'#233026','--mosque-night-line':'#33423A','--mosque-ink':'#22301F','--mosque-muted':'#55604F','--mosque-logo':'#3E6A4B'},
};
