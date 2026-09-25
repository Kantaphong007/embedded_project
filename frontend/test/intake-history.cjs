const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
function load(file, dependencies = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    fileName: file, compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true},
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {exports, require: name => {
    if (!(name in dependencies)) throw new Error('Unexpected dependency '+name);
    return dependencies[name];
  }, ...globals});
  return exports;
}
const utils = load('utils/intakeStatus.ts');
test('every real status has its own label; dry run never counts as real dispensing', () => {
  const statuses=['DISPENSED','TAKEN_LATE','MISSED','FAILED','SKIPPED','DISPENSING','PENDING'];
  assert.equal(new Set(statuses.map(status=>utils.intakePresentation({status}).label)).size, 7);
  assert.equal(utils.intakePresentation({status:'TAKEN_LATE'}).label, 'จ่ายยาช้า');
  assert.equal(utils.intakePresentation({status:'FAILED'}).label, 'จ่ายยาไม่สำเร็จ');
  for (const note of ['dry run','DRY RUN, snoozed 2x','dry-run, cancelled by user']) {
    assert.equal(utils.isTestIntake({note}), true);
    assert.equal(utils.isRealDispensed({status:'DISPENSED',note}), false);
    assert.match(utils.intakePresentation({status:'DISPENSED',note}).label,/ทดสอบ/);
  }
  const summary=utils.summarizeIntakes([
    ...statuses.map(status=>({status})), {status:'DISPENSED',note:'dry run'}, {status:'MISSED',note:'dry run'},
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(summary)),{dispensed:2,late:1,failed:1,missed:1,skipped:1,tests:2});
  assert.equal(utils.intakePresentation({status:'FUTURE_STATUS'}).label,'ไม่ทราบสถานะ');
});
test('polling preserves old data on failure, avoids overlap, recovers, and stops after unmount', async () => {
  const state=[],listeners={},docListeners={}; let index=0,cleanup,timer,calls=0,resolve;
  const document={hidden:false,addEventListener:(n,f)=>docListeners[n]=f,removeEventListener:n=>delete docListeners[n]};
  let cleared=false;
  const window={setInterval:(f,ms)=>{assert.equal(ms,15000);timer=f;return 1;},clearInterval:()=>cleared=true,
    addEventListener:(n,f)=>listeners[n]=f,removeEventListener:n=>delete listeners[n]};
  const clientApi={getIntakeLogs:()=>{calls++;return new Promise(r=>resolve=r);},getMedications:async()=>[]};
  const hook=load('hooks/useIntakeHistory.ts', {
    react:{useState:v=>{const i=index++;state[i]=v;return [v,x=>state[i]=x];},useEffect:f=>cleanup=f()},
    '../api/client':{clientApi},
  },{document,window});
  hook.useIntakeHistory(); assert.equal(calls,1);
  await timer(); assert.equal(calls,1);
  resolve([{id:'first'}]); await new Promise(setImmediate);
  assert.equal(state[0][0].id,'first'); assert.equal(state[2],false); assert.equal(state[3],'');
  clientApi.getIntakeLogs=async()=>{calls++;throw new Error('offline');};
  await timer(); assert.equal(state[0][0].id,'first'); assert.match(state[3],/ไม่สำเร็จ/);
  document.hidden=true; await timer(); assert.equal(calls,2);
  document.hidden=false;clientApi.getIntakeLogs=async()=>[{id:'new'}];
  await docListeners.visibilitychange(); assert.equal(state[0][0].id,'new'); assert.equal(state[3],'');
  clientApi.getIntakeLogs=()=>new Promise(r=>resolve=r);
  const pending=timer(); cleanup(); resolve([{id:'too-late'}]); await pending;
  assert.equal(state[0][0].id,'new'); assert.equal(cleared,true);
  assert.deepEqual(Object.keys(listeners),[]); assert.deepEqual(Object.keys(docListeners),[]);
});
test('calendar renders distinct late, failed and simulated outcomes without counting tests as real', () => {
  const React=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  const now=new Date().toISOString();
  const logs=[
    {id:'1',status:'TAKEN_LATE',note:null}, {id:'2',status:'FAILED',note:'not enough pills'},
    {id:'3',status:'DISPENSED',note:'dry run'},
  ].map(log=>({...log,medication_id:'m',timestamp:now,amount:1,medication:{name:'Test fixture',amount_per_dose:1}}));
  const {CalendarView}=load('pages/CalendarView.tsx', {
    react:React,
    '../hooks/useIntakeHistory':{useIntakeHistory:()=>({intakeLogs:logs,medications:[],loading:false,error:'',lastUpdated:new Date()})},
    '../utils/intakeStatus':utils,
    '../utils/formatTime':load('utils/formatTime.ts'),
    '../components/LoadingSkeleton':{LoadingSkeleton:()=>null},
    '../components/CustomSelect':{CustomSelect:()=>null},
    'lucide-react':require('lucide-react'),
  });
  const html=renderToStaticMarkup(React.createElement(CalendarView));
  for (const text of ['จ่ายยาช้า','จ่ายยาไม่สำเร็จ','ทดสอบ · จ่ายยาสำเร็จ','การทดสอบระบบ ไม่มีการจ่ายยาจริง','จ่ายจริง 1 ครั้ง (ช้า 1)'])
    assert.ok(html.includes(text),text);
  assert.equal(html.includes('จ่ายจริง 2 ครั้ง'),false);
});
