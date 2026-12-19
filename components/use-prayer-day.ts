'use client';
import {useEffect,useState} from 'react';
import {fetchWithDeadline} from '../lib/client-request';
export type PrayerTime={key:string;name:string;date:string;time:string;at:number};
export type PrayerDay={date:string;prayers:PrayerTime[];next:PrayerTime;mosque?:string;city?:string;fallback?:boolean}|null;
const beirutDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut'}).format(new Date());
let shared:Promise<PrayerDay>|null=null,sharedDay='',mosqueName='';
/** Times follow the signed-in user's mosque. Call with its name before the hook runs. */
export function setPrayerMosque(name?:string|null){const n=(name||'').trim();if(n!==mosqueName){mosqueName=n;shared=null}}
/** Today's prayer times for the user's mosque. Null while loading or when the source is unavailable. */
export default function usePrayerDay(){
 const [day,setDay]=useState<PrayerDay>(null),[now,setNow]=useState(()=>Date.now()),[failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;const today=beirutDay();
  if(!shared||sharedDay!==today){sharedDay=today;shared=fetchWithDeadline('/api/prayer-times'+(mosqueName?'?mosque='+encodeURIComponent(mosqueName):''),{cache:'no-store'},15000).then(async r=>{const d:any=await r.json();return r.ok?d.schedule:null}).catch(()=>null)}
  shared.then(s=>{if(!live)return;setDay(s);setFailed(!s)});
  const timer=setInterval(()=>setNow(Date.now()),30000);return()=>{live=false;clearInterval(timer)}},[]);
 return {day,now,failed,today:day?.date||beirutDay()};
}
