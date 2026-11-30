import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';

const req=createRequire(path.resolve(process.env.SIRAJ_REACT_TEST_ROOT,'package.json'));
const {default:React}=await import(req.resolve('react'));
const {default:Renderer,act}=await import(req.resolve('react-test-renderer'));
const build=createRequire(import.meta.resolve('wrangler/package.json'))('esbuild').build;
await build({entryPoints:['components/student-circles.tsx'],bundle:true,platform:'node',format:'cjs',jsx:'automatic',outfile:'outputs/student-recitation-appointments.cjs',plugins:[{name:'react',setup(builder){builder.onResolve({filter:/^react(?:\/.*)?$/},args=>({path:req.resolve(args.path),external:true}))}}]});
const StudentCircles=createRequire(import.meta.url)('../outputs/student-recitation-appointments.cjs').default;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.window={addEventListener(){},removeEventListener(){}};
const slot={id:'slot',student_id:'student',teacher_id:'teacher',teacher_name:'معلّمة الاختبار',notes:'حضّر سورة الملك',weekday:0,minute:585,starts_on:'2026-12-06'};
const submissions=[];
globalThis.fetch=async(url,options)=>{
 if(options?.method==='POST'){
  const reply=JSON.parse(options.body);submissions.push(reply);
  return Response.json({reply:{status:reply.status,changes_used:submissions.length-1}});
 }
 return Response.json(url.includes('individual-recitation')?{slots:[slot],responses:{},reminders:{},evaluations:{}}:{appointments:[],history:[]});
};
const content=n=>n.children.map(c=>typeof c==='string'?c:content(c)).join('');
const mount=async (time,home)=>{
 Date.now=()=>Date.parse(time);
 let tree;
 await act(async()=>{tree=Renderer.create(React.createElement(StudentCircles,{mosqueId:'mosque',home,onOpen(){}}));});
 return tree;
};
const button=(tree,label)=>tree.root.findAllByType('button').find(node=>content(node)===label);
const clock=Date.now;
try{
 for(const home of [true,false]){
  const tree=await mount('2026-11-30T10:00:00Z',home);
  for(const label of ['التسميع الفردي','معلّمة الاختبار','حضّر سورة الملك','موعد مسجّل','يفتح التأكيد والاعتذار'])assert.ok(content(tree.root).includes(label),label);
  assert.equal(button(tree,'تأكيد الحضور').props.disabled,true);
  assert.equal(button(tree,'أعتذر عن الموعد').props.disabled,true);
  await act(async()=>tree.unmount());
 }
 const tree=await mount('2026-12-03T10:00:00Z',false);
 assert.equal(button(tree,'تأكيد الحضور').props.disabled,false);
 await act(async()=>button(tree,'تأكيد الحضور').props.onClick());
 assert.equal(submissions[0].day,'2026-12-06');
 assert.equal(submissions[0].status,'confirmed');
 await act(async()=>button(tree,'أعتذر عن الموعد').props.onClick());
 await act(async()=>tree.root.findByType('textarea').props.onChange({target:{value:'سفر'}}));
 await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}));
 assert.equal(submissions[1].status,'excused');
 assert.equal(submissions[1].reason,'سفر');
 await act(async()=>tree.unmount());
}finally{Date.now=clock}
console.log('PASS: booked recitation visible in both student views; response controls unlock three days before; confirm and excuse submit for the booked occurrence.');
