'use client';
import type {CSSProperties} from 'react';
/** Small lantern used for pulse rows. `light` is 0..1. */
export default function SirajLantern({light,size=34}:{light:number;size?:number}){
 const glow=Math.max(0,Math.min(1,light));
 return <svg className="siraj-lantern" viewBox="0 0 40 56" width={size} height={size*1.4} aria-hidden="true" style={{'--glow':glow} as CSSProperties}>
  <path d="M20 2v6" className="siraj-lantern-chain"/>
  <path d="M13 9h14l-2 5H15z" className="siraj-lantern-cap"/>
  <path d="M12 14h16c3 6 4 13 4 20s-3 13-6 16H14c-3-3-6-9-6-16s1-14 4-20z" className="siraj-lantern-body"/>
  <ellipse cx="20" cy="33" rx="7.5" ry="11" className="siraj-lantern-flame"/>
  <path d="M15 50h10l-1 4h-8z" className="siraj-lantern-cap"/>
 </svg>;
}
