/**
 * Two small records kept as rows of the existing `settings` table (no new tables):
 *  - timetable:<circle_id>            the daily programme of one halaqa
 *  - registration:<mosque_id>:<id>   one filled registration form
 * Every write uses the row's previous value as its version, so two people
 * editing at once never overwrite each other silently.
 */
type Row=Record<string,any>;

export const TIMETABLE_TONES=['emerald','teal','amber','indigo','violet','rose','sky','gold'];
const HM=/^([01]\d|2[0-3]):[0-5]\d$/;
const toMin=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
export type TimetableSegment={id:string;label:string;start:string;end:string;tone:string;optional?:boolean};

export function validSegments(v:unknown):TimetableSegment[]|null{
 if(!Array.isArray(v)||v.length>24)return null;
 const out:TimetableSegment[]=[];
 for(const s of v){
  if(!s||typeof s!=='object')return null;
  const {id,label,start,end,tone,optional}=s as Row;
  if(typeof id!=='string'||!/^[A-Za-z0-9-]{1,40}$/.test(id))return null;
  if(typeof label!=='string'||!label.trim()||label.trim().length>30)return null;
  if(typeof start!=='string'||!HM.test(start)||typeof end!=='string'||!HM.test(end)||toMin(end)<=toMin(start))return null;
  if(!TIMETABLE_TONES.includes(tone))return null;
  out.push({id,label:label.trim(),start,end,tone,...(optional===true?{optional:true}:{})});
 }
 out.sort((a,b)=>toMin(a.start)-toMin(b.start));
 for(let i=1;i<out.length;i++)if(toMin(out[i].start)<toMin(out[i-1].end))return null;
 return out;
}

export async function circleTimetable(ctx:Row){
 const {user,body,params,method,fail,json,scope,mosqueExists,circleAccess,one,q,audit}=ctx;
 const get=method==='GET';
 const mid=scope(get?params.get('mosque'):body.mosque_id);await mosqueExists(mid);
 const cid=String((get?params.get('circle'):body.circle_id)||'');
 if(!cid||cid.length>80)fail(400,'اختر الحلقة');
 const circle=await circleAccess(cid,mid);
 const key='timetable:'+cid;
 const row=await one('SELECT value FROM settings WHERE key=?',key);
 if(get){
  let segments:TimetableSegment[]=[];
  try{segments=validSegments(JSON.parse(row?.value||'{}').segments)||[]}catch{}
  return json({segments,version:row?.value||''});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 if(user.role!=='primary')fail(403,'تعديل الجدول اليومي من صلاحيات المشرف الأساسي');
 const segments=validSegments(body.segments);
 if(!segments)fail(400,'تحقّق من حصص الجدول: لازم كل حصة يكون إلها اسم ووقت، وما يتداخلوا');
 if(typeof body.version!=='string')fail(400,'أعد تحميل الجدول');
 const value=JSON.stringify({segments,updated_at:new Date().toISOString(),updated_by:user.id});
 const result=body.version?await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,key,body.version).run():await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',key,value).run();
 if(result.meta.changes!==1)fail(409,'تغيّر الجدول من جهاز تاني. رجعنا حمّلناه، جرّب التعديل من جديد.');
 await audit(mid,'تحديث الجدول اليومي لحلقة '+String(circle.name||'')).run();
 return json({ok:true,segments,version:value});
}

export const FORM_KINDS=['student','teacher'] as const;
const FORM_LABEL:Record<string,string>={student:'تسجيل طالب',teacher:'توظيف معلّمة'};
const FORM_ID=/^[A-Za-z0-9-]{6,80}$/;

function cleanValues(v:unknown){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 const out:Record<string,string>={};let size=0;
 const entries=Object.entries(v as Row);
 if(entries.length>80)return null;
 for(const [k,val] of entries){
  if(!/^[a-z_]{1,30}$/.test(k)||typeof val!=='string'||val.length>1500)return null;
  const t=val.trim();if(!t)continue;
  out[k]=t;size+=t.length;
 }
 return size>20000?null:out;
}

export async function registrationForms(ctx:Row){
 const {user,body,params,method,fail,json,scope,mosqueExists,rows,q,audit,id}=ctx;
 if(user.role!=='primary')fail(403,'الاستمارات من صلاحيات المشرف الأساسي للمسجد أو المركز');
 const mid=scope(method==='GET'?params.get('mosque'):body.mosque_id);await mosqueExists(mid);
 const prefix='registration:'+mid+':';
 if(method==='GET'){
  const list=await rows('SELECT key,value FROM settings WHERE substr(key,1,?)=? LIMIT 500',prefix.length,prefix);
  const forms=list.map((r:Row)=>{try{const v=JSON.parse(r.value);return {id:String(r.key).slice(prefix.length),kind:v.kind,values:v.values||{},created_at:v.created_at,updated_at:v.updated_at,version:r.value}}catch{return null}}).filter(Boolean).sort((a:Row,b:Row)=>String(b.updated_at).localeCompare(String(a.updated_at)));
  return json({forms});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 if(body.action==='delete'){
  if(typeof body.id!=='string'||!FORM_ID.test(body.id)||typeof body.version!=='string')fail(400,'الاستمارة غير معروفة');
  const result=await q('DELETE FROM settings WHERE key=? AND value=?',prefix+body.id,body.version).run();
  if(result.meta.changes!==1)fail(409,'الاستمارة تغيّرت أو انحذفت من جهاز تاني. حدّث القائمة.');
  await audit(mid,'حذف استمارة محفوظة').run();
  return json({ok:true});
 }
 if(!FORM_KINDS.includes(body.kind))fail(400,'نوع الاستمارة غير معروف');
 const values=cleanValues(body.values);
 if(!values)fail(400,'تحقّق من خانات الاستمارة');
 if(!values!.name)fail(400,'اكتب الاسم الثلاثي قبل الحفظ');
 const stamp=new Date().toISOString();
 if(body.id){
  if(typeof body.id!=='string'||!FORM_ID.test(body.id)||typeof body.version!=='string')fail(400,'الاستمارة غير معروفة');
  let created=stamp,kind=body.kind;try{const old=JSON.parse(body.version);created=old.created_at||stamp;kind=old.kind||kind}catch{}
  const value=JSON.stringify({kind,values,created_at:created,updated_at:stamp,updated_by:user.id});
  const result=await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,prefix+body.id,body.version).run();
  if(result.meta.changes!==1)fail(409,'الاستمارة تغيّرت من جهاز تاني. حدّث القائمة وجرّب من جديد.');
  await audit(mid,'تعديل استمارة '+FORM_LABEL[kind]).run();
  return json({ok:true,id:body.id,version:value});
 }
 const fid=id();
 const value=JSON.stringify({kind:body.kind,values,created_at:stamp,updated_at:stamp,created_by:user.id});
 const result=await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',prefix+fid,value).run();
 if(result.meta.changes!==1)fail(409,'ما قدرنا نحفظ الاستمارة. جرّب مرّة تانية.');
 await audit(mid,'حفظ استمارة '+FORM_LABEL[body.kind]).run();
 return json({ok:true,id:fid,version:value});
}

/**
 * A general timetable for the whole mosque in phases (first phase, second phase), next to the
 * per-halaqa timetables, for students shared between halaqat. One settings row per mosque:
 *  - timetable-phases:<mosque_id>  {phases:[{id,name,student_ids,segments}]}
 * The main supervisor edits it; staff read it all; a student reads only the phase they are in.
 */
export async function phaseTimetable(ctx:Row){
 const {user,body,params,method,fail,json,scope,mosqueExists,one,q,audit}=ctx;
 const get=method==='GET';
 const mid=scope(get?params.get('mosque'):body.mosque_id);await mosqueExists(mid);
 const key='timetable-phases:'+mid;
 const row=await one('SELECT value FROM settings WHERE key=?',key);
 let phases:Row[]=[];try{phases=JSON.parse(row?.value||'{}').phases||[]}catch{}
 if(get){
  if(user.role==='student')return json({phases:phases.filter(p=>Array.isArray(p.student_ids)&&p.student_ids.includes(user.student_id)).map(p=>({id:p.id,name:p.name,segments:p.segments})),version:''});
  return json({phases,version:row?.value||''});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 if(user.role!=='primary')fail(403,'تعديل البرنامج العام من صلاحيات المشرف الأساسي');
 if(!Array.isArray(body.phases)||body.phases.length>4)fail(400,'البرنامج العام بين مرحلة وأربع مراحل');
 const clean:Row[]=[];
 for(const p of body.phases){
  const id=String(p?.id||'');if(!/^[A-Za-z0-9-]{1,40}$/.test(id))fail(400,'مرحلة غير صالحة');
  const name=String(p?.name||'').trim();if(!name||name.length>40)fail(400,'اكتب اسم المرحلة');
  const segments=validSegments(p?.segments);if(!segments)fail(400,'تحقّق من حصص المرحلة: لكل حصة اسم ووقت، ومن دون تداخل');
  if(!Array.isArray(p?.student_ids)||p.student_ids.length>500)fail(400,'قائمة طلاب المرحلة غير صالحة');
  const ids=[...new Set(p.student_ids.map((x:unknown)=>String(x)))] as string[];
  for(const sid of ids)if(!await one("SELECT id FROM students WHERE id=? AND mosque_id=? AND status!='deleted'",sid,mid))fail(400,'في طالب مش من هالمسجد');
  clean.push({id,name,student_ids:ids,segments});
 }
 if(typeof body.version!=='string')fail(400,'أعد تحميل البرنامج');
 const value=JSON.stringify({phases:clean,updated_at:new Date().toISOString(),updated_by:user.id});
 const result=body.version?await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,key,body.version).run():await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',key,value).run();
 if(result.meta.changes!==1)fail(409,'تغيّر البرنامج العام من جهاز تاني. رجعنا حمّلناه، جرّب من جديد.');
 await audit(mid,'تحديث البرنامج العام بالمراحل').run();
 return json({ok:true,phases:clean,version:value});
}
