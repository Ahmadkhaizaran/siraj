import {dispatch} from '../../../lib/api-dispatch';
import {fetchPrayerSchedule} from '../../../lib/prayer-times';
export const dynamic='force-dynamic';
/** Today's prayer times (Saida, from Masjidi) for any signed-in account. Read-only: nothing is stored. */
export async function GET(req:Request){
 const status=await dispatch(new Request(new URL('/api/auth/status',req.url),{headers:req.headers}));
 if(!status.ok)return Response.json({error:'تعذّر التحقق من الحساب'},{status:503});
 const {user}=await status.json();
 if(!user)return Response.json({error:'سجّل الدخول'},{status:401});
 try{return Response.json({schedule:await fetchPrayerSchedule(),server_time:Date.now()},{headers:{'Cache-Control':'private, max-age=300'}})}
 catch(e){return Response.json({schedule:null,error:(e as Error).message,server_time:Date.now()},{headers:{'Cache-Control':'private, no-store'}})}
}
