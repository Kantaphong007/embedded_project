require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DeviceService } = require('../src/modules/device/device.service');

// กล่องใช้ pill_size_mm เลือกช่องปล่อยยาบนจาน (8/13/15 = ทรงกลม, 25 = ทรงรี/แคปซูล)
// ถ้า sync ไม่ส่งค่านี้ไป กล่องจะเห็นยาทุกตัวเป็น "ไม่ระบุ" และเริ่มที่ช่องเล็กสุดเสมอ
function fixture(compartments) {
  const device = { id: 'box-test', user_id: 'patient-test', timezone_offset: 420 };
  const db = {
    device: { update: async () => device },
    compartment: { findMany: async () => compartments(device) },
    intakeLog: { findMany: async () => [] },
    deviceCommand: { updateMany: async () => ({ count: 0 }), findMany: async () => [] },
  };
  return { device, service: new DeviceService(db) };
}
const med = (id, user_id, extra = {}) => ({
  id, user_id, name: 'Medicine ' + id, amount_per_dose: 1, meal_timing: null,
  schedules: [{ id: 'sch-' + id, scheduled_time: '08:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN', label: null }],
  ...extra,
});

test('sync sends each slot its pill size so the box can pick the matching hole', async () => {
  const f = fixture(device => [
    { slot_number: 1, is_active: true, medication: med('a', device.user_id, { pill_size_mm: 8 }) },
    { slot_number: 2, is_active: true, medication: med('b', device.user_id, { pill_size_mm: 15 }) },
    { slot_number: 3, is_active: true, medication: med('c', device.user_id, { pill_size_mm: 25 }) },
  ]);
  const { slots } = await f.service.sync(f.device);
  assert.deepEqual(slots.map(s => s.pill_size_mm), [8, 15, 25]);
});

test('no size entered, or a slot the account does not own, is sent as null (box tries every hole)', async () => {
  const f = fixture(device => [
    { slot_number: 1, is_active: true, medication: med('a', device.user_id) },
    { slot_number: 2, is_active: true, medication: med('b', device.user_id, { pill_size_mm: null }) },
    { slot_number: 3, is_active: true, medication: med('c', 'someone-else', { pill_size_mm: 13 }) },
  ]);
  const { slots } = await f.service.sync(f.device);
  assert.deepEqual(slots.map(s => s.pill_size_mm), [null, null, null]);
  // ต้องไม่รั่วขนาดยาของบัญชีอื่นออกไปทาง sync
  assert.equal(slots[2].medication_id, null);
});

test('the box is told to poll within a few seconds, so web edits reach the LCD quickly', async () => {
  const f = fixture(device => [{ slot_number: 1, is_active: true, medication: med('a', device.user_id) }]);
  const { next_poll_sec } = await f.service.sync(f.device);
  assert.ok(next_poll_sec <= 5, `next_poll_sec=${next_poll_sec}`);
});

test('config_version changes when anything the box shows or uses changes', async () => {
  const version = async extra => {
    const f = fixture(device => [{ slot_number: 1, is_active: true, medication: med('a', device.user_id, extra) }]);
    return (await f.service.sync(f.device)).config_version;
  };
  const base = await version({ pill_size_mm: 8 });
  assert.equal(await version({ pill_size_mm: 8 }), base);             // same data, same version
  assert.notEqual(await version({ pill_size_mm: 25 }), base);         // size picks the hole
  assert.notEqual(await version({ pill_size_mm: 8, name: 'Renamed' }), base);  // name is on the LCD
  assert.notEqual(await version({ pill_size_mm: 8, meal_timing: 'AFTER_MEAL' }), base);
});
