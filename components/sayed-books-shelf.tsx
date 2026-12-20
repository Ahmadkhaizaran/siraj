'use client';
import {useState} from 'react';
import {BookOpen,Download,ExternalLink,ChevronDown} from 'lucide-react';
import {SAYED_BOOKS,SAYED_SITE} from '../lib/sayed-books';
const ar=(n:number)=>n.toLocaleString('ar-LB');
/** Links to Sheikh Ahmad Al-Sayed's books on his own site; nothing is copied into Siraj. */
export default function SayedBooksShelf({all=false}:{all?:boolean}={}){
 const [open,setOpen]=useState(all);
 const list=open?SAYED_BOOKS:SAYED_BOOKS.slice(0,4);
 return <section className="sayed-books" aria-labelledby="sayed-books-title">
  <header><BookOpen size={20} aria-hidden="true"/><div><h2 id="sayed-books-title">كتب الشيخ أحمد السيد</h2><p>{ar(SAYED_BOOKS.length)} كتاب من موقع الشيخ</p></div><a className="text-button" href={SAYED_SITE+'/books'} target="_blank" rel="noopener noreferrer">الموقع<ExternalLink size={14} aria-hidden="true"/></a></header>
  <ul>{list.map(b=><li key={b.page}><div><strong>{b.title}</strong><small>{ar(b.pages)} صفحة{b.year?' · '+b.year:''}</small></div><span><a className="icon-btn" href={b.page} target="_blank" rel="noopener noreferrer" aria-label={'صفحة كتاب '+b.title}><ExternalLink size={16} aria-hidden="true"/></a>{b.pdf&&<a className="icon-btn" href={b.pdf} target="_blank" rel="noopener noreferrer" aria-label={'تحميل كتاب '+b.title}><Download size={16} aria-hidden="true"/></a>}</span></li>)}</ul>
  {!all&&SAYED_BOOKS.length>4&&<button type="button" className="text-button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'خفّف القائمة':'كل الكتب ('+ar(SAYED_BOOKS.length)+')'}<ChevronDown size={15} aria-hidden="true" style={{transform:open?'rotate(180deg)':undefined}}/></button>}
 </section>;
}
