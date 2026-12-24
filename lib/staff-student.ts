/**
 * A member of the teaching team (main supervisor, supervisor or teacher) can also be a student:
 * he recites to another teacher, who books his appointments and rates him, while he keeps his own role.
 * Kept in the existing settings table (no schema change):
 *  - staff-student:<user_id>      -> the student record id made for him in his mosque
 *  - student-of-staff:<student_id> -> the staff user id (to stop anyone rating himself)
 * The student record is an ordinary student of the mosque (no separate student login).
 */
type Row=Record<string,any>;
export const STAFF_ROLES=['primary','supervisor','teacher'];
export async function ownStudentId(one:(sql:string,...a:any[])=>Promise<Row|null>,uid:string){return (await one('SELECT value FROM settings WHERE key=?','staff-student:'+uid))?.value||null}
export async function staffStudent(ctx:Row){
 const {user,body,params,method,fail,json,scope,mosqueExists,rows,one,q,db,audit,id,now,beirutDay}=ctx;
 if(!STAFF_ROLES.includes(user.role))fail(403,'متاحة لفريق التعليم');
 const get=method==='GET';
 const mid=scope(get?params.get('mosque')||user.mosque_id:body.mosque_id);await mosqueExists(mid);
 if(get&&params.get('me')){
  const sid=await ownStudentId(one,user.id);
  if(!sid)return json({student:null});
  const student=await one("SELECT s.id,s.name,s.status,c.name AS circle_name FROM students s LEFT JOIN circles c ON c.id=s.circle_id WHERE s.id=? AND s.mosque_id=?",sid,mid);
  if(!student)return json({student:null});
  const stored=await one('SELECT value FROM settings WHERE key=?','beta:individual-recitation:'+mid);
  let state:Row={slots:[],responses:{},evaluations:{}};try{if(stored)state=JSON.parse(stored.value)}catch{}
  const teachers=await rows("SELECT id,name FROM users WHERE mosque_id=? AND cancelled_at IS NULL",mid);
  const slots=(state.slots||[]).filter((s:Row)=>s.student_id===sid).map((s:Row)=>({...s,teacher_name:teachers.find((t:Row)=>t.id===s.teacher_id)?.name||'المعلّم'}));
  const mine=(o:Row)=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>slots.some((s:Row)=>k.startsWith(s.id+':'))));
  const circles=await rows("SELECT cs.day,c.name AS circle_name,cr.status,cr.points,cr.score_max FROM circle_records cr JOIN circle_sessions cs ON cs.id=cr.session_id JOIN circles c ON c.id=cs.circle_id WHERE cr.student_id=? ORDER BY cs.day DESC LIMIT 10",sid);
  const open=await rows("SELECT c.id,c.name,u.name AS teacher_name,c.teacher_id,EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.circle_id=c.id AND ce.student_id=?) OR c.id=(SELECT circle_id FROM students WHERE id=?) AS joined FROM circles c LEFT JOIN users u ON u.id=c.teacher_id WHERE c.mosque_id=? AND c.status='active' ORDER BY c.name",sid,sid,mid);
  const staff=(await rows("SELECT id,name,phone FROM users WHERE mosque_id=? AND active=1 AND cancelled_at IS NULL AND role IN ('primary','supervisor','teacher') AND id!=? ORDER BY name",mid,user.id)).map((t:Row)=>({id:t.id,name:t.name,has_phone:!!t.phone}));
  return json({student,slots,evaluations:mine(state.evaluations),responses:mine(state.responses),circles,halaqat:open.map((c:Row)=>({id:c.id,name:c.name,teacher_name:c.teacher_name,mine:c.teacher_id===user.id,joined:!!Number(c.joined)||c.joined===true})),teachers:staff,today:beirutDay()});
 }
 if(method==='POST'&&['self_link','join_circle','leave_circle'].includes(body.action)){
  if(body.action==='self_link'){
   const own=await ownStudentId(one,user.id);
   if(own&&await one("SELECT id FROM students WHERE id=? AND mosque_id=? AND status!='deleted'",own,mid))return json({ok:true,student_id:own});
   const me=await one('SELECT id,name,english_name,phone FROM users WHERE id=?',user.id);
   const sid=id(),stamp=now();
   await db.batch([
    q("INSERT INTO students (id,mosque_id,circle_id,name,age,contact,notes,status,english_name,nationality,quran_level,joined_on,contact_mode,created_at) VALUES (?,?,NULL,?,NULL,?,?,'active',?,'','',?,'student',?)",sid,mid,me.name,me.phone||'','من فريق التعليم، ويسمّع كطالب',me.english_name||'',beirutDay(),stamp),
    q('INSERT INTO student_codes (student_id) VALUES (?)',sid),
    q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-student:'+user.id,sid),
    q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-of-staff:'+sid,user.id),
    audit(mid,'سجّل '+me.name+' حاله كطالب')
   ]);
   return json({ok:true,student_id:sid},201);
  }
  const sid=await ownStudentId(one,user.id);if(!sid)fail(400,'سجّل حالك كطالب أول');
  const cid=String(body.circle_id||'');
  const circle=await one("SELECT id,name,teacher_id FROM circles WHERE id=? AND mosque_id=? AND status='active'",cid,mid);if(!circle)fail(404,'الحلقة مش موجودة');
  if(body.action==='join_circle'){
   if(circle.teacher_id===user.id)fail(400,'هيدي حلقتك إنت. اختار حلقة عند أستاذ تاني.');
   await db.batch([q('INSERT OR IGNORE INTO circle_enrollments (circle_id,student_id,created_at) VALUES (?,?,?)',cid,sid,now()),q('UPDATE students SET circle_id=? WHERE id=? AND mosque_id=? AND circle_id IS NULL',cid,sid,mid),audit(mid,'انضمّ '+user.name+' كطالب لحلقة '+circle.name)]);
   return json({ok:true});
  }
  const fallback="(SELECT ce.circle_id FROM circle_enrollments ce WHERE ce.student_id=? AND ce.circle_id!=? LIMIT 1)";
  await db.batch([q('DELETE FROM circle_enrollments WHERE circle_id=? AND student_id=?',cid,sid),q('UPDATE students SET circle_id='+fallback+' WHERE id=? AND circle_id=?',sid,cid,sid,cid),audit(mid,'طلع '+user.name+' كطالب من حلقة '+circle.name)]);
  return json({ok:true});
 }
 if(user.role!=='primary')fail(403,'ربط فريق التعليم كطلاب من صلاحيات المشرف الأساسي');
 if(get){
  const links=await rows("SELECT key,value FROM settings WHERE key LIKE 'staff-student:%'");
  const staff=await rows("SELECT id FROM users WHERE mosque_id=? AND role IN ('primary','supervisor','teacher') AND cancelled_at IS NULL",mid);
  return json({links:Object.fromEntries(links.map((l:Row)=>[l.key.slice(14),l.value]).filter(([uid]:string[])=>staff.some((s:Row)=>s.id===uid)))});
 }
 if(method!=='POST')fail(405,'طريقة غير متاحة');
 const uid=String(body.user_id||'');
 const account=await one("SELECT id,name,english_name,phone,role FROM users WHERE id=? AND mosque_id=? AND cancelled_at IS NULL AND role IN ('primary','supervisor','teacher')",uid,mid);
 if(!account)fail(404,'الحساب مش من فريق تعليم هالمسجد');
 const existing=await ownStudentId(one,uid);
 if(body.action==='unlink'){
  if(!existing)return json({ok:true,student_id:null});
  await db.batch([q('DELETE FROM settings WHERE key=?','staff-student:'+uid),q('DELETE FROM settings WHERE key=?','student-of-staff:'+existing),audit(mid,'فُكّ ربط '+account.name+' كطالب (ملف الطالب باقي)')]);
  return json({ok:true,student_id:null});
 }
 if(body.action!=='link')fail(400,'عملية غير صالحة');
 if(existing&&await one("SELECT id FROM students WHERE id=? AND mosque_id=? AND status!='deleted'",existing,mid))return json({ok:true,student_id:existing});
 const sid=id(),stamp=now();
 await db.batch([
  q("INSERT INTO students (id,mosque_id,circle_id,name,age,contact,notes,status,english_name,nationality,quran_level,joined_on,contact_mode,created_at) VALUES (?,?,NULL,?,NULL,?,?,'active',?,'','',?,'student',?)",sid,mid,account.name,account.phone||'','من فريق التعليم، ويسمّع كطالب',account.english_name||'',beirutDay(),stamp),
  q('INSERT INTO student_codes (student_id) VALUES (?)',sid),
  q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','staff-student:'+uid,sid),
  q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','student-of-staff:'+sid,uid),
  audit(mid,'صار '+account.name+' طالب كمان بالمسجد')
 ]);
 return json({ok:true,student_id:sid},201);
}
