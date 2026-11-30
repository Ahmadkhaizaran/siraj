import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {postgresHarness} from './postgres-harness.mjs';

const require=createRequire(import.meta.resolve('wrangler/package.json'));
const harness=await postgresHarness(require('esbuild').build);
const origin='http://terminal.local:4173';
const originalClock=Date.now;
const hour=3600000;
let clock=Date.now();
Date.now=()=>clock;

function client(ip){
 let cookie='';
 return async(path,body,expected=200,method=body?'POST':'GET')=>{
  const response=await harness.localFetch(origin+'/api/'+path,{method,headers:{Cookie:cookie,'cf-connecting-ip':ip,...(body?{Origin:origin,'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  assert.equal(response.status,expected,path);
  if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return {data,response};
 };
}
try{
 const owner=client('owner'),primary=client('primary'),student=client('student'),secondDevice=client('other-device');
 await owner('auth/setup',{setup_key:'local-setup-token',name:'Synthetic Owner',username:'synthetic.owner',password:'SyntheticOnly123!'},201);
 const mid=(await owner('data')).data.mosques[0].id;
 const primaryAccount=(await owner('users',{mosque_id:mid,name:'Synthetic Primary',english_name:'Synthetic Primary',phone:'70000001',role:'primary',auto_credentials:true},201)).data;
 await primary('auth/login',primaryAccount.credentials);
 const account=(await primary('students',{mosque_id:mid,name:'طالب اختبار',english_name:'Test Student'},201)).data;
 const wrong={...account.credentials,password:'WrongPassword123!'};
 for(let n=0;n<4;n++)await student('auth/login',wrong,401);
 await student('auth/login',account.credentials);
 for(let n=0;n<4;n++)await student('auth/login',wrong,401);
 clock+=20*60000;
 const fifth=await student('auth/login',wrong,429);
 assert.equal(fifth.response.headers.get('Retry-After'),'3600');
 assert.equal(fifth.response.headers.get('set-cookie'),null);
 assert.match(fifth.data.error,/محاولات كثيرة/);
 assert.match(fifth.data.error,/Too many requests\. You cannot log in now/);
 await secondDevice('auth/login',{...account.credentials,username:account.credentials.username.toLowerCase()},429);
 clock+=hour-1000;
 const lastSecond=await secondDevice('auth/login',wrong,429);
 assert.equal(lastSecond.response.headers.get('Retry-After'),'1');
 clock+=1000;
 await student('auth/login',account.credentials);
 for(let n=0;n<5;n++)await student('auth/login',wrong,n===4?429:401);
 const renewed=(await primary('student-account',{mosque_id:mid,student_id:account.id,action:'reset'})).data;
 await student('auth/login',renewed.credentials);
 const teacher=(await owner('users',{mosque_id:mid,name:'Synthetic Teacher',english_name:'Synthetic Teacher',phone:'70000002',role:'teacher',staff_gender:'female',auto_credentials:true},201)).data;
 await secondDevice('auth/login',teacher.credentials);
 assert.equal((await secondDevice('auth/status')).data.user.staff_gender,'female');
 assert.equal((await primary('data')).data.staff.find(item=>item.id===teacher.id).staff_gender,'female');
 const wrongTeacher={...teacher.credentials,password:'WrongPassword123!'};
 for(let n=0;n<5;n++)await secondDevice('auth/login',wrongTeacher,n===4?429:401);
 const replacement='UpdatedPassword123!';
 await primary('users',{id:teacher.id,mosque_id:mid,name:'Synthetic Teacher',english_name:'Synthetic Teacher',phone:'70000002',role:'teacher',username:teacher.credentials.username,password:replacement,staff_gender:'male'},200,'PATCH');
 await secondDevice('auth/login',{username:teacher.credentials.username,password:replacement});
 assert.equal((await secondDevice('auth/status')).data.user.staff_gender,'male');
 console.log('PASS: five failures, bilingual 429, shared account lock, one-hour expiry, successful-login reset, and supervisor password recovery');
}finally{Date.now=originalClock;await harness.mf.dispose()}
