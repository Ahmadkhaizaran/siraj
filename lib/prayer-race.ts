/**
 * Prayer race (سباق الصلاة) — trial version.
 * Points live only in this browser (localStorage) until the database tables are approved.
 * Halaqa points and ranks are separate and untouched.
 */
export type PrayerKey='Fajr'|'Dhuhr'|'Asr'|'Maghrib'|'Isha';
export type EntryKey=PrayerKey|'Fajr-s'|'Dhuhr-s'|'Maghrib-s'|'Isha-s'|'Qiyam';
export const FARD:{key:PrayerKey;name:string;points:number;sunnah?:{key:EntryKey;label:string}}[]=[
 {key:'Fajr',name:'الفجر',points:10,sunnah:{key:'Fajr-s',label:'سنّة الفجر · ركعتين قبلها'}},
 {key:'Dhuhr',name:'الظهر',points:5,sunnah:{key:'Dhuhr-s',label:'سنّة الظهر · ٤ ركعات بعدها'}},
 {key:'Asr',name:'العصر',points:5},
 {key:'Maghrib',name:'المغرب',points:5,sunnah:{key:'Maghrib-s',label:'سنّة المغرب · ركعتين بعدها'}},
 {key:'Isha',name:'العشاء',points:5,sunnah:{key:'Isha-s',label:'سنّة العشاء · ركعتين بعدها'}},
];
export const SUNNAH_POINTS=2;
export const QIYAM_POINTS=5;
export const DAILY_MAX=FARD.reduce((n,p)=>n+p.points+(p.sunnah?SUNNAH_POINTS:0),0)+QIYAM_POINTS;
export function entryPoints(key:EntryKey){if(key==='Qiyam')return QIYAM_POINTS;if(key.endsWith('-s'))return SUNNAH_POINTS;return FARD.find(p=>p.key===key)!.points}
export type Log=Record<string,EntryKey[]>;
export type Redemption={id:string;gift:string;cost:number;at:number};
const logKey=(uid:string)=>'siraj:prayer-race:v1:'+uid;
const storeKey=(uid:string)=>'siraj:nour-store:v1:'+uid;
const read=<T,>(key:string,fallback:T):T=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw) as T:fallback}catch{return fallback}};
const write=(key:string,value:unknown)=>{try{localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event('siraj-prayer-race'))}catch{/* Private mode: keep working in memory. */}};
export const readLog=(uid:string)=>read<Log>(logKey(uid),{});
export const writeLog=(uid:string,log:Log)=>write(logKey(uid),log);
export const readRedemptions=(uid:string)=>read<Redemption[]>(storeKey(uid),[]);
export const writeRedemptions=(uid:string,list:Redemption[])=>write(storeKey(uid),list);
export const dayPoints=(entries:EntryKey[]=[])=>entries.reduce((n,k)=>n+entryPoints(k),0);
export const totalPoints=(log:Log)=>Object.values(log).reduce((n,e)=>n+dayPoints(e),0);
export const spentPoints=(list:Redemption[])=>list.reduce((n,r)=>n+r.cost,0);
export function shiftDay(day:string,by:number){return new Date(Date.parse(day+'T12:00:00Z')+by*86400000).toISOString().slice(0,10)}
/** Consecutive days with Fajr logged, ending today (or yesterday if today's Fajr is not logged yet). */
export function fajrStreak(log:Log,today:string){let day=log[today]?.includes('Fajr')?today:shiftDay(today,-1),n=0;while(log[day]?.includes('Fajr')){n++;day=shiftDay(day,-1)}return n}
export function weekPoints(log:Log,today:string){let n=0;for(let i=0;i<7;i++)n+=dayPoints(log[shiftDay(today,-i)]);return n}
export const arabicDigits=(n:number|string)=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d]);
export function to12h(time:string){const [h,m]=time.split(':').map(Number);return arabicDigits((h%12||12)+':'+String(m).padStart(2,'0'))}
