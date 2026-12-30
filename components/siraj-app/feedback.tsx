'use client';
import {useEffect,useState} from 'react';
import {Layer} from './shared';

/** Sounds are made in the browser (Web Audio), soft bells and clicks only, no recorded voices. */
const KEY='siraj:sound';
let ctx:AudioContext|null=null;
export const soundOn=()=>{try{return localStorage.getItem(KEY)!=='off'}catch{return true}};
export function setSoundOn(on:boolean){try{localStorage.setItem(KEY,on?'on':'off')}catch{}}
function ac(){if(typeof window==='undefined')return null;const A=(window as any).AudioContext||(window as any).webkitAudioContext;if(!A)return null;if(!ctx)ctx=new A();if(ctx!.state==='suspended')void ctx!.resume();return ctx}

/** One bell strike: a few partials that fade out like a small metal bell. */
function bell(c:AudioContext,freq:number,at:number,gain=.22,len=1.4){
 const out=c.createGain();out.gain.setValueAtTime(0,at);out.gain.linearRampToValueAtTime(gain,at+.006);out.gain.exponentialRampToValueAtTime(.0001,at+len);out.connect(c.destination);
 for(const [m,g] of [[1,1],[2.01,.42],[3.02,.18],[4.17,.08]] as [number,number][]){const o=c.createOscillator(),v=c.createGain();o.type='sine';o.frequency.setValueAtTime(freq*m,at);v.gain.value=g;o.connect(v).connect(out);o.start(at);o.stop(at+len)}
}
function click(c:AudioContext,at:number){
 const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(1800,at);o.frequency.exponentialRampToValueAtTime(600,at+.035);
 g.gain.setValueAtTime(.07,at);g.gain.exponentialRampToValueAtTime(.0001,at+.05);o.connect(g).connect(c.destination);o.start(at);o.stop(at+.06);
}
export type Fx='tap'|'done'|'complete'|'qibla'|'mark';
export function fx(kind:Fx){
 const buzz=({tap:6,done:[20,30,20],complete:[30,50,30,50,60],qibla:[40,60,40],mark:12} as Record<Fx,number|number[]>)[kind];
 try{if(navigator.vibrate)navigator.vibrate(buzz)}catch{}
 if(!soundOn())return;
 const c=ac();if(!c)return;const t=c.currentTime+.01;
 if(kind==='tap')click(c,t);
 else if(kind==='mark')bell(c,1046.5,t,.14,.8);
 else if(kind==='done')bell(c,1318.5,t,.2,1.5);
 else if(kind==='qibla'){bell(c,659.25,t,.24,2.2);bell(c,987.77,t+.18,.18,2)}
 else{[783.99,987.77,1174.66,1567.98].forEach((f,i)=>bell(c,f,t+i*.11,.17,1.8))}
}

/** A burst of eight-point gold stars from the middle of the screen, for a finished set. */
export function StarBurst({show,onDone}:{show:number;onDone?:()=>void}){
 const [live,setLive]=useState(0);
 useEffect(()=>{if(!show)return;setLive(show);const t=window.setTimeout(()=>{setLive(0);onDone?.()},1900);return()=>clearTimeout(t)},[show]);
 if(!live)return null;
 return <Layer><div className="sj-burst" aria-hidden="true" key={live}>
  <span className="sj-burst-glow"/>
  {Array.from({length:18},(_,i)=>{const a=i*20+(i%2?8:0),d=110+(i%3)*55,s=10+(i%4)*5;return <i key={i} style={{'--a':a+'deg','--d':d+'px','--s':s+'px','--t':(i%5)*.04+'s'} as any}><svg viewBox="0 0 20 20"><path d="M10 0l2.6 4.2L17 3l-1.2 4.4L20 10l-4.2 2.6L17 17l-4.4-1.2L10 20l-2.6-4.2L3 17l1.2-4.4L0 10l4.2-2.6L3 3l4.4 1.2z"/></svg></i>})}
 </div></Layer>;
}
