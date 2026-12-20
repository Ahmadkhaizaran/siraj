'use client';
import {useEffect,useState} from 'react';
import {Flower2,Save,Trash2,Plus,Palette} from 'lucide-react';
import {fetchWithDeadline} from '../lib/client-request';
import {THEMES,type UserProfile,type ProfileMessage} from '../lib/user-profile';
/** Owner-only: a private theme, a display name and private notes for one person. */
export default function SpecialAccountPanel({uid,name}:{uid:string;name:string}){
 const [profile,setProfile]=useState<UserProfile>({}),[draft,setDraft]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{let live=true;setLoading(true);setError('');setNotice('');setDirty(false);setDraft('');
  fetchWithDeadline('/api/user-profile?id='+encodeURIComponent(uid),{cache:'no-store'}).then(async r=>{const d:any=await r.json();if(!r.ok)throw Error(d.error);if(live)setProfile(d.profile||{})}).catch(e=>{if(live){setProfile({});setError((e as Error).message)}}).finally(()=>{if(live)setLoading(false)});
  return()=>{live=false}},[uid]);
 const change=(next:UserProfile)=>{setProfile(next);setDirty(true);setNotice('')};
 function addNote(){const text=draft.trim();if(!text)return;const note:ProfileMessage={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text,at:new Date().toISOString()};change({...profile,messages:[...(profile.messages||[]),note].slice(-20)});setDraft('')}
 async function save(){setBusy(true);setError('');setNotice('');const pending=draft.trim();const toSave=pending?{...profile,messages:[...(profile.messages||[]),{id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:pending,at:new Date().toISOString()}].slice(-20)}:profile;try{const r=await fetchWithDeadline('/api/user-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:uid,profile:toSave})}),d:any=await r.json();if(!r.ok)throw Error(d.error);setProfile(d.profile||{});setDraft('');setDirty(false);setNotice('انحفظ. بيبيّن عند '+name+' أول ما يفتح الصفحة أو يحدّثها.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <section className="special-account" aria-busy={loading||busy}>
  <h4><Flower2 size={17} aria-hidden="true"/> حساب مميّز</h4>
  <p className="muted">ثيم خاص، اسم بيبيّن بالترحيب، ورسائل خاصة إلو هو بس.</p>
  {loading?<p role="status">جارٍ التحميل…</p>:<>
   <div className="special-themes" role="radiogroup" aria-label="الثيم الخاص">
    <button type="button" role="radio" aria-checked={!profile.theme} className={'special-theme'+(!profile.theme?' is-on':'')} onClick={()=>change({...profile,theme:undefined})}><span className="special-swatch is-none"><Palette size={16} aria-hidden="true"/></span><strong>ألوان المسجد</strong><small>متل الكل</small></button>
    {THEMES.map(t=><button key={t.id} type="button" role="radio" aria-checked={profile.theme===t.id} className={'special-theme'+(profile.theme===t.id?' is-on':'')} onClick={()=>change({...profile,theme:t.id})}><span className="special-swatch">{t.swatch.map(c=><i key={c} style={{background:c}}/>)}</span><strong>{t.name}</strong><small>{t.note}</small></button>)}
   </div>
   <label className="field"><span>الاسم اللي بيبيّن بالترحيب (اختياري، بيطلع متل ما بتكتبه بالضبط)</span><input value={profile.display_name||''} maxLength={60} placeholder={name.split(' ')[0]} onChange={e=>change({...profile,display_name:e.target.value})}/></label>
   <label className="field"><span>الإيميل (اختياري، بيشوفه صاحب المنصّة والشخص نفسه بس)</span><input type="email" dir="ltr" value={profile.email||''} maxLength={120} onChange={e=>change({...profile,email:e.target.value})}/></label>
   <label className="special-toggle"><input type="checkbox" checked={!!profile.books} onChange={e=>change({...profile,books:e.target.checked||undefined})}/><span><strong>مكتبة الشيخ أحمد السيد</strong><small>٢٤ كتاب و١٣١ سلسلة مرئية مع بحث. كلّه روابط لموقع الشيخ واليوتيوب.</small></span></label>
   <div className="special-link"><span>زر رابط خاص (بيبيّن بصفحته الرئيسية)</span><div><label className="field"><span>اسم الزر</span><input value={profile.link?.label||''} maxLength={40} placeholder="افتح الرابط" onChange={e=>change({...profile,link:{label:e.target.value,url:profile.link?.url||''}})}/></label><label className="field"><span>الرابط (https)</span><input type="url" dir="ltr" value={profile.link?.url||''} maxLength={300} placeholder="https://" onChange={e=>change({...profile,link:{label:profile.link?.label||'',url:e.target.value}})}/></label></div></div>
   <div className="special-notes"><span>رسائل خاصة إلو</span>
    {(profile.messages||[]).map(m=><div key={m.id} className="special-note"><p>{m.text}</p><button type="button" className="icon-btn" aria-label="احذف الرسالة" onClick={()=>change({...profile,messages:(profile.messages||[]).filter(x=>x.id!==m.id)})}><Trash2 size={15} aria-hidden="true"/></button></div>)}
    <textarea value={draft} maxLength={600} rows={2} placeholder="اكتب رسالة بتبيّن عندو بالصفحة الرئيسية" onChange={e=>{setDraft(e.target.value);if(e.target.value.trim())setDirty(true)}}/>
    <button type="button" className="text-button" disabled={!draft.trim()} onClick={addNote}><Plus size={15} aria-hidden="true"/>زيد الرسالة</button>
   </div>
  </>}
  {error&&<p role="alert" className="danger-text">{error}</p>}{notice&&<p role="status" className="learning-notice">{notice}</p>}
  <div className="special-save"><span>{dirty?'في تعديلات مش محفوظة':'المحفوظ هو المعتمد'}</span><button type="button" className="btn primary" disabled={!dirty||busy||loading} onClick={save}><Save size={16} aria-hidden="true"/>{busy?'جارٍ الحفظ…':'احفظ الحساب المميّز'}</button></div>
 </section>;
}
