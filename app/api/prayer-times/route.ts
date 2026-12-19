import {dispatch} from '../../../lib/api-dispatch';
import {fetchPrayerSchedule,resolvePrayerSource} from '../../../lib/prayer-times';
import {validMasjidiId} from '../../../lib/masjidi-links';
export const dynamic='force-dynamic';
/**
 * Today's prayer times for the user's mosque, from its linked Masjidi page (the
 * built-in list or Zaytouna in Saida otherwise), for any signed-in account.
 * ?source=<number> lets the platform owner check a Masjidi page before linking it.
 * Read-only: nothing is stored here.
 */
export async function GET(req:Request){
 const status=await dispatch(new Request(new URL('/api/auth/status',req.url),{headers:req.headers}));
 if(!status.ok)return Response.json({error:'تعذّر التحقق من الحساب'},{status:503});
 const {user}=await status.json();
 if(!user)return Response.json({error:'سجّل الدخول'},{status:401});
 const params=new URL(req.url).searchParams;
 const raw=params.get('source');
 if(raw!==null){
  if(!['admin','platform_supervisor'].includes(user.role))return Response.json({error:'التحقق من رقم مسجدي لمدير المنصّة'},{status:403});
  const id=validMasjidiId(raw);
  if(typeof id!=='number')return Response.json({error:'رقم مسجدي لازم يكون رقم صحيح، متل 67'},{status:400});
  try{return Response.json({schedule:await fetchPrayerSchedule(Date.now(),fetch,null,{sourceId:id,name:'صفحة مسجدي '+id},true),server_time:Date.now()},{headers:{'Cache-Control':'private, no-store'}})}
  catch(e){return Response.json({schedule:null,error:'ما قدرنا نقرأ مواقيت هالصفحة: '+(e as Error).message},{status:422,headers:{'Cache-Control':'private, no-store'}})}
 }
 const mosque=params.get('mosque')?.slice(0,150)||null;
 let links:{mosque_id:string;name:string;source_id:number}[]=[];
 try{const r=await dispatch(new Request(new URL('/api/masjidi-links',req.url),{headers:req.headers}));if(r.ok){const d=await r.json();if(Array.isArray(d.links))links=d.links}}catch{}
 const source=resolvePrayerSource(mosque,user.mosque_id||null,links);
 try{return Response.json({schedule:await fetchPrayerSchedule(Date.now(),fetch,mosque,source),server_time:Date.now()},{headers:{'Cache-Control':'private, max-age=300'}})}
 catch(e){return Response.json({schedule:null,error:(e as Error).message,server_time:Date.now()},{headers:{'Cache-Control':'private, no-store'}})}
}
