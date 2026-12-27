'use client';
// Throwaway visual check of the recitation session sheet with made-up data. Not for main.
import {useState} from 'react';
import {RecitationSession} from '../../../components/siraj-app/session';
const memory=[{surah:1,ranges:[[1,7]],revision:1},{surah:78,ranges:[[1,40]],revision:1}];
if(typeof window!=='undefined'&&!(window as any).__demoFetch){(window as any).__demoFetch=true;const real=window.fetch.bind(window);window.fetch=(async(input:any,init?:any)=>{const url=String(typeof input==='string'?input:input.url);if(url.includes('/api/individual-recitation')){if(init?.method==='POST')return new Response(JSON.stringify({ok:true}),{status:200});return new Response(JSON.stringify({student_id:'s1',memory}),{status:200})}return real(input,init)}) as any}
export default function Demo(){
 const today=new Date().toISOString().slice(0,10),wd=new Date(today+'T12:00:00Z').getUTCDay();
 const [open,setOpen]=useState(true),[msg,setMsg]=useState('');
 const slot={id:'x1',student_id:'s1',weekday:wd,minute:60,duration:30,can_evaluate:true};
 const data={evaluations:{},responses:{['x1:'+today]:{status:'confirmed'}}};
 return <div className="sj-app"><main style={{padding:20}}><button onClick={()=>setOpen(true)}>افتح</button><p>{msg}</p></main>{open&&<RecitationSession mosque="m1" role="teacher" slot={slot} day={today} student={{name:'يوسف حمّود',student_number:1042,status:'active'}} data={data} onClose={()=>setOpen(false)} onSaved={setMsg}/>}</div>;
}
