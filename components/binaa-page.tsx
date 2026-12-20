'use client';
import {useState} from 'react';
import {BookOpen,PlayCircle,Globe,ExternalLink} from 'lucide-react';
import SayedBooksShelf from './sayed-books-shelf';
import SayedVideos from './sayed-videos';
import {SAYED_BOOKS} from '../lib/sayed-books';
import {SAYED_SERIES} from '../lib/sayed-videos';
import {safeLink,type UserProfile} from '../lib/user-profile';
const ar=(n:number)=>n.toLocaleString('ar-LB');
/** «البناء المنهجي»: one page of boxes for the Sheikh Ahmad Al-Sayed library, only for accounts the owner opened it for. */
export default function BinaaPage({profile}:{profile?:UserProfile}){
 const [open,setOpen]=useState<'books'|'videos'>('books');
 const href=safeLink(profile?.link?.url);
 return <section className="binaa-page" aria-labelledby="binaa-title">
  <div className="page-heading"><div><h1 id="binaa-title">البناء المنهجي</h1><p>كتب الشيخ أحمد السيد ومرئياته، من موقعه ومن اليوتيوب.</p></div></div>
  <div className="binaa-boxes">
   <button type="button" className={'panel binaa-box'+(open==='books'?' is-open':'')} aria-pressed={open==='books'} onClick={()=>setOpen('books')}><BookOpen size={28} aria-hidden="true"/><strong>كتب الشيخ أحمد السيد</strong><small>{ar(SAYED_BOOKS.length)} كتاب</small></button>
   <button type="button" className={'panel binaa-box'+(open==='videos'?' is-open':'')} aria-pressed={open==='videos'} onClick={()=>setOpen('videos')}><PlayCircle size={28} aria-hidden="true"/><strong>مرئيات الشيخ أحمد السيد</strong><small>{ar(SAYED_SERIES.length)} سلسلة</small></button>
  </div>
  <a className="binaa-site" href={href||'https://ahmadalsayed.net/'} target="_blank" rel="noopener noreferrer"><Globe size={24} aria-hidden="true"/><strong>{href&&profile?.link?.label||'موقع الشيخ أحمد السيد'}</strong><ExternalLink size={18} aria-hidden="true"/></a>
  {open==='books'?<SayedBooksShelf all/>:<SayedVideos/>}
 </section>;
}
