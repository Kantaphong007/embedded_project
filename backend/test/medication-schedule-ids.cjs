require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { MedicationsService } = require('../src/modules/medications/medications.service');

// แก้ยาแล้วมื้อที่เวลาเดิมต้องเป็นมื้อเดิม (id เดิม) ไม่อย่างนั้นมื้อที่กินแล้ววันนี้จะกลับเป็น "ยังไม่กิน"
function fixture(schedules) {
  const state = { schedules: schedules.map((s) => ({ medication_id: 'med-a', ...s })), nextId: 1, calls: [] };
  const db = {
    medication: {
      findUnique: async () => ({ id: 'med-a', user_id: 'u1', schedules: state.schedules.map((s) => ({ ...s })) }),
      update: async ({ data }) => {
        for (const s of data.schedules.create) state.schedules.push({ id: `new-${state.nextId++}`, medication_id: 'med-a', ...s });
        return { id: 'med-a', schedules: state.schedules };
      },
    },
    schedule: {
      update: async ({ where, data }) => {
        state.calls.push('update');
        Object.assign(state.schedules.find((s) => s.id === where.id), data);
      },
      deleteMany: async ({ where }) => {
        state.calls.push('deleteMany');
        assert.equal(where.medication_id, 'med-a');  // ห้ามลบมื้อของยาตัวอื่น
        state.schedules = state.schedules.filter((s) => !where.id.in.includes(s.id));
      },
    },
  };
  return { state, service: new MedicationsService(db) };
}
const account = { id: 'u1', role: 'PATIENT' };
const EVERY = 'MON,TUE,WED,THU,FRI,SAT,SUN';
const dto = (schedules) => ({ name: 'Paracetamol', amount_per_dose: 1, schedules });

test('editing only the name keeps every schedule id', async () => {
  const { state, service } = fixture([
    { id: 'sch-8', scheduled_time: '08:00', days_of_week: EVERY, label: 'เช้า' },
    { id: 'sch-20', scheduled_time: '20:00', days_of_week: EVERY, label: 'เย็น' },
  ]);
  await service.update('med-a', dto([
    { scheduled_time: '20:00', label: 'เย็น' }, { scheduled_time: '08:00', label: 'เช้า' },
  ]), account);
  assert.deepEqual(state.schedules.map((s) => s.id).sort(), ['sch-20', 'sch-8']);
  assert.deepEqual(state.calls, []);  // ไม่มีอะไรเปลี่ยน ไม่ต้องเขียนฐานข้อมูลเลย
});

test('changing one time replaces only that dose; label and day edits keep the id', async () => {
  const { state, service } = fixture([
    { id: 'sch-8', scheduled_time: '08:00', days_of_week: EVERY, label: 'เช้า' },
    { id: 'sch-12', scheduled_time: '12:00', days_of_week: EVERY, label: 'กลางวัน' },
    { id: 'sch-20', scheduled_time: '20:00', days_of_week: EVERY, label: 'เย็น' },
  ]);
  await service.update('med-a', dto([
    { scheduled_time: '08:00', label: 'ตื่นนอน', days_of_week: 'MON,WED' },
    { scheduled_time: '13:30', label: 'กลางวัน' },
    { scheduled_time: '20:00', label: 'เย็น' },
  ]), account);
  const byTime = Object.fromEntries(state.schedules.map((s) => [s.scheduled_time, s]));
  assert.equal(byTime['08:00'].id, 'sch-8');
  assert.equal(byTime['08:00'].label, 'ตื่นนอน');
  assert.equal(byTime['08:00'].days_of_week, 'MON,WED');
  assert.equal(byTime['20:00'].id, 'sch-20');
  assert.ok(byTime['13:30'].id.startsWith('new-'));
  assert.equal(byTime['12:00'], undefined);  // มื้อที่เอาออกถูกลบ
  assert.equal(state.schedules.length, 3);
});

test('two doses at the same time both survive (matched one-to-one)', async () => {
  const { state, service } = fixture([
    { id: 'a', scheduled_time: '08:00', days_of_week: 'MON', label: null },
    { id: 'b', scheduled_time: '08:00', days_of_week: 'TUE', label: null },
  ]);
  await service.update('med-a', dto([
    { scheduled_time: '08:00', days_of_week: 'TUE' }, { scheduled_time: '08:00', days_of_week: 'MON' },
  ]), account);
  assert.deepEqual(state.schedules.map((s) => s.id).sort(), ['a', 'b']);
  // ส่งมาสลับลำดับ: แต่ละ id ต้องยังเป็นวันเดิมของมัน
  assert.equal(state.schedules.find((s) => s.id === 'a').days_of_week, 'MON');
  assert.equal(state.schedules.find((s) => s.id === 'b').days_of_week, 'TUE');
  assert.deepEqual(state.calls, []);
});

test('removing all times deletes every dose', async () => {
  const { state, service } = fixture([{ id: 'x', scheduled_time: '08:00', days_of_week: EVERY, label: null }]);
  await service.update('med-a', dto([]), account);
  assert.equal(state.schedules.length, 0);
});
