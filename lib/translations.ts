/**
 * Translations of the meanings of the Quran, ayah by ayah, kept inside Siraj under /quran/tr/{code}/{surah}.json.
 * All come from QuranEnc (free to put in apps if the source is named): English via the QUL library, the rest from QuranEnc's own API.
 */
export type TransInfo={code:string;name:string;by:string;via?:string};
export const TRANSLATIONS:TransInfo[]=[
 {code:'en',name:'English',by:'Saheeh International',via:'QuranEnc عبر مكتبة QUL'},
 {code:'tr',name:'Türkçe',by:'Shaban Britch'},
 {code:'fa',name:'فارسی',by:'مرکز ترجمه رواد'},
 {code:'hi',name:'हिन्दी',by:'अज़ीज़ुल हक़ उमरी'},
 {code:'id',name:'Bahasa Indonesia',by:'Kompleks Raja Fahd'},
 {code:'fr',name:'Français',by:'Rachid Maach'},
 {code:'es',name:'Español',by:'Isa García'},
];
/** Translation shown for the app's language, or English when that language has none yet. */
export const transFor=(lang?:string)=>TRANSLATIONS.find(t=>t.code===lang)||TRANSLATIONS[0];
const cache=new Map<string,Promise<string[]>>();
export function loadTranslation(code:string,surah:number):Promise<string[]>{
 const k=code+surah;
 if(!cache.has(k))cache.set(k,fetch(`/quran/tr/${code}/${surah}.json`).then(r=>{if(!r.ok)throw Error();return (r.json() as Promise<string[]>).then(rows=>rows.map(t=>t.replace(/\s*\[\d+\]/g,'')))}).catch(e=>{cache.delete(k);throw e}));
 return cache.get(k)!;
}
