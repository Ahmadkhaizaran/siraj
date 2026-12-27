'use client';
import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {SIRAJ_WHATSAPP} from './legal-page';
// In-app request to delete the account (Google Play requires one inside the app).
// Opens WhatsApp to Siraj's team with the account details filled in; nothing is deleted from here.
export default function AccountDeletionRequest({name,username,mosque}:{name?:string;username?:string;mosque?:string}){
 const [open,setOpen]=useState(false);
 const text=['بدي احذف حسابي في سِراج','الاسم: '+(name||''),'اسم المستخدم: '+(username||''),mosque?'المسجد أو المركز: '+mosque:''].filter(Boolean).join('\n');
 const href=SIRAJ_WHATSAPP+'?text='+encodeURIComponent(text);
 if(!open)return <button type="button" className="btn secondary full danger-text account-delete-btn" onClick={()=>setOpen(true)}><Trash2 size={16}/>طلب حذف حسابي</button>;
 return <div className="account-delete-confirm" role="group" aria-label="طلب حذف الحساب"><p>رح نبعت طلب حذف حسابك لإدارة سِراج على واتساب. بعد ما نتأكّد إنّك صاحب الحساب، بيتوقّف الحساب، وبعد 30 يوم بتنمحى بياناتك الشخصية. <a href="/delete-account">التفاصيل</a></p><div className="account-delete-actions"><a className="btn danger" href={href} target="_blank" rel="noreferrer" onClick={()=>setOpen(false)}>ابعت الطلب</a><button type="button" className="btn secondary" onClick={()=>setOpen(false)}>إلغاء</button></div></div>;
}
