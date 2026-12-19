import {dispatch} from '../../../lib/api-dispatch';
import {fetchPrayerSchedule} from '../../../lib/prayer-times';
export const dynamic='force-dynamic';
/** Today's prayer times for the user's mosque (from Masjidi, Zaytouna in Saida otherwise) for any signed-in account. Read-only: nothing is stored. */
export async function GET(req:Request){
 const status=await dispatch(new Request(new URL('/api/auth/status',req.url),{headers:req.headers}));
 if(!status.ok)return Response.json({error:'تعذّر التحقق من الحساب'},{status:503});
 const {user}=await status.json();
 if(!user)return Response.json({error:'سجّل الدخول'},{status:401});
 const mosque=new URL(req.url).searchParams.get('mosque')?.slice(0,150)||null;
 try{return Response.json({schedule:await fetchPrayerSchedule(Date.now(),fetch,mosque),server_time:Date.now()},{headers:{'Cache-Control':'private, max-age=300'}})}
 catch(e){return Response.json({schedule:null,error:(e as Error).message,server_time:Date.now()},{headers:{'Cache-Control':'private, no-store'}})}
}
