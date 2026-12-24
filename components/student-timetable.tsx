'use client';
import {useEffect,useState} from 'react';
import DailyTimetable from './daily-timetable';
import PhaseTimetable from './phase-timetable';
import {fetchWithDeadline} from '../lib/client-request';
type Row=Record<string,any>;
/**
 * The student's own halaqat timetable, read-only. Only halaqat that have a timetable
 * are offered; with none, nothing shows (no "the supervisor hasn't filled it" line).
 */
export default function StudentTimetable({mosqueId}:{mosqueId:string}){
 const [circles,setCircles]=useState<Row[]>([]);
 useEffect(()=>{
  let live=true;
  (async()=>{
   try{
    const r=await fetchWithDeadline('/api/student-circle-appointments',{cache:'no-store',credentials:'same-origin'});
    if(!r.ok)return;
    const d:any=await r.json();
    const mine:Row[]=(d.appointments||[]).map((c:Row)=>({id:c.id,name:c.name}));
    const withTable=await Promise.all(mine.map(async c=>{
     try{const t=await fetchWithDeadline('/api/circle-timetable?mosque='+encodeURIComponent(mosqueId)+'&circle='+encodeURIComponent(c.id),{cache:'no-store',credentials:'same-origin'});if(!t.ok)return null;const v:any=await t.json();return (v.segments||[]).length?c:null}catch{return null}
    }));
    if(live)setCircles(withTable.filter(Boolean) as Row[]);
   }catch{}
  })();
  return()=>{live=false};
 },[mosqueId]);
 return <>{circles.length>0&&<DailyTimetable mosqueId={mosqueId} circles={circles} role="student" hideEmpty/>}<PhaseTimetable mosqueId={mosqueId} role="student"/></>;
}
