'use client';
import {useMemo,useState} from 'react';
import {PlayCircle,Search,Play,FileSearch} from 'lucide-react';
import {SAYED_SERIES,seriesWatch,youtubeSearch,siteSearch} from '../lib/sayed-videos';
const ar=(n:number)=>n.toLocaleString('ar-LB');
const norm=(v:string)=>v.normalize('NFKC').replace(/[ً-ٰٟـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[|:().…-]/g,' ').replace(/\s+/g,' ').toLowerCase().trim();
/** Search the sheikh's video series by topic or name; every result opens on YouTube or his site. */
export default function SayedVideos(){
 const [q,setQ]=useState('');
 const query=q.trim();
 const results=useMemo(()=>{const words=norm(query).split(' ').filter(Boolean);if(!words.length)return SAYED_SERIES.filter(s=>s.episodes>0).slice(1,7);return SAYED_SERIES.filter(s=>{const t=norm(s.title);return words.every(w=>t.includes(w))}).slice(0,20)},[query]);
 return <section className="sayed-books sayed-videos" aria-labelledby="sayed-videos-title">
  <header><PlayCircle size={20} aria-hidden="true"/><div><h2 id="sayed-videos-title">مرئيات الشيخ أحمد السيد</h2><p>{ar(SAYED_SERIES.length)} سلسلة، وكل شي بيفتح عاليوتيوب</p></div></header>
  <label className="sayed-search"><Search size={16} aria-hidden="true"/><input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="دوّر على موضوع، اسم أو قصة" aria-label="دوّر بمرئيات الشيخ"/></label>
  {query&&<div className="sayed-search-actions"><a className="btn primary" href={youtubeSearch(query)} target="_blank" rel="noopener noreferrer"><Play size={16} aria-hidden="true"/>دوّر بكل المقاطع عاليوتيوب</a><a className="btn secondary" href={siteSearch(query)} target="_blank" rel="noopener noreferrer"><FileSearch size={16} aria-hidden="true"/>دوّر جوّا كلام الشيخ</a></div>}
  {query&&<small className="muted">«جوّا كلام الشيخ» بيدوّر بنص الدروس على موقعه، وبيوصلك عالدقيقة اللي حكى فيها.</small>}
  <ul>{results.map(s=><li key={s.title}><div><strong>{s.title}</strong>{s.episodes>0&&<small>{ar(s.episodes)} حلقة</small>}</div><span><a className="icon-btn" href={seriesWatch(s)} target="_blank" rel="noopener noreferrer" aria-label={'شاهد '+s.title+' عاليوتيوب'}><Play size={17} aria-hidden="true"/></a></span></li>)}</ul>
  {query&&!results.length&&<p className="muted">ما في سلسلة بهالاسم. جرّب «دوّر بكل المقاطع عاليوتيوب».</p>}
 </section>;
}
