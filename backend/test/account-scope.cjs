require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { AuthService } = require('../src/modules/auth/auth.service');
const { MedicationsService } = require('../src/modules/medications/medications.service');
const { SchedulesService } = require('../src/modules/schedules/schedules.service');
const { IntakeLogsService } = require('../src/modules/intake-logs/intake-logs.service');
const { CompartmentsService } = require('../src/modules/compartments/compartments.service');
const { DeviceService } = require('../src/modules/device/device.service');
const alice = { id: 'alice', role: 'PATIENT' }, bob = { id: 'bob', role: 'PATIENT' };
function matches(row, where = {}) {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(w => matches(row, w));
    if (key === 'AND') return (Array.isArray(value) ? value : [value]).every(w => matches(row,w));
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('gte' in value || 'lte' in value) return (!value.gte || row[key] >= value.gte) && (!value.lte || row[key] <= value.lte);
      if ('in' in value) return value.in.includes(row[key]);
      if ('contains' in value) return row[key].includes(value.contains);
      return matches(row[key] || {}, value);
    }
    return row[key] === value;
  });
}
function fixture() {
  const meds = ['alice','bob',null].map((user_id,i) => ({id:'m'+i,user_id,name:'Medicine '+i,amount_per_dose:1,compartment:null,schedules:[]}));
  const schedules = meds.map((medication,i)=>({id:'s'+i,medication_id:medication.id,medication,scheduled_time:'08:00',days_of_week:'MON,TUE,WED,THU,FRI,SAT,SUN'}));
  const logs = meds.map((medication,i)=>({id:'l'+i,medication_id:medication.id,medication,timestamp:new Date(),status:'DISPENSED'}));
  const devices = [{id:'box-a',user_id:'alice'},{id:'box-b',user_id:'bob'}];
  const writes = [];
  const model = rows => ({
    findMany: async ({where}={}) => rows.filter(row=>matches(row,where)),
    findUnique: async ({where}) => rows.find(row=>matches(row,where)) || null,
    findFirst: async ({where}) => rows.find(row=>matches(row,where)) || null,
    create: async ({data}) => {writes.push(data);return {id:'new',...data};},
    update: async ({where,data}) => {assert.ok(rows.some(row=>matches(row,where)));writes.push(data);return data;},
    delete: async ({where}) => {assert.ok(rows.some(row=>matches(row,where)));writes.push(where);return {};},
    deleteMany: async args => {writes.push(args);return {count:0};},
  });
  const db = {medication:model(meds),schedule:model(schedules),intakeLog:model(logs),device:model(devices)};
  db.$transaction = async fn => fn(db);
  db.device.updateMany = async ({ where }) => ({ count: devices.filter(d => matches(d, where)).length });
  return {db,writes,meds};
}
test('new accounts cannot grant themselves administrator rights', async () => {
  let saved;
  const service = new AuthService({user:{findUnique:async()=>null,create:async({data})=>{saved=data;return {id:'new',...data};}}}, {sign:()=> 'jwt'});
  const result = await service.register({email:'new@example.test',name:'New',password:'long-test-password',role:'ADMIN'});
  assert.equal(saved.role,'PATIENT'); assert.equal(result.user.role,'PATIENT'); assert.notEqual(saved.password,'long-test-password');
});
test('medication reads and mutations exclude other accounts and legacy unowned records', async () => {
  const f=fixture(),service=new MedicationsService(f.db);
  assert.deepEqual((await service.findAll(alice)).map(m=>m.id),['m0']);
  assert.deepEqual((await service.findAll({id:'admin',role:'ADMIN'})).map(m=>m.id),['m2']);
  for(const id of ['m1','m2']) {
    await assert.rejects(service.findOne(id,alice),{status:404});
    await assert.rejects(service.update(id,{name:'Changed'},alice),{status:404});
    await assert.rejects(service.remove(id,alice),{status:404});
  }
  assert.equal(f.writes.length,0);
  await service.create({name:'New'},alice); assert.equal(f.writes[0].user_id,'alice');
  await assert.rejects(service.create({name:'Bad link',device_id:'box-b'},alice),{status:404});
});
test('schedules, timetable and daily plan remain scoped even with forged medication filters', async () => {
  const f=fixture(),service=new SchedulesService(f.db);
  assert.deepEqual((await service.findAll({},alice)).map(s=>s.id),['s0']);
  assert.deepEqual(await service.findAll({medication_id:'m1'},alice),[]);
  assert.equal((await service.getTimetable({},alice)).summary.total_medications,1);
  assert.deepEqual((await service.getDailyPlan(undefined,{},alice)).items.map(s=>s.medication_id),['m0']);
  await assert.rejects(service.findByMedication('m1',alice),{status:404});
  await assert.rejects(service.findOne('s1',alice),{status:404});
  await assert.rejects(service.create({medication_id:'m1'},alice),{status:404});
  await assert.rejects(service.update('s1',{},alice),{status:404});
  await assert.rejects(service.remove('s1',alice),{status:404});
  assert.equal(f.writes.length,0);
});
test('intake history, summary and corrections cannot cross account boundaries', async () => {
  const f=fixture(),service=new IntakeLogsService(f.db);
  assert.deepEqual((await service.findAll(alice)).map(l=>l.id),['l0']);
  assert.deepEqual(await service.findAll(alice,undefined,undefined,'m1'),[]);
  assert.equal((await service.getSummaryToday(alice)).todayCount,1);
  await assert.rejects(service.updateStatus('l1','MISSED',alice),{status:404});
  await assert.rejects(service.create({device_id:'box-a',medication_id:'m1'},'box-a'),{status:404});
  assert.equal(f.writes.length,0);
});
test('a paired owner cannot load another account’s medication into a slot', async () => {
  const f=fixture(),service=new CompartmentsService(f.db);
  await assert.rejects(service.updateSlot('box-a',1,'m1','alice'),{status:404});
  await assert.rejects(service.updateSlot('box-b',1,'m0','alice'),{status:404});
  assert.equal(f.writes.length,0);
});
test('hardware cannot write another owner’s medication or acknowledge another box’s command', async () => {
  const f=fixture(); let filter;
  f.db.deviceCommand={updateMany:async({where})=>{filter=where;return {count:0};}};
  const service=new DeviceService(f.db);
  const result=await service.ingestEvents({id:'box-a',user_id:'alice'},{events:[{event_id:'e1',medication_id:'m1',status:'DISPENSED'}]});
  assert.equal(result.accepted.length,0); assert.equal(f.writes.length,0);
  await service.ingestEvents({id:'box-a',user_id:'alice'},{events:[{event_id:'e2',command_id:'other-command',status:'ACK'}]});
  assert.equal(filter.device_id,'box-a');
});
test('command history stays with the account that queued it after a box is re-paired', async () => {
  const f=fixture(); let filter;
  f.db.deviceCommand={findMany:async({where})=>{filter=where;return [];}};
  await new DeviceService(f.db).listCommands('box-a','alice');
  assert.equal(filter.user_id,'alice');
});

test('a slot mutation waiting for the device lock fails if the box was unpaired', async () => {
  const f=fixture();
  f.db.device.updateMany = async () => ({ count: 0 });
  const service = new CompartmentsService(f.db);
  await assert.rejects(service.updateSlot('box-a',1,'m0','alice'),{status:404});
  await assert.rejects(service.toggleActive('box-a',1,true,'alice'),{status:404});
  assert.equal(f.writes.length,0);
});
