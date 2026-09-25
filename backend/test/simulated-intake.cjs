require('ts-node/register'); require('reflect-metadata');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {ValidationPipe}=require('@nestjs/common');
const {DeviceService}=require('../src/modules/device/device.service');
const {IntakeLogsService}=require('../src/modules/intake-logs/intake-logs.service');
const {SchedulesService}=require('../src/modules/schedules/schedules.service');
const {SyncDeviceDto}=require('../src/modules/device/dto/sync-device.dto');
const {DeviceEventBatchDto}=require('../src/modules/device/dto/device-event.dto');
const {isTestIntake}=require('../src/modules/intake-logs/intake-note');
function fixture() {
  const logs=[],closed=[];
  const device={id:'box-test',user_id:'patient-test',timezone_offset:420};
  const med={id:'med-test',user_id:device.user_id,name:'Test fixture',amount_per_dose:1,compartment:{is_active:true,slot_number:1},
    schedules:[{id:'schedule-test',scheduled_time:'08:00',days_of_week:'MON,TUE,WED,THU,FRI,SAT,SUN'}]};
  const db={
    device:{update:async()=>device}, medication:{findFirst:async()=>med},
    compartment:{findMany:async()=>[{slot_number:1,is_active:true,medication:med}]},
    schedule:{findUnique:async()=>({...med.schedules[0],medication_id:med.id})},
    intakeLog:{findUnique:async({where})=>logs.find(l=>l.event_id===where.event_id),
      create:async({data})=>{const log={id:'log-'+logs.length,...data,medication:med};logs.push(log);return log;},findMany:async()=>logs},
    deviceCommand:{updateMany:async({data})=>{closed.push(data);return {count:1};},findMany:async()=>[]},
  };
  return {logs,closed,device,med,db,service:new DeviceService(db)};
}
test('simulated device result persists its marker and is safe to retry without a duplicate', async()=>{
  const f=fixture(); const batch={events:[{event_id:'evt-1',status:'DISPENSED',medication_id:f.med.id,slot_number:1,
    amount:2,command_id:'command-test',note:'dry run'}]};
  const pipe=new ValidationPipe({whitelist:true,transform:true});
  const valid=await pipe.transform(batch,{type:'body',metatype:DeviceEventBatchDto});
  assert.deepEqual((await f.service.ingestEvents(f.device,valid)).accepted,['evt-1']);
  await f.service.ingestEvents(f.device,valid);
  assert.equal(f.logs.length,1);assert.equal(f.logs[0].note,'dry run');assert.equal(f.logs[0].amount,2);
  assert.equal(f.closed[0].status,'DONE');
  const history=await new IntakeLogsService(f.db).findAll({id:f.device.user_id,role:'PATIENT'});
  assert.equal(isTestIntake(history[0]),true);
});
test('test events stay visible in history but are excluded from totals and actual daily completion', async()=>{
  const f=fixture(),now=new Date();
  f.logs.push({id:'test',medication_id:f.med.id,schedule_id:'schedule-test',status:'DISPENSED',timestamp:now,note:'dry run'});
  let summary=await new IntakeLogsService(f.db).getSummaryToday({id:f.device.user_id,role:'PATIENT'});
  assert.equal(summary.todayCount,0);assert.equal(summary.testCount,1);assert.equal(summary.dispensedCount,0);assert.equal(summary.logs.length,1);
  const plans=new SchedulesService(f.db);
  plans.findAll=async()=>[{...f.med.schedules[0],medication_id:f.med.id,medication:f.med}];
  const plan=await plans.getDailyPlan(undefined,{}, {id:f.device.user_id,role:'PATIENT'});
  assert.equal(plan.items[0].log_id,null);assert.equal(plan.summary.dispensed,0);
  const simulation=await f.service.sync(f.device,{dry_run:'true'});
  const real=await f.service.sync(f.device,{dry_run:'false'});
  const legacy=await f.service.sync(f.device,{});
  assert.equal(simulation.slots[0].doses[0].done,true);
  assert.equal(real.slots[0].doses[0].done,false);
  assert.equal(legacy.slots[0].doses[0].done,false);
  f.logs.push({id:'real',medication_id:f.med.id,schedule_id:'schedule-test',status:'TAKEN_LATE',timestamp:now,note:null});
  summary=await new IntakeLogsService(f.db).getSummaryToday({id:f.device.user_id,role:'PATIENT'});
  assert.equal(summary.todayCount,1);assert.equal(summary.takenLateCount,1);assert.equal(summary.testCount,1);
  assert.equal((await f.service.sync(f.device,{dry_run:'false'})).slots[0].doses[0].done,true);
});
test('sync query accepts only explicit simulation booleans, including legacy omission',async()=>{
  const pipe=new ValidationPipe({whitelist:true,transform:true});
  for(const dry_run of ['true','false',undefined]) await pipe.transform({dry_run},{type:'query',metatype:SyncDeviceDto});
  await assert.rejects(pipe.transform({dry_run:'yes'},{type:'query',metatype:SyncDeviceDto}));
});
