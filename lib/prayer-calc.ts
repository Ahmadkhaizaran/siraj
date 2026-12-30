/**
 * Approximate prayer times computed on the device (astronomical formula), for people
 * using Siraj without a mosque account. Fajr 18°, Isha 17°, Asr by the shadow-length-1
 * rule, with a small precaution added. Times are shown as "تقريبي"; signed-in accounts
 * use their mosque's published times instead.
 */
export type City={id:string;name:string;lat:number;lng:number};
export const CITIES:City[]=[
 {id:'saida',name:'صيدا',lat:33.5571,lng:35.3729},
 {id:'beirut',name:'بيروت',lat:33.8938,lng:35.5018},
 {id:'tripoli',name:'طرابلس',lat:34.4367,lng:35.8497},
 {id:'tyre',name:'صور',lat:33.2704,lng:35.2038},
 {id:'nabatieh',name:'النبطية',lat:33.3772,lng:35.4836},
 {id:'zahle',name:'زحلة',lat:33.8463,lng:35.9020},
 {id:'akkar',name:'عكار',lat:34.5333,lng:36.0833},
];
export type CalcPrayer={key:string;name:string;time:string;at:number};
export const PRAYER_NAMES:[string,string][]=[['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
const rad=(d:number)=>d*Math.PI/180,deg=(r:number)=>r*180/Math.PI;
const fix=(a:number,b:number)=>{a=a-b*Math.floor(a/b);return a<0?a+b:a};
function sun(jd:number){
 const D=jd-2451545.0,g=fix(357.529+0.98560028*D,360),q=fix(280.459+0.98564736*D,360);
 const L=fix(q+1.915*Math.sin(rad(g))+0.020*Math.sin(rad(2*g)),360),e=23.439-0.00000036*D;
 const RA=fix(deg(Math.atan2(Math.cos(rad(e))*Math.sin(rad(L)),Math.cos(rad(L))))/15,24);
 return {decl:deg(Math.asin(Math.sin(rad(e))*Math.sin(rad(L)))),eqt:q/15-RA};
}
/** Minutes Beirut is ahead of UTC on that date (handles summer time). */
export function beirutOffset(day:string){
 const at=new Date(day+'T12:00:00Z');
 const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Beirut',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(at);
 const h=Number(p.find(x=>x.type==='hour')?.value),m=Number(p.find(x=>x.type==='minute')?.value);
 return (h*60+m)-12*60;
}
const clock=(minutes:number)=>{const m=Math.round(minutes)%1440,h=Math.floor(m/60),mm=m%60;return `${h%12||12}:${String(mm).padStart(2,'0')} ${h<12?'ص':'م'}`};
/** tzMinutes: the place's offset from UTC in minutes; Beirut's when left out. */
export function computePrayers(day:string,lat:number,lng:number,tzMinutes?:number):CalcPrayer[]{
 const [y,mo,d]=day.split('-').map(Number);
 const jd=Date.UTC(y,mo-1,d)/86400000+2440587.5-lng/360;
 const {decl,eqt}=sun(jd+0.5);
 const tz=(tzMinutes??beirutOffset(day))/60;
 const noon=12+tz-lng/15-eqt;
 const hourAngle=(alt:number)=>{const c=(Math.sin(rad(alt))-Math.sin(rad(lat))*Math.sin(rad(decl)))/(Math.cos(rad(lat))*Math.cos(rad(decl)));return deg(Math.acos(Math.max(-1,Math.min(1,c))))/15};
 const asrAlt=deg(Math.atan(1/(1+Math.tan(rad(Math.abs(lat-decl))))));
 const hours:Record<string,number>={
  fajr:noon-hourAngle(-18),sunrise:noon-hourAngle(-0.833),dhuhr:noon,asr:noon+hourAngle(asrAlt),maghrib:noon+hourAngle(-0.833),isha:noon+hourAngle(-17),
 };
 const precaution:Record<string,number>={fajr:2,sunrise:-2,dhuhr:3,asr:2,maghrib:3,isha:2};
 const midnightUtc=Date.UTC(y,mo-1,d)-tz*3600000;
 return PRAYER_NAMES.map(([key,name])=>{const minutes=Math.ceil(hours[key]*60+precaution[key]);return {key,name,time:clock(minutes),at:midnightUtc+minutes*60000}});
}

/**
 * A mosque's published times come from the server as Fajr, Sunrise, Dhuhr…, while the
 * app's own times use fajr, sunrise, dhuhr…. Both pass through here so that «نور الوقت»,
 * the prayer counter and the next-prayer strip read them the same way.
 */
export function fromSchedule(list:{key:unknown;name?:unknown;time:string;at:unknown}[],format:(time:string)=>string):CalcPrayer[]{
 return list.map(p=>({key:String(p.key).toLowerCase(),name:String(p.name??''),time:format(p.time),at:Number(p.at)}));
}
