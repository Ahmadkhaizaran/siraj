import {checkedMemoryBatch,memoryStatement,parseMemoryUpdates,type MemoryUpdate} from './memory-updates';
import {SURAHS} from './quran';
import {addDays,beirutDay} from './islamic-calendar';
export type Slot={id:string;student_id:string;teacher_id:string;weekday:number;minute:number;duration?:number;notes?:string;starts_on?:string};
// Next free start for a teacher on a weekday: right after the teacher's last appointment, keeping that appointment's duration.
export function suggestNext(slots:Slot[],teacher_id:string,weekday:number){
 const mine=slots.filter(s=>s.teacher_id===teacher_id&&s.weekday===weekday);if(!mine.length)return null;
 const last=mine.reduce((a,b)=>a.minute+(a.duration??30)>=b.minute+(b.duration??30)?a:b),minute=last.minute+(last.duration??30),duration=last.duration??30;
 return minute+duration<=1440?{minute,duration}:null;
}
export function validateSlot(slot:Slot,slots:Slot[]){
 const duration=slot.duration??30;
 if(!Number.isInteger(duration)||duration<1||duration>1440)throw Error('مدة التسميع يجب أن تكون عددًا صحيحًا من الدقائق بين 1 و1440');
 if(!Number.isInteger(slot.weekday)||slot.weekday<0||slot.weekday>6||!Number.isInteger(slot.minute)||slot.minute<0||slot.minute+duration>1440)throw Error('اختر وقتًا صالحًا؛ يجب أن ينتهي اللقاء ضمن اليوم نفسه');
 if(slots.some(s=>s.id!==slot.id&&s.weekday===slot.weekday&&(s.teacher_id===slot.teacher_id||s.student_id===slot.student_id)&&slot.minute<s.minute+(s.duration??30)&&s.minute<slot.minute+duration))throw Error('الموعد متداخل مع لقاء آخر للمعلّم أو الطالب. اختر وقتًا بعد انتهاء اللقاء السابق.');
}
export function beirutStart(day:string,minute:number){
 const target=Date.parse(day+'T00:00:00Z')+minute*60000;let result=target;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(let i=0;i<3;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(result)).map(p=>[p.type,p.value]));const rendered=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);result+=target-rendered;}
 return result;
}
export function nextRecitationDay(slot:Slot,now=Date.now()){
 const today=beirutDay(new Date(now));
 const from=slot.starts_on&&slot.starts_on>today?slot.starts_on:today;
 const weekday=new Date(from+'T12:00:00Z').getUTCDay();
 const day=addDays(from,(slot.weekday-weekday+7)%7);
 return beirutStart(day,slot.minute)<=now?addDays(day,7):day;
}
function matchesRecitationDay(day:string,slot:Pick<Slot,'weekday'>){
 return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T12:00:00Z'))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day&&new Date(day+'T12:00:00Z').getUTCDay()===slot.weekday;
}
export function withinRecitationWindow(day:string,now=Date.now()){
 const today=beirutDay(new Date(now));
 return day>=today&&day<=addDays(today,3);
}
export function canEvaluateRecitation(day:string,slot:Pick<Slot,'weekday'|'minute'>,role:string,now=Date.now()){
 return matchesRecitationDay(day,slot)&&day<=beirutDay(new Date(now))
  && (role==='primary'||now>=beirutStart(day,slot.minute));
}
export const RECITATION_REPLY_CHANGES=3;
export function canExcuse(day:string,minute:number,now=Date.now()){return now<beirutStart(day,minute)-30*60000}
export async function individualRecitation(ctx:any){
 const {db,user,body,params,method,fail,json,mosqueExists,text}=ctx;
 const mid=text(method==='GET'?params.get('mosque'):body.mosque_id,'الجهة',80);await mosqueExists(mid);
 const q=(sql:string,...args:any[])=>db.prepare(sql).bind(...args);
 const rows=async(sql:string,...args:any[])=>(await q(sql,...args).all()).results||[];
 const studentAccess=user.role==='student'&&user.mosque_id===mid;
 if(user.role!=='admin'&&!studentAccess){
  if(!['primary','supervisor','teacher'].includes(user.role)||user.mosque_id!==mid)fail(403,'ليس لديك صلاحية استخدام التسميع الفردي لهذه الجهة');
 }
 // Storage key kept from the beta so existing schedules survive the launch.
 const key='beta:individual-recitation:'+mid;
 const stored=await q('SELECT value FROM settings WHERE key=?',key).first();
 const state:any=stored?JSON.parse(stored.value):{slots:[],responses:{},evaluations:{},reminders:{}};state.reminders=state.reminders||{};
 const canEvaluate=(slot:Slot)=>!studentAccess&&(user.role==='admin'||user.role==='primary'||slot.teacher_id===user.id);
 // A staff member can also be a student; nobody rates or teaches himself.
 const ownStudent=studentAccess?null:(await q('SELECT value FROM settings WHERE key=?','staff-student:'+user.id).first())?.value||null;
 const notSelf=(slot:Slot)=>{if(ownStudent&&slot.student_id===ownStudent)fail(403,'ما فيك تقيّم حالك. أستاذك هو اللي بيقيّمك.')};
 if(method==='GET'&&params.has('slot')){
  const slot=state.slots.find((item:Slot)=>item.id===params.get('slot')) as Slot|undefined;
  if(!slot||!canEvaluate(slot))return fail(404,'موعد التقييم غير متاح');
  const student=await q("SELECT id FROM students WHERE id=? AND mosque_id=? AND status='active'",slot.student_id,mid).first();
  if(!student)return fail(404,'ملف الطالب غير متاح');
  const memory=await rows('SELECT surah,ranges,revision FROM memorization WHERE student_id=? ORDER BY surah',student.id);
  return json({student_id:student.id,memory:memory.map((m:any)=>({...m,ranges:JSON.parse(m.ranges)}))});
 }
 const students=await rows("SELECT s.id,s.name,s.status,s.contact,s.contact_mode,n.number AS student_number FROM students s LEFT JOIN student_codes n ON n.student_id=s.id WHERE s.mosque_id=? AND (s.status='active' OR (?='GET' AND s.status='inactive'))",mid,method);
 const teachers=await rows("SELECT id,name,phone FROM users WHERE mosque_id=? AND active=1 AND cancelled_at IS NULL AND role IN ('primary','supervisor','teacher')",mid);
 if(studentAccess){
  const student=await q('SELECT id FROM students WHERE id=? AND mosque_id=? AND status=?',user.student_id,mid,'active').first();
  if(!student)fail(403,'حساب الطالب غير مفعّل');
  const own=(o:Record<string,any>)=>Object.fromEntries(Object.entries(o||{}).filter(([key])=>state.slots.some((s:Slot)=>s.student_id===student.id&&key.startsWith(s.id+':'))));
  if(method==='GET')return json({reminders:own(state.reminders),slots:state.slots.filter((s:Slot)=>s.student_id===student.id).map((s:Slot)=>({...s,teacher_name:teachers.find((t:any)=>t.id===s.teacher_id)?.name||'المعلم'})),responses:Object.fromEntries(Object.entries(state.responses).filter(([key])=>state.slots.some((s:Slot)=>s.student_id===student.id&&key.startsWith(s.id+':')))),evaluations:Object.fromEntries(Object.entries(state.evaluations||{}).filter(([key])=>state.slots.some((s:Slot)=>s.student_id===student.id&&key.startsWith(s.id+':')))),today:beirutDay()});
  if(method!=='POST'||body.action!=='respond')fail(403,'يمكن للطالب تأكيد حضوره أو الاعتذار فقط');
  if(!state.slots.some((s:Slot)=>s.id===body.id&&s.student_id===student.id))fail(403,'هذا الموعد ليس ضمن حسابك');
 }
 if(method==='GET'){
  if(user.role!=='teacher')return json({...state,slots:state.slots.map((slot:Slot)=>({...slot,can_evaluate:canEvaluate(slot)})),students,teachers,today:beirutDay()});
  const slots=state.slots.filter((s:Slot)=>s.teacher_id===user.id),pick=(o:Record<string,any>)=>Object.fromEntries(Object.entries(o||{}).filter(([key])=>slots.some((s:Slot)=>key.startsWith(s.id+':'))));
  return json({slots:slots.map((slot:Slot)=>({...slot,can_evaluate:true})),responses:Object.fromEntries(Object.entries(pick(state.responses)).map(([key,reply])=>[key,{status:reply.status,updated_at:reply.updated_at}])),evaluations:pick(state.evaluations),reminders:pick(state.reminders),students:students.filter((s:any)=>slots.some((slot:Slot)=>slot.student_id===s.id)).map((s:any)=>({id:s.id,name:s.name,status:s.status,student_number:s.student_number})),teachers:teachers.filter((t:any)=>t.id===user.id).map(({id,name,phone}:any)=>({id,name,phone})),today:beirutDay()});
 }
 if(method!=='POST')fail(405,'العملية غير متاحة');
 let memoryUpdates:MemoryUpdate[]=[];
 let evaluatedStudent:string|undefined;
 let startsOn:string|undefined;
 let savedReply:{status:'confirmed'|'excused';changes_used:number}|undefined;
 if(body.action==='evaluate'){
  if(studentAccess)fail(403,'تقييم التسميع من صلاحيات المعلم أو الإدارة');
  const slot=state.slots.find((s:Slot)=>s.id===body.id);if(!slot)fail(404,'الموعد غير موجود');
  if(!canEvaluate(slot))fail(403,'هذا اللقاء ليس ضمن صلاحياتك');
  notSelf(slot);
  if(body.student_id!==undefined&&body.student_id!==slot.student_id)fail(409,'تغيّر الطالب المسند إلى الموعد. حدّث الجدول.');
  if(!students.some((student:any)=>student.id===slot.student_id))fail(404,'ملف الطالب غير متاح');
  const day=text(body.day,'التاريخ',10);
  if(!canEvaluateRecitation(day,slot,user.role))fail(400,'التقييم متاح في يوم اللقاء أو بعده؛ ويبدأ للمعلم عند حلول وقت الموعد');
  if(state.evaluations?.[slot.id+':'+day]?.approved&&user.role==='teacher')fail(409,'اعتُمد هذا التقييم نهائيًا، وتعديله من صلاحيات الإدارة.');
  const axes=['memorization','retention','tajweed','performance'];
  const scores:Record<string,number>={};
  for(const axis of axes){const value=body.scores?.[axis];if(value===undefined||value===null||value==='')continue;const n=Number(value);if(!Number.isInteger(n)||n<0||n>5)fail(400,'علامة كل محور يجب أن تكون بين صفر وخمسة');scores[axis]=n}
  if(!Object.keys(scores).length)fail(400,'اختر محور تقييم واحدًا على الأقل');
  const notes=text(body.notes||'','الملاحظات',1000,false);
  const recited=text(body.recited||'','السورة أو الآيات المسمّعة',500,false);
  const bestSurah=body.best_surah;
  if(bestSurah!=null&&!SURAHS.some(s=>s.id===bestSurah))fail(400,'اختر سورة صحيحة لأفضل أداء');
  try{memoryUpdates=parseMemoryUpdates(body.memory_updates)}catch(e){fail(400,(e as Error).message)}
  evaluatedStudent=slot.student_id;
  state.evaluations=state.evaluations||{};
  const evaluationKey=slot.id+':'+day;
  state.evaluations[evaluationKey]={scores,notes,recited,best_surah:bestSurah===undefined?state.evaluations[evaluationKey]?.best_surah:bestSurah,teacher_id:user.id,approved:body.approve===true,approved_at:body.approve===true?new Date().toISOString():undefined,updated_at:new Date().toISOString()};
 }else if(body.action==='no_show'||body.action==='undo_no_show'){
  // The student confirmed (or not) but did not come: the session leaves "no rating yet" and counts as an absence. Reversible.
  if(studentAccess)fail(403,'تسجيل الغياب من صلاحيات المعلم أو الإدارة');
  const slot=state.slots.find((s:Slot)=>s.id===body.id);if(!slot)fail(404,'الموعد غير موجود');
  if(!canEvaluate(slot))fail(403,'هذا اللقاء ليس ضمن صلاحياتك');
  notSelf(slot);
  const day=text(body.day,'التاريخ',10);
  if(!canEvaluateRecitation(day,slot,user.role))fail(400,'يمكن تسجيل الغياب بعد بدء موعد اللقاء');
  const k=slot.id+':'+day,current=state.evaluations?.[k];
  state.evaluations=state.evaluations||{};
  if(body.action==='undo_no_show'){if(!current?.no_show)fail(409,'لا يوجد غياب مسجّل لهذا اللقاء');delete state.evaluations[k];}
  else{
   if(current&&!current.no_show)fail(409,'هذا اللقاء مقيَّم. عدّل التقييم بدل تسجيل الغياب.');
   if(state.responses[k]?.status==='excused')fail(409,'اعتذر الطالب عن هذا اللقاء');
   state.evaluations[k]={no_show:true,confirmed:state.responses[k]?.status==='confirmed',scores:{},notes:text(body.notes||'','الملاحظات',500,false),teacher_id:user.id,updated_at:new Date().toISOString()};
  }
 }else if(body.action==='save'){
  // A staff member books his own recitation as a student (self:true): only for his own student record, never with himself as teacher.
  const selfBooking=body.self===true&&!!ownStudent&&body.student_id===ownStudent&&(!body.id||state.slots.some((x:Slot)=>x.id===body.id&&x.student_id===ownStudent));
  if(body.self===true&&!selfBooking)fail(403,'فيك تحجز موعد لحالك بس');
  if(studentAccess||(user.role==='teacher'&&!selfBooking))fail(403,'لا يمكنك تعديل المواعيد');
  const slot:Slot={id:body.id?text(body.id,'الموعد',80):crypto.randomUUID(),student_id:text(body.student_id,'الطالب',80),teacher_id:text(body.teacher_id,'المعلّم',80),weekday:Number(body.weekday),minute:Number(body.minute),duration:body.duration==null?30:Number(body.duration)};
  const selectedDay=body.day===undefined?undefined:text(body.day,'تاريخ أول لقاء',10);
  if(selectedDay&&!matchesRecitationDay(selectedDay,slot))fail(400,'التاريخ لا يطابق يوم الموعد');
  const previous=state.slots.find((s:Slot)=>s.id===slot.id) as Slot|undefined;
  if(!Number.isInteger(slot.weekday)||slot.weekday<0||slot.weekday>6||!Number.isInteger(slot.minute)||slot.minute<0||slot.minute>=1440)fail(400,'اختر وقتًا صالحًا');
  startsOn=nextRecitationDay({...slot,starts_on:selectedDay});
  slot.starts_on=previous&&previous.weekday===slot.weekday&&previous.minute===slot.minute&&(!selectedDay||selectedDay<beirutDay())?previous.starts_on:startsOn;
  const notes=text(body.notes||'','ملاحظات للطالب',500,false).trim();if(notes)slot.notes=notes;
  if(body.id&&!state.slots.some((s:Slot)=>s.id===slot.id))fail(404,'الموعد غير موجود');
  if(!students.some((s:any)=>s.id===slot.student_id)||!teachers.some((t:any)=>t.id===slot.teacher_id))fail(400,'اختر طالبًا ومعلّمًا من الجهة نفسها');
  if(!teachers.find((t:any)=>t.id===slot.teacher_id)?.phone)fail(400,'أضف رقم هاتف المعلّم إلى حسابه أولًا');
  if((await q('SELECT value FROM settings WHERE key=?','staff-student:'+slot.teacher_id).first())?.value===slot.student_id)fail(400,'المعلّم ما بيقدر يسمّع لحاله. اختار أستاذ تاني.');
  try{validateSlot(slot,state.slots)}catch(e){fail(409,(e as Error).message)}
  if(state.slots.length>=500&&!body.id)fail(400,'بلغت الحد الأقصى للمواعيد');
  state.slots=[...state.slots.filter((s:Slot)=>s.id!==slot.id),slot];
  // Keep historical confirmations when a recurring weekly appointment is edited.
  if(body.id)for(const bucket of [state.responses,state.reminders])for(const k of Object.keys(bucket))if(k.startsWith(slot.id+':')&&k.slice(slot.id.length+1)>=beirutDay())delete bucket[k];
 }else if(body.action==='delete'){
  const selfCancel=body.self===true&&!!ownStudent&&state.slots.some((x:Slot)=>x.id===body.id&&x.student_id===ownStudent);
  if(body.self===true&&!selfCancel)fail(403,'فيك تلغي موعدك بس');
  if(studentAccess||(user.role==='teacher'&&!selfCancel))fail(403,'لا يمكنك حذف المواعيد');
  const sid=text(body.id,'الموعد',80);state.slots=state.slots.filter((s:Slot)=>s.id!==sid);
  for(const bucket of [state.responses,state.reminders])for(const k of Object.keys(bucket))if(k.startsWith(sid+':'))delete bucket[k];
 }else if(body.action==='remind'){
  if(studentAccess||user.role==='teacher')fail(403,'إرسال التنبيه من صلاحيات المشرف');
  const slot=state.slots.find((s:Slot)=>s.id===body.id);if(!slot)fail(404,'الموعد غير موجود');
  const day=text(body.day,'التاريخ',10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day||new Date(day+'T12:00:00Z').getUTCDay()!==slot.weekday)fail(400,'التاريخ لا يطابق يوم الموعد');
  if(slot.starts_on&&day<slot.starts_on)fail(400,'هذا التاريخ يسبق أول لقاء');
  const k=slot.id+':'+day;if(state.responses[k])fail(409,'ردّ الطالب على هذا اللقاء، لا حاجة للتنبيه');
  if(!withinRecitationWindow(day)||Date.now()>=beirutStart(day,slot.minute))fail(409,'التنبيه متاح خلال الأيام الثلاثة السابقة للموعد أو يومه قبل بدء اللقاء');
  state.reminders[k]={at:new Date().toISOString(),by:user.id,count:(state.reminders[k]?.count||0)+1};
 }else if(body.action==='respond'){
  if(!studentAccess)fail(403,'تأكيد الحضور أو الاعتذار من حساب الطالب فقط');
  const slot=state.slots.find((s:Slot)=>s.id===body.id);if(!slot)fail(404,'الموعد غير موجود');
  const day=text(body.day,'التاريخ',10);if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day||new Date(day+'T12:00:00Z').getUTCDay()!==slot.weekday)fail(400,'التاريخ لا يطابق يوم الموعد');
  if(slot.starts_on&&day<slot.starts_on)fail(400,'هذا التاريخ يسبق أول لقاء');
  if(!withinRecitationWindow(day))fail(409,'يمكن الرد خلال الأيام الثلاثة السابقة للموعد أو يومه قبل بدء اللقاء');
  const k=slot.id+':'+day;
  const previous=state.responses[k],changesUsed=previous?.changes_used??0;
  if(Date.now()>=beirutStart(day,slot.minute))fail(409,'بدأ اللقاء؛ تواصل مع المعلّم');
  if(!['confirmed','excused'].includes(body.status))fail(400,'اختر تأكيد الحضور أو الاعتذار');
  if(previous?.status===body.status)return json({ok:true,reply:{status:previous.status,changes_used:changesUsed}});
  if(changesUsed>=RECITATION_REPLY_CHANGES)fail(409,'استُخدمت فرص تعديل الرد الثلاث');
  if(previous&&!canExcuse(day,slot.minute))fail(409,'يتوقف تعديل الرد قبل الموعد بثلاثين دقيقة');
  if(body.status==='excused'&&!canExcuse(day,slot.minute))fail(409,'انتهت مهلة الاعتذار قبل اللقاء بنصف ساعة. تواصل مع المعلّم على رقمه.');
  const reason=body.status==='excused'?text(body.reason,'سبب الاعتذار',500):'';
  savedReply={status:body.status,changes_used:changesUsed+(previous?1:0)};
  state.responses[k]={...savedReply,reason,updated_at:new Date().toISOString()};delete state.reminders[k];
 }else fail(400,'عملية غير صالحة');
 const value=JSON.stringify(state);
 const saveState=stored?q('UPDATE settings SET value=? WHERE key=? AND value=?',value,key,stored.value):q('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)',key,value);
 if(evaluatedStudent&&memoryUpdates.length){
  const studentId=evaluatedStudent;
  const stamp=new Date().toISOString();
  const statements=[saveState,...memoryUpdates.map(update=>memoryStatement(q,studentId,update,user.id,stamp,
   'EXISTS (SELECT 1 FROM students WHERE id=? AND mosque_id=? AND status=?)',[studentId,mid,'active']))];
  await checkedMemoryBatch(db,statements,statements.map((_,index)=>index),fail);
  return json({ok:true});
 }
 const result=await saveState.run();
 if(Number(result.meta.changes)!==1)fail(409,'تغيّر الجدول أثناء التعديل. حدّث الصفحة وحاول مجددًا');
 return json({ok:true,...(startsOn?{starts_on:startsOn}:{}),...(savedReply?{reply:savedReply}:{})});
}
