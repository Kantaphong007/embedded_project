require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DeviceService } = require('../src/modules/device/device.service');
const { ChangeBus, affectsDevices } = require('../src/modules/device/change-bus');

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const today = DAYS[(new Date().getDay() + 6) % 7];
const otherDay = DAYS[(DAYS.indexOf(today) + 1) % 7];

// ฐานข้อมูลปลอมที่แก้ได้ระหว่างเทสต์ เพื่อดูว่า wait เห็นการเปลี่ยนแปลงจริง
function fixture() {
  const device = { id: 'box-1', user_id: 'patient', timezone_offset: 420, name: 'Box' };
  const state = {
    commands: [],
    logs: [],
    med: {
      id: 'med-a', user_id: 'patient', name: 'Paracetamol', amount_per_dose: 1, meal_timing: null, pill_size_mm: 13,
      schedules: [
        { id: 'sch-today', scheduled_time: '08:00', days_of_week: today, label: null },
        { id: 'sch-other', scheduled_time: '20:00', days_of_week: otherDay, label: null },
      ],
    },
  };
  const db = {
    device: { update: async () => device, findUnique: async () => device },
    compartment: { findMany: async () => [{ slot_number: 1, is_active: true, medication: state.med }] },
    intakeLog: { findMany: async () => state.logs },
    deviceCommand: {
      updateMany: async () => ({ count: 0 }),
      findMany: async () => [],
      count: async ({ where }) => state.commands.filter(c => c.status === where.status).length,
    },
  };
  const service = new DeviceService(db);
  service.bus = new ChangeBus(10);
  return { device, state, service };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ bus
test('bus: a change that happened before waiting starts is never missed', async () => {
  const bus = new ChangeBus(5);
  const since = bus.generation;
  bus.notify();
  await sleep(20);
  const started = Date.now();
  await bus.waitForChange(since, 5000);
  assert.ok(Date.now() - started < 100);
});

test('bus: several writes in a row wake a waiter once, after they settle', async () => {
  const bus = new ChangeBus(30);
  const since = bus.generation;
  const waiting = bus.waitForChange(since, 5000);
  bus.notify(); await sleep(10); bus.notify(); await sleep(10); bus.notify();
  await waiting;
  assert.equal(bus.generation, since + 1);
});

test('bus: time-out and cancel both release the waiter (nothing leaks)', async () => {
  const bus = new ChangeBus(5);
  await bus.waitForChange(bus.generation, 20);
  const abort = new AbortController();
  const waiting = bus.waitForChange(bus.generation, 60_000, abort.signal);
  assert.equal(bus.waiting, 1);
  abort.abort();
  await waiting;
  assert.equal(bus.waiting, 0);
});

test('bus rings for writes the box can see, not for the box reporting in', () => {
  assert.equal(affectsDevices({ model: 'Medication', action: 'update', args: {} }), true);
  assert.equal(affectsDevices({ model: 'Schedule', action: 'deleteMany', args: {} }), true);
  assert.equal(affectsDevices({ model: 'DeviceCommand', action: 'create', args: {} }), true);
  assert.equal(affectsDevices({ model: 'IntakeLog', action: 'create', args: {} }), true);
  assert.equal(affectsDevices({ model: 'Medication', action: 'findMany', args: {} }), false);
  // every sync/wait writes last_seen: ringing for that would wake every box all the time
  assert.equal(affectsDevices({ model: 'Device', action: 'update', args: { data: { status: 'ONLINE', last_seen_at: new Date() } } }), false);
  assert.equal(affectsDevices({ model: 'Device', action: 'update', args: { data: { user_id: null } } }), true);
  assert.equal(affectsDevices({ model: 'Device', action: 'update', args: { data: { timezone_offset: 0 } } }), true);
});

// ------------------------------------------------------------------ wait
test('wait answers at once when the box is behind (no state yet, or an old one)', async () => {
  const f = fixture();
  const first = await f.service.wait(f.device, { timeout_sec: 20 });
  assert.equal(first.changed, true);
  const started = Date.now();
  const stale = await f.service.wait(f.device, { state: 'deadbeef', timeout_sec: 20 });
  assert.equal(stale.changed, true);
  assert.ok(Date.now() - started < 500);
});

test('wait answers at once for a new command, but not for one already delivered', async () => {
  const f = fixture();
  const { state_version } = await f.service.wait(f.device, {});
  f.state.commands.push({ status: 'SENT' });
  const delivered = await f.service.wait(f.device, { state: state_version, timeout_sec: 1 });
  assert.equal(delivered.changed, false);  // SENT is re-sent by sync until reported; counting it would loop forever
  f.state.commands.push({ status: 'PENDING' });
  const fresh = await f.service.wait(f.device, { state: state_version, timeout_sec: 20 });
  assert.equal(fresh.changed, true);
  assert.equal(fresh.pending_commands, 1);
});

test('wait holds the line, then answers as soon as the web changes something', async () => {
  const f = fixture();
  const { state_version } = await f.service.wait(f.device, {});
  const started = Date.now();
  const waiting = f.service.wait(f.device, { state: state_version, timeout_sec: 20 });
  await sleep(150);
  f.state.med.schedules[0].scheduled_time = '09:30';   // caregiver edits the time on the web
  f.service.bus.notify();                               // Prisma rings the bell after the write
  const answer = await waiting;
  assert.equal(answer.changed, true);
  assert.notEqual(answer.state_version, state_version);
  assert.ok(Date.now() - started < 1500, `took ${Date.now() - started} ms`);
  assert.equal(f.service.bus.waiting, 0);
});

test('an unrelated write wakes the line but does not end it', async () => {
  const f = fixture();
  const { state_version } = await f.service.wait(f.device, {});
  const started = Date.now();
  const waiting = f.service.wait(f.device, { state: state_version, timeout_sec: 1 });
  await sleep(100);
  f.service.bus.notify();  // e.g. another patient's medicine changed
  const answer = await waiting;
  assert.equal(answer.changed, false);
  assert.ok(Date.now() - started >= 900);
});

test('marking a dose taken on the web reaches the box (it must stop alerting)', async () => {
  const f = fixture();
  const { state_version } = await f.service.wait(f.device, {});
  const waiting = f.service.wait(f.device, { state: state_version, timeout_sec: 20 });
  await sleep(50);
  f.state.logs.push({ schedule_id: 'sch-today', medication_id: 'med-a', timestamp: new Date(), status: 'TAKEN', note: null });
  f.service.bus.notify();
  assert.equal((await waiting).changed, true);
});

test('the box hanging up ends the wait right away', async () => {
  const f = fixture();
  const { state_version } = await f.service.wait(f.device, {});
  const abort = new AbortController();
  const started = Date.now();
  const waiting = f.service.wait(f.device, { state: state_version, timeout_sec: 20 }, abort.signal);
  await sleep(50);
  abort.abort();
  assert.equal((await waiting).changed, false);
  assert.ok(Date.now() - started < 500);
  assert.equal(f.service.bus.waiting, 0);
});

// ------------------------------------------------------- weekly schedule
test('schema 2 sends the whole week with days, so the box can keep using it offline', async () => {
  const f = fixture();
  const weekly = await f.service.sync(f.device, { schema: '2' });
  const doses = weekly.slots[0].doses;
  assert.deepEqual(doses.map(d => [d.schedule_id, d.days]), [['sch-today', today], ['sch-other', otherDay]]);
  assert.equal(weekly.next_poll_sec, 300);  // /wait carries the news; this is only the safety net
  assert.equal(weekly.state_version, (await f.service.wait(f.device, {})).state_version);  // sync and wait agree

  const daily = await f.service.sync(f.device, {});
  assert.deepEqual(daily.slots[0].doses.map(d => d.schedule_id), ['sch-today']);  // old firmware: unchanged
  assert.equal(daily.slots[0].doses[0].days, undefined);
});

test('a dose on another day is never reported as taken today', async () => {
  const f = fixture();
  f.state.logs.push({ schedule_id: 'sch-other', medication_id: 'med-a', timestamp: new Date(), status: 'TAKEN', note: null });
  const { slots } = await f.service.sync(f.device, { schema: '2' });
  assert.equal(slots[0].doses.find(d => d.schedule_id === 'sch-other').done, false);
});

test('changing which days a medicine is taken changes the version', async () => {
  const f = fixture();
  const before = (await f.service.sync(f.device, { schema: '2' })).config_version;
  f.state.med.schedules[1].days_of_week = `${otherDay},${today}`;
  assert.notEqual((await f.service.sync(f.device, { schema: '2' })).config_version, before);
});
