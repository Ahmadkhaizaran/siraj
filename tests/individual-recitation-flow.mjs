// End-to-end individual recitation flow on PostgreSQL: auto-suggested slots, notes, evaluation,
// supervisor reminders, student confirmation/excuse and teacher scoping.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const req=createRequire(import.meta.resolve('wrangler/package.json'));
const {suggestNext}=await (async()=>{await req('esbuild').build({entryPoints:['lib/individual-recitation.ts'],bundle:true,platform:'node',format:'esm',outfile:'outputs/recitation-flow-unit.mjs'});return import('../outputs/recitation-flow-unit.mjs')})();
assert.equal(suggestNext([],'t',1),null);
assert.deepEqual(suggestNext([{id:'a',student_id:'s',teacher_id:'t',weekday:1,minute:1050,duration:30}],'t',1),{minute:1080,duration:30});
assert.deepEqual(suggestNext([{id:'a',student_id:'s',teacher_id:'t',weekday:1,minute:1050,duration:30},{id:'b',student_id:'s2',teacher_id:'t',weekday:1,minute:1080,duration:20}],'t',1),{minute:1100,duration:20});
assert.equal(suggestNext([{id:'a',student_id:'s',teacher_id:'t2',weekday:1,minute:1050}],'t',1),null);
assert.equal(suggestNext([{id:'a',student_id:'s',teacher_id:'t',weekday:1,minute:1410,duration:30}],'t',1),null);
const h=await (await import('./postgres-harness.mjs')).postgresHarness(req('esbuild').build);const origin='http://terminal.local:4173';
function client(){let cookie='';return async(path,body,expected=200)=>{const r=await h.localFetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{Cookie:cookie,...(body?{Origin:origin,'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});const d=await r.json();assert.equal(r.status,expected,path+' '+JSON.stringify(d));if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return d}}
try{
 const owner=client(),primary=client(),teacher=client(),pupil=client();
 await owner('auth/setup',{setup_key:'local-setup-token',name:'Synthetic Owner',username:'synthetic.owner',password:'SyntheticOnly123!'},201);
 const mid=(await owner('data')).mosques[0].id;
 const boss=await owner('users',{mosque_id:mid,name:'Synthetic Primary',english_name:'Synthetic Primary',phone:'70000001',role:'primary',auto_credentials:true},201);await primary('auth/login',boss.credentials);
 const tutor=await owner('users',{mosque_id:mid,name:'Synthetic Tutor',english_name:'Synthetic Tutor',phone:'70000002',role:'teacher',auto_credentials:true},201);await teacher('auth/login',tutor.credentials);
 assert.equal((await teacher('data')).features.individual_recitation,true);
 const other=client();
 const otherTutor=await owner('users',{mosque_id:mid,name:'Other Tutor',english_name:'Other Tutor',phone:'70000003',role:'teacher',auto_credentials:true},201);
 await other('auth/login',otherTutor.credentials);
 const s1=await primary('students',{mosque_id:mid,name:'طالب أول',english_name:'Student One',contact:'03123456',initial_memory:[{surah:96,ranges:[[1,3]]}]},201);
 const s2=await primary('students',{mosque_id:mid,name:'طالب ثان',english_name:'Student Two'},201);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut'}).format(new Date());
 const past=new Date(Date.parse(today+'T12:00:00Z')-6*86400000).toISOString().slice(0,10),future=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 const weekday=new Date(future+'T12:00:00Z').getUTCDay();
 await primary('individual-recitation',{mosque_id:mid,action:'save',student_id:s1.id,teacher_id:tutor.id,weekday,minute:1050,duration:30,notes:'حضّر سورة الملك'});
 await primary('individual-recitation',{mosque_id:mid,action:'save',student_id:s2.id,teacher_id:tutor.id,weekday,minute:1070,duration:30},409);
 await primary('individual-recitation',{mosque_id:mid,action:'save',student_id:s2.id,teacher_id:tutor.id,weekday,minute:1080,duration:30});
 let state=await primary('individual-recitation?mosque='+mid);
 const unassigned=await primary('students',{mosque_id:mid,name:'طالب ثالث',english_name:'Student Three'},201);
 const first=state.slots.find(s=>s.student_id===s1.id);assert.equal(first.notes,'حضّر سورة الملك');
 assert.ok(state.students.find(s=>s.id===s1.id).contact);
 // Each teacher sees only their assignments. Evaluation and progress commit together.
 const memoryPath='individual-recitation?mosque='+mid+'&slot='+first.id;
 assert.deepEqual((await teacher(memoryPath)).memory,[{surah:96,ranges:[[1,3]],revision:1}]);
 await other(memoryPath,undefined,404);
 assert.deepEqual((await other('individual-recitation?mosque='+mid)).students,[]);
 const evaluation={mosque_id:mid,action:'evaluate',id:first.id,student_id:s1.id,day:past,scores:{memorization:5,tajweed:4},best_surah:96,recited:'العلق ١–٧',notes:'ممتاز'};
 await other('individual-recitation',evaluation,403);
 await teacher('individual-recitation',{...evaluation,student_id:s2.id},409);
 await teacher('individual-recitation',{...evaluation,best_surah:115},400);
 await teacher('individual-recitation',{...evaluation,memory_updates:[{surah:96,ranges:[[1,7]],revision:1}]});
 await primary('individual-recitation',{...evaluation,notes:'لا تُحفظ عند التعارض',memory_updates:[{surah:96,ranges:[[1,9]],revision:1}]},409);
 await teacher('individual-recitation',{...evaluation,day:future},400);
 const seen=await teacher('individual-recitation?mosque='+mid);
 assert.equal(seen.evaluations[first.id+':'+past].scores.memorization,5);
 assert.equal(seen.evaluations[first.id+':'+past].best_surah,96);
 assert.equal(seen.evaluations[first.id+':'+past].notes,'ممتاز');
 assert.deepEqual((await primary(memoryPath)).memory,[{surah:96,ranges:[[1,7]],revision:2}]);
 await primary('individual-recitation',{...evaluation,memory_updates:[{surah:96,ranges:[[1,19]],revision:2}]});
 assert.deepEqual((await teacher(memoryPath)).memory,[{surah:96,ranges:[[1,19]],revision:3}]);
 assert.equal(seen.students[0].contact,undefined);
 assert.ok(!seen.students.some(student=>student.id===unassigned.id));
 assert.equal(seen.students.find(student=>student.id===s1.id).name,'طالب أول');
 assert.equal(seen.teachers.find(account=>account.id===tutor.id).phone,'70000002');
 assert.ok(!seen.teachers.some(account=>account.id===otherTutor.id));
 await h.database.prepare("UPDATE students SET status='inactive' WHERE id=?").bind(s2.id).run();
 const inactive=(await teacher('individual-recitation?mosque='+mid)).students.find(student=>student.id===s2.id);
 assert.equal(inactive.name,'طالب ثان');
 assert.equal(inactive.status,'inactive');
 assert.ok(inactive.student_number);

 await teacher('individual-recitation',{mosque_id:mid,action:'remind',id:first.id,day:future},403);
 await teacher('individual-recitation',{mosque_id:mid,action:'save',student_id:s1.id,teacher_id:tutor.id,weekday,minute:600},403);
 // Supervisor reminder shows on the student's account until they answer.
 await primary('individual-recitation',{mosque_id:mid,action:'remind',id:first.id,day:future});
 await primary('individual-recitation',{mosque_id:mid,action:'remind',id:first.id,day:future});
 state=await primary('individual-recitation?mosque='+mid);assert.equal(state.reminders[first.id+':'+future].count,2);
 await pupil('auth/login',s1.credentials);
 await pupil(memoryPath,undefined,404);
 assert.deepEqual((await pupil('student-profile?mosque='+mid+'&student_id='+s1.id)).memory[0].ranges,[[1,19]]);
 let mine=await pupil('individual-recitation?mosque='+mid);
 assert.equal(mine.slots.length,1);assert.equal(mine.slots[0].notes,'حضّر سورة الملك');assert.equal(mine.slots[0].teacher_name,'Synthetic Tutor');
 assert.ok(mine.reminders[first.id+':'+future]);
 assert.equal(mine.slots[0].teacher_phone,undefined);
 assert.equal(mine.teachers,undefined);
 await pupil('individual-recitation',{mosque_id:mid,action:'remind',id:first.id,day:future},403);
 await pupil('individual-recitation',{mosque_id:mid,action:'respond',id:first.id,day:future,status:'excused',reason:''},400);
 await pupil('individual-recitation',{mosque_id:mid,action:'respond',id:first.id,day:future,status:'confirmed'});
 assert.equal((await primary('individual-recitation?mosque='+mid)).responses[first.id+':'+future].status,'confirmed');
 await pupil('individual-recitation',{mosque_id:mid,action:'respond',id:first.id,day:future,status:'excused',reason:'سفر عائلي'});
 mine=await pupil('individual-recitation?mosque='+mid);
 assert.equal(mine.responses[first.id+':'+future].reason,'سفر عائلي');assert.equal(mine.reminders[first.id+':'+future],undefined);
 await primary('individual-recitation',{mosque_id:mid,action:'remind',id:first.id,day:future},409);
 console.log('PASS: individual recitation launch flow — auto-suggest, notes, evaluation, reminders, excuse and teacher scope');
}finally{await h.close?.()}
