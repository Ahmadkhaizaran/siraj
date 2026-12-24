import {WEEKLY_SCORES} from './weekly-points';
import {parseMemoryUpdates,memoryStatement,checkedMemoryBatch,circleKind} from './memory-updates';
import {circleWindow,validateSchedule,WEEKDAYS,scheduledCircleDay,type CircleSchedule} from './circle-window';
import {beirutDay,addDays} from './islamic-calendar';
import {MARKS,earnedPoints,circleScoreMaximum} from './student-ranks';
type Row=Record<string,any>;

// A circle has one attendance/assessment encounter per Beirut calendar day.
// A session-wide compare-and-swap gates every write in the atomic batch.
export async function circleSession(ctx:Row){
 const {db,user,body,params,method,path,scope,circleAccess,mosqueExists,text,date,fail,json}=ctx;
 const q=(sql:string,...args:any[])=>db.prepare(sql).bind(...args);
 const rows=async(sql:string,...args:any[])=>((await q(sql,...args).all()).results||[]) as Row[];
 const one=async(sql:string,...args:any[])=>await q(sql,...args).first() as Row|null;
 if(!['primary','supervisor','teacher'].includes(user.role))fail(403,'لقاءات الحلقات متاحة لفريق الجهة فقط');
 const mid=scope(method==='GET'?params.get('mosque'):body.mosque_id);
 await mosqueExists(mid);
 const cid=text(method==='GET'?params.get('circle_id'):body.circle_id,'الحلقة',80);
 const circle=await circleAccess(cid,mid);
 circle.kind=(await one('SELECT value FROM settings WHERE key=?','circle-kind:'+cid))?.value||circleKind(circle);
 const weekOf=(day:string)=>addDays(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
 const reportKey=(day:string)=>'circle-weekly-report:'+cid+':'+weekOf(day);
 const pdfKey=(day:string)=>'circle-lesson-pdf:'+cid+':'+day;
 const canReport=['primary','supervisor'].includes(user.role);
 // A supervisor can stand in for an absent teacher and record the encounter on their behalf.
 const substitute=['primary','supervisor'].includes(user.role)&&circle.teacher_id!==user.id;
 if(path==='circle-weekly-report'){
  if(!canReport)fail(403,'التقارير متاحة للمشرفين فقط');
  const day=date(method==='GET'?params.get('date'):body.date),month=day.slice(0,7);
  const monthlyKey='circle-monthly-summary:'+cid+':'+month;
  if(method==='GET'){
   const prefix='circle-weekly-report:'+cid+':';
   const weeks=await rows('SELECT key,value FROM settings WHERE key>=? AND key<? ORDER BY key',prefix+weekOf(month+'-01'),prefix+addDays(month+'-01',32).slice(0,7)+'-01');
   const summary=await one('SELECT value FROM settings WHERE key=?',monthlyKey);
   return json({weeks:weeks.map(w=>({week:w.key.slice(-10),...JSON.parse(w.value)})),text:summary?JSON.parse(summary.value).report:'',version:summary?.value||''});
  }
  if(method!=='POST')fail(405,'طريقة غير متاحة');
  const report=text(body.report,'التقرير',5000);
  const key=body.monthly===true?monthlyKey:reportKey(day);
  const value=JSON.stringify({report,author:user.name,updated_at:new Date().toISOString()});
  const result=body.version
   ?await q('UPDATE settings SET value=? WHERE key=? AND value=?',value,key,body.version).run()
   :await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING',key,value).run();
  if(result.meta.changes!==1)fail(409,'تغيّر التقرير. أعد تحميل الصفحة قبل الحفظ.');
  return json({ok:true,version:value,author:user.name});
 }
 if(path==='circle-lesson-pdf'){
  if(circle.kind!=='religion')fail(400,'إرفاق PDF متاح في حلقات الدروس الدينية');
  const day=date(method==='GET'?params.get('date'):body.date),key=pdfKey(day);
  if(method==='GET'){
   const file=await one('SELECT value FROM settings WHERE key=?',key);
   if(!file)fail(404,'لم يُرفق ملف لهذا الدرس');
   return json(JSON.parse(file!.value));
  }
  if(method!=='POST')fail(405,'طريقة غير متاحة');
  if(user.role!=='primary'&&circle.teacher_id!==user.id)fail(403,'رفع الملف متاح للمدرّس المسؤول أو المشرف الأساسي');
  const name=text(body.name,'اسم الملف',180),base64=body.base64;
  if(typeof base64!=='string'||base64.length>4194304||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(base64)||base64.length%4!==0||!/\.pdf$/i.test(name))fail(400,'اختر ملف PDF صالحًا بحجم لا يتجاوز ٣ ميغابايت');
  const upsert='INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value';
  await db.batch([q(upsert,key,JSON.stringify({name,base64})),q(upsert,key+':name',name)]);
  return json({ok:true,name});
 }
 const policyKey='circle-schedule:'+cid;
 const policy=await one('SELECT value FROM settings WHERE key=?',policyKey);
 let schedule:CircleSchedule|null=null;try{if(policy)schedule=validateSchedule(JSON.parse(policy.value))}catch{}
 if(path==='circle-schedule'){
  if(method!=='POST')fail(405,'العملية غير متاحة');
  if(user.role!=='primary')fail(403,'موعد الحلقة من صلاحيات المشرف الأساسي');
  let next:CircleSchedule;try{next=validateSchedule(body.schedule)}catch(e){fail(400,(e as Error).message);return}
  const prayers:Row={Fajr:'الفجر',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
  const label=(next.weekdays??[next.weekday]).map(day=>WEEKDAYS[day]).join('، ')+(next.mode==='day'?' · طوال اليوم':next.mode==='clock'?' · '+next.time:next.mode==='text'?' · '+next.label:' · بعد أذان '+prayers[next.prayer!]+' بـ '+next.delay+' دقيقة');
  await db.batch([q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',policyKey,JSON.stringify(next)),q('UPDATE circles SET schedule=? WHERE id=?',label,cid),q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',crypto.randomUUID(),mid,user.id,'حُدّد موعد تقييم حلقة '+circle.name,new Date().toISOString())]);
  return json({ok:true});
 }
 if(path==='circle-lesson'){
  if(method!=='POST')fail(405,'العملية غير متاحة');
  if(circle.teacher_id!==user.id&&user.role!=='primary')fail(403,'تعديل محتوى الدرس متاح للمدرّس المسؤول أو المشرف الأساسي فقط');
  const lessonDay=date(body.date);
  const lessonTitle=text(body.title,'عنوان الدرس',180,false);
  const lessonContent=text(body.content,'محتوى الدرس',3000,false);
  if(!lessonTitle&&lessonContent)fail(400,'أدخل عنوان الدرس أولًا');
  const key='circle-lesson:'+cid+':'+lessonDay;
  await q('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify({title:lessonTitle,content:lessonContent,updated_by:user.id,updated_at:new Date().toISOString()})).run();
  return json({ok:true});
 }
 const member="(s.circle_id=? OR EXISTS (SELECT 1 FROM circle_enrollments ce WHERE ce.student_id=s.id AND ce.circle_id=?))";
 if(path==='circle-enrollments'){
  if(method!=='POST')fail(405,'العملية غير متاحة');
  if(user.role!=='primary')fail(403,'توزيع الطلاب على الحلقات من صلاحيات المشرف الأساسي');
  if(!Array.isArray(body.student_ids)||body.student_ids.length>500)fail(400,'اختر طلاب الحلقة');
  const ids:string[]=body.student_ids.map((v:unknown)=>text(v,'الطالب',80));
  if(new Set(ids).size!==ids.length)fail(400,'الطالب مكرر');
  for(const sid of ids)if(!await one("SELECT id FROM students WHERE id=? AND mosque_id=? AND status='active'",sid,mid))fail(400,'اختر طلابًا منتظمين من الجهة نفسها');
  const stamp=new Date().toISOString();
  const fallback="(SELECT ce.circle_id FROM circle_enrollments ce JOIN circles c ON c.id=ce.circle_id WHERE ce.student_id=students.id AND ce.circle_id!=? AND c.mosque_id=students.mosque_id AND c.status='active' ORDER BY ce.created_at,ce.circle_id LIMIT 1)";
  const clear=ids.length?q('UPDATE students SET circle_id='+fallback+' WHERE mosque_id=? AND circle_id=? AND id NOT IN ('+ids.map(()=>'?').join(',')+')',cid,mid,cid,...ids):q('UPDATE students SET circle_id='+fallback+' WHERE mosque_id=? AND circle_id=?',cid,mid,cid);
  await db.batch([...(body.append===true?[]:[clear,q('DELETE FROM circle_enrollments WHERE circle_id=?',cid)]),...ids.flatMap(sid=>[q('INSERT OR IGNORE INTO circle_enrollments (circle_id,student_id,created_at) VALUES (?,?,?)',cid,sid,stamp),q('UPDATE students SET circle_id=? WHERE id=? AND mosque_id=? AND circle_id IS NULL',cid,sid,mid)]),q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) VALUES (?,?,?,?,?)',crypto.randomUUID(),mid,user.id,'حُدّث طلاب حلقة '+circle.name,stamp)]);
  return json({ok:true});
 }
 const firstDay=circle.start_date&&circle.start_date>beirutDay()?circle.start_date:beirutDay();
 const day=date(method==='GET'?params.get('date')||(schedule?scheduledCircleDay(schedule.weekdays??schedule.weekday,firstDay):beirutDay()):body.date);
 const sessionId=cid+':'+day;
 const session=await one('SELECT id,day,revision,updated_at FROM circle_sessions WHERE circle_id=? AND day=?',cid,day);
 const weekStart=weekOf(day),weekEnd=addDays(weekStart,6);
 const multi=(schedule?.weekdays?.length??0)>1;
 const lockStart=multi?day:weekStart,lockEnd=multi?day:weekEnd;
 const weeklySession=await one('SELECT id FROM circle_sessions WHERE circle_id=? AND day>=? AND day<=? LIMIT 1',cid,lockStart,lockEnd);
 const lessonRow=await one('SELECT value FROM settings WHERE key=?','circle-lesson:'+cid+':'+day);
 const lesson=lessonRow?JSON.parse(lessonRow.value):{title:'',content:''};
 const individualMode=!!await one('SELECT value FROM settings WHERE key=?','circle-individual:'+sessionId);
 const individual=body.individual===true;
 const window=circle.start_date&&day<circle.start_date?{open:false,reason:'هذا التاريخ يسبق بدء الحلقة.'}:await circleWindow(schedule,day,!!weeklySession&&!individualMode);
 if(method==='GET'){
  const students=await rows("SELECT s.id,s.name,s.quran_level,(SELECT value FROM settings WHERE key='student-tajweed-level:'||s.id) AS tajweed_level,s.status AS student_status,'SRG-'||n.number AS student_code FROM students s LEFT JOIN student_codes n ON n.student_id=s.id WHERE s.mosque_id=? AND s.status!='deleted' AND ((s.status='active' AND "+member+") OR EXISTS (SELECT 1 FROM circle_records cr WHERE cr.student_id=s.id AND cr.session_id=?)) ORDER BY s.name,s.id",mid,cid,cid,sessionId);
  const memoryChanges=await rows('SELECT key,value FROM settings WHERE key LIKE ?','circle-memory:'+sessionId+':%');
  const performances=await rows('SELECT key,value FROM settings WHERE key LIKE ?','circle-performance:'+sessionId+':%');
  const records=(await rows('SELECT student_id,status,attendance,quran,religion,conduct,activity,tajweed,score_max,points,notes,updated_at FROM circle_records WHERE session_id=?',sessionId)).map((r:Row):Row=>{const v=performances.find(p=>p.key==='circle-performance:'+sessionId+':'+r.student_id)?.value;return {...r,performance:v==null?null:Number(v)}});
  const members=await rows("SELECT s.id FROM students s WHERE s.mosque_id=? AND s.status='active' AND "+member,mid,cid,cid);
  const encounters=await rows('SELECT cs.day,cs.revision,(SELECT COUNT(*) FROM circle_records cr WHERE cr.session_id=cs.id) AS students_count FROM circle_sessions cs WHERE cs.circle_id=? ORDER BY cs.day DESC LIMIT 90',cid);
  const memory=await rows('SELECT m.student_id,m.surah,m.ranges,m.revision FROM memorization m JOIN students s ON s.id=m.student_id WHERE s.mosque_id=?',mid);
  const upcoming=schedule?scheduledCircleDay(schedule.weekdays??schedule.weekday,firstDay):null;
  const report=canReport?await one('SELECT value FROM settings WHERE key=?',reportKey(day)):null;
  const pdf=circle.kind==='religion'?await one('SELECT value FROM settings WHERE key=?',pdfKey(day)+':name'):null;
  return json({individual_mode:individualMode,lesson,weekly_report:canReport?{week:weekStart,text:report?JSON.parse(report.value).report:'',version:report?.value||''}:null,lesson_pdf:pdf?.value||null,circle,date:day,next_date:upcoming===day&&upcoming===beirutDay()&&weeklySession&&!individualMode?scheduledCircleDay(schedule!.weekdays??schedule!.weekday,addDays(upcoming,1)):upcoming,revision:session?.revision||0,students:students.map(s=>({...s,student_code:user.role==='teacher'?undefined:s.student_code,memory:memory.filter(m=>m.student_id===s.id).map(m=>({...m,ranges:JSON.parse(m.ranges)})),record:records.find(r=>r.student_id===s.id)?{...records.find(r=>r.student_id===s.id),memory_updates:JSON.parse(memoryChanges.find(m=>m.key==='circle-memory:'+sessionId+':'+s.id)?.value||'[]')}:null})),member_ids:members.map(s=>s.id),encounters,schedule,window,can_record:(circle.teacher_id===user.id||substitute)&&window.open,substitute,can_enroll:user.role==='primary'});
 }
 if(method!=='POST')fail(405,'العملية غير متاحة');
 if(circle.teacher_id!==user.id&&!substitute)fail(403,'تسجيل حضور وتقييمات الحلقة خاص بالمدرّس أو المشرف المسندة إليه');
 if(!window.open)fail(403,window.reason);
 if(day>beirutDay())fail(400,'يمكن تجهيز اللقاء القادم، وتسجيل الحضور والعلامات في يومه');
 if(!Number.isSafeInteger(body.revision)||body.revision<0)fail(400,'نسخة اللقاء غير صالحة');
 if(individual&&session&&!individualMode)fail(409,'هذا اللقاء معتمد سابقًا بالنظام الجماعي');
 if(!individual&&individualMode)fail(409,'هذا اللقاء يُحفظ لكل طالب بشكل مستقل');
 if(individual&&(!Array.isArray(body.records)||body.records.length!==1))fail(400,'احفظ طالبًا واحدًا في كل طلب');
 if((session?.revision||0)!==body.revision)fail(409,'تغيّر اللقاء؛ حدّث سجله قبل الحفظ');
 if(!Array.isArray(body.records)||!body.records.length||body.records.length>500)fail(400,'سجّل حالة طالب واحد على الأقل');
 const ownStudent=(await one('SELECT value FROM settings WHERE key=?','staff-student:'+user.id))?.value||null;
 const seen=new Set<string>(),records:Row[]=[];
 for(const input of body.records){
  const sid=text(input.student_id,'الطالب',80);if(seen.has(sid))fail(400,'الطالب مكرر');seen.add(sid);
  if(ownStudent&&sid===ownStudent)fail(403,'ما فيك تقيّم حالك بالحلقة. أستاذ الحلقة أو المشرف بيقيّمك.');
  if(!await one("SELECT s.id FROM students s WHERE s.id=? AND s.mosque_id=? AND s.status!='deleted' AND ((s.status='active' AND "+member+") OR EXISTS (SELECT 1 FROM circle_records cr WHERE cr.student_id=s.id AND cr.session_id=?))",sid,mid,cid,cid,sessionId))fail(403,'الطالب غير مسجل في هذه الحلقة');
  // Same-day updates are allowed: the session revision check above stops two devices overwriting each other, and every write below is an upsert, so points are replaced, never added twice.
  if(individual&&!input.status)input.status='absent';
  if(!['present','late','absent','excused'].includes(input.status))fail(400,'حدّد حالة الحضور');
  if(input.status==='excused'&&!String(input.notes||'').trim())fail(400,'أضف سبب الاعتذار للطالب');
  const values:Record<string,number>={attendance:input.status==='present'?3:input.status==='late'?2:0};
  for(const [key,label,max] of MARKS){if(key==='attendance'||key==='tajweed'&&input[key]==null)continue;const value=input[key]??0;if(!Number.isInteger(value)||value<0||value>max)fail(400,'تحقّق من علامة '+label);values[key]=value;}
  if(individual&&circle.kind==='quran'){if(values.religion)fail(400,'درس الدين غير معتمد في حلقة القرآن');if(values.activity)fail(400,'النشاط غير معتمد في حلقة القرآن');values.religion=0;values.activity=0;}
  if(individual&&circle.kind==='religion'){if(values.quran||values.tajweed)fail(400,'القرآن والتجويد غير معتمدين في حلقة الدين');values.quran=0;values.tajweed=0;}
  if(['absent','excused'].includes(input.status)&&Object.values(values).some(v=>v!==0))fail(400,'الطالب الغائب أو المعذور لا يحصل على علامات لقاء لم يحضره');
  // Performance (الأداء) is kept beside the record, out of the points total, so ranks and old score scales stay as they are.
  let performance:number|null=null;if(input.performance!=null&&input.performance!==''){const n=Number(input.performance);if(!Number.isInteger(n)||n<0||n>5)fail(400,'علامة الأداء بين صفر وخمسة');if(!['present','late'].includes(input.status))fail(400,'الأداء يُقيَّم للحاضر فقط');performance=n}
  let memoryUpdates:ReturnType<typeof parseMemoryUpdates>=[];try{memoryUpdates=parseMemoryUpdates(input.memory_updates)}catch(e){fail(400,(e as Error).message)}
  if(memoryUpdates?.length&&(circle.kind!=='quran'||!['present','late'].includes(input.status)))fail(400,'تحديث الحفظ متاح للحاضر في حلقة قرآن فقط');
  const meeting='circle:'+cid,prior=await one('SELECT points FROM motivational_scores WHERE student_id=? AND day=? AND meeting=?',sid,day,meeting);
  records.push({sid,performance,memoryUpdates:memoryUpdates||[],status:input.status,values,points:earnedPoints(values),notes:text(input.notes,'الملاحظات',1000,false),prior:prior?.points||0,priorFair:Number((await one('SELECT COALESCE(SUM(points),0) AS points FROM '+WEEKLY_SCORES+' fair WHERE student_id=?',sid))?.points||0),meeting});
 }
 const roster=await rows("SELECT s.id FROM students s WHERE s.mosque_id=? AND s.status='active' AND "+member,mid,cid,cid);
 if(!individual&&roster.some(s=>!seen.has(s.id)))fail(400,'حدّد حالة جميع طلاب الحلقة قبل الاعتماد النهائي؛ اللقاء سيُقفل بعد الحفظ');
 const stamp=new Date().toISOString(),token=crypto.randomUUID();
 const authorized="EXISTS (SELECT 1 FROM circles c JOIN mosques m ON m.id=c.mosque_id WHERE c.id=? AND (c.teacher_id=? OR ?=1) AND c.status='active' AND m.cancelled_at IS NULL AND EXISTS (SELECT 1 FROM settings st WHERE st.key='circle-schedule:'||c.id AND st.value=?) AND NOT EXISTS (SELECT 1 FROM circle_sessions prior WHERE prior.circle_id=c.id AND prior.day>=? AND prior.day<=?"+(individual?" AND prior.id!='"+sessionId.replaceAll("'","''")+"'":'')+"))";
 const gate='EXISTS (SELECT 1 FROM circle_sessions cs WHERE cs.id=? AND cs.write_token=?)';
 const statements=[q('INSERT INTO circle_sessions (id,circle_id,day,revision,write_token,updated_by,updated_at) SELECT ?,?,?,1,?,?,? WHERE '+authorized+' ON CONFLICT(circle_id,day) DO UPDATE SET revision=circle_sessions.revision+1,write_token=excluded.write_token,updated_by=excluded.updated_by,updated_at=excluded.updated_at WHERE '+(individual?'':'circle_sessions.revision=0 AND ')+'circle_sessions.revision=? AND '+authorized,sessionId,cid,day,token,user.id,stamp,cid,user.id,substitute?1:0,policy!.value,lockStart,lockEnd,body.revision,cid,user.id,substitute?1:0,policy!.value,lockStart,lockEnd)];
 const required=[0];
 if(individual)statements.push(q('INSERT INTO settings (key,value) SELECT ?,? WHERE '+gate+' ON CONFLICT(key) DO NOTHING','circle-individual:'+sessionId,'1',sessionId,token));
 for(const r of records){
  for(const m of r.memoryUpdates){required.push(statements.length);statements.push(memoryStatement(q,r.sid,m,user.id,stamp,gate,[sessionId,token]))}
  if(r.memoryUpdates.length){const memoryKey='circle-memory:'+sessionId+':'+r.sid,earlier=await one('SELECT value FROM settings WHERE key=?',memoryKey);let kept:Row[]=[];try{kept=JSON.parse(earlier?.value||'[]').filter((m:Row)=>!r.memoryUpdates.some((u:Row)=>u.surah===m.surah))}catch{}statements.push(q('INSERT INTO settings (key,value) SELECT ?,? WHERE '+gate+' ON CONFLICT(key) DO UPDATE SET value=excluded.value',memoryKey,JSON.stringify([...kept,...r.memoryUpdates]),sessionId,token));}
  const performanceKey='circle-performance:'+sessionId+':'+r.sid;
  statements.push(r.performance==null?q('DELETE FROM settings WHERE key=? AND '+gate,performanceKey,sessionId,token):q('INSERT INTO settings (key,value) SELECT ?,? WHERE '+gate+' ON CONFLICT(key) DO UPDATE SET value=excluded.value',performanceKey,String(r.performance),sessionId,token));
  const marks=MARKS.map(([key])=>r.values[key]??null);
  statements.push(q('INSERT INTO circle_records (session_id,student_id,status,attendance,quran,religion,conduct,activity,tajweed,points,notes,updated_by,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE '+gate+' ON CONFLICT(session_id,student_id) DO UPDATE SET status=excluded.status,attendance=excluded.attendance,quran=excluded.quran,religion=excluded.religion,conduct=excluded.conduct,activity=excluded.activity,tajweed=excluded.tajweed,points=excluded.points,notes=excluded.notes,updated_by=excluded.updated_by,updated_at=excluded.updated_at',sessionId,r.sid,r.status,...marks,r.points,r.notes,user.id,stamp,sessionId,token));
  statements.push(q('INSERT INTO motivational_scores (student_id,day,meeting,attendance,quran,religion,conduct,activity,tajweed,points,notes,revision,updated_by,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,1,?,? WHERE '+gate+' ON CONFLICT(student_id,day,meeting) DO UPDATE SET attendance=excluded.attendance,quran=excluded.quran,religion=excluded.religion,conduct=excluded.conduct,activity=excluded.activity,tajweed=excluded.tajweed,points=excluded.points,notes=excluded.notes,revision=motivational_scores.revision+1,updated_by=excluded.updated_by,updated_at=excluded.updated_at',r.sid,day,r.meeting,...marks,r.points,r.notes,user.id,stamp,sessionId,token));
  if(individual){const maximum=circleScoreMaximum(circle.kind);statements.push(q('UPDATE circle_records SET score_max=? WHERE session_id=? AND student_id=? AND '+gate,maximum,sessionId,r.sid,sessionId,token));statements.push(q('UPDATE motivational_scores SET score_max=? WHERE student_id=? AND day=? AND meeting=? AND '+gate,maximum,r.sid,day,r.meeting,sessionId,token));}
  statements.push(q('INSERT OR IGNORE INTO platform_achievements (student_id,rank,points,marks,meeting,day,created_at) SELECT ?,MIN(6,CAST(SUM(points)/35 AS INTEGER)),SUM(points),?,?,?,? FROM '+WEEKLY_SCORES+' fair WHERE student_id=? HAVING MIN(6,CAST(SUM(points)/35 AS INTEGER))>MIN(6,CAST(?/35 AS INTEGER)) AND ?>=20 AND ?>=4 AND '+gate,r.sid,JSON.stringify(r.values),r.meeting,day,stamp,r.sid,r.priorFair,Object.values(r.values).reduce<number>((n,v)=>n+Number(v),0),r.values.conduct,sessionId,token));
 }
 statements.push(q('INSERT INTO activity (id,mosque_id,actor_id,message,created_at) SELECT ?,?,?,?,? WHERE '+gate,crypto.randomUUID(),mid,user.id,'حُفظ لقاء '+circle.name+' بتاريخ '+day+(substitute?' (بالنيابة عن المدرّس)':''),stamp,sessionId,token));
 const result=records.some(r=>r.memoryUpdates.length)?await checkedMemoryBatch(db,statements,required,fail):await db.batch(statements);
 if(!result[0].meta.changes)fail(409,'تغيّر اللقاء أو إسناد الحلقة؛ حدّث الصفحة قبل الحفظ');
 return json({ok:true,revision:body.revision+1,points:records.reduce((n,r)=>n+r.points,0)});
}
