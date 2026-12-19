/**
 * Which page on the public Masjidi directory (tv.masjidi.app/<number>) gives each
 * mosque its prayer times. Kept as one row per mosque in the existing `settings`
 * table (key masjidi-link:<mosque_id>, value = the page number). No new tables.
 *  - GET  any signed-in account: the list of linked mosques (names + numbers only)
 *  - POST platform owner / platform supervisor: set or clear one mosque's number
 */
type Row=Record<string,any>;

export const MASJIDI_KEY='masjidi-link:';

/** A Masjidi page number: a whole number from 1 to 999999, or null to clear. */
export function validMasjidiId(v:unknown):number|null|undefined{
 if(v===null||v===''||v===undefined)return null;
 const n=typeof v==='number'?v:typeof v==='string'&&/^\s*\d{1,6}\s*$/.test(v)?Number(v):NaN;
 return Number.isInteger(n)&&n>=1&&n<=999999?n:undefined;
}

export async function masjidiLinks(ctx:Row){
 const {user,body,method,fail,json,mosqueExists,rows,one,q,db,audit,text}=ctx;
 const isAdmin=['admin','platform_supervisor'].includes(user.role);
 if(method==='GET'){
  const list=await rows("SELECT m.id AS mosque_id,m.name,s.value FROM settings s JOIN mosques m ON s.key='"+MASJIDI_KEY+"'||m.id WHERE s.key LIKE '"+MASJIDI_KEY+"%' AND m.cancelled_at IS NULL");
  const links=list.map((r:Row)=>({mosque_id:r.mosque_id,name:r.name,source_id:validMasjidiId(r.value)})).filter((r:Row)=>typeof r.source_id==='number');
  return json({links});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 if(!isAdmin)fail(403,'ربط المساجد بمنصة مسجدي من صلاحيات مدير المنصّة');
 const mid=text(body.mosque_id,'المسجد',80);await mosqueExists(mid);
 const sourceId=validMasjidiId(body.source_id);
 if(sourceId===undefined)fail(400,'رقم مسجدي لازم يكون رقم صحيح، متل 67');
 const mosque=await one('SELECT name FROM mosques WHERE id=?',mid);
 const key=MASJIDI_KEY+mid;
 await db.batch([
  sourceId===null?q('DELETE FROM settings WHERE key=?',key):q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,String(sourceId)),
  audit(mid,sourceId===null?'أُزيل ربط '+mosque!.name+' بمنصة مسجدي':'رُبط '+mosque!.name+' بصفحة مسجدي رقم '+sourceId),
 ]);
 return json({ok:true,mosque_id:mid,source_id:sourceId});
}
