require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PATH_METADATA } = require('@nestjs/common/constants');
const { DevicesController } = require('../src/modules/devices/devices.controller');
const { DeviceService } = require('../src/modules/device/device.service');

// เลิกให้เว็บสั่งจ่ายยาแล้ว: ยาออกจากกล่องได้เฉพาะตอนมีคนกดปุ่มเขียวอยู่หน้ากล่อง

/** ตารางคำสั่งในหน่วยความจำ ตีความ where แบบที่ service ใช้จริง (ไม่ใช่แค่จดว่าถูกเรียก) */
function commandTable(rows) {
  const matches = (row, where) => Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(row[key]);
      if ('not' in cond) return row[key] !== cond.not;
      if ('lt' in cond) return row[key] < cond.lt;
      throw new Error(`unsupported condition on ${key}`);
    }
    return row[key] === cond;
  });
  return {
    rows,
    updateMany: async ({ where, data }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
    findMany: async ({ where, take }) => rows.filter((r) => matches(r, where)).slice(0, take),
    count: async ({ where }) => rows.filter((r) => matches(r, where)).length,
  };
}

const now = new Date();
const command = (id, type, status = 'PENDING') => ({
  id, type, status, device_id: 'box-1', user_id: 'alice', slot_number: 1, amount: 1,
  schedule_id: null, created_at: now,
});

test('web has no route that dispenses pills', () => {
  const routes = Object.getOwnPropertyNames(DevicesController.prototype)
    .map((name) => Reflect.getMetadata(PATH_METADATA, DevicesController.prototype[name]))
    .filter((path) => path !== undefined);
  assert.ok(routes.includes(':id/commands'));  // control: metadata really is read
  assert.ok(!routes.some((path) => /dispense/.test(path)), `unexpected routes: ${routes}`);
  assert.equal(typeof DeviceService.prototype.queueCommand, 'undefined');
});

test('leftover dispense commands are cancelled and never delivered; other commands still are', async () => {
  const table = commandTable([
    command('old-dispense', 'DISPENSE'),
    command('sent-dispense', 'DISPENSE', 'SENT'),
    command('buzz', 'BUZZ'),
    command('done-dispense', 'DISPENSE', 'DONE'),
  ]);
  const service = new DeviceService({ deviceCommand: table });

  const delivered = await service['claimCommands']('box-1', 'alice', now);

  assert.deepEqual(delivered.map((c) => c.id), ['buzz']);
  const byId = Object.fromEntries(table.rows.map((r) => [r.id, r]));
  assert.equal(byId['old-dispense'].status, 'CANCELLED');
  assert.equal(byId['sent-dispense'].status, 'CANCELLED');  // already sent once: still must not reach the box again
  assert.match(byId['old-dispense'].result, /จ่ายยาจากเว็บ/);
  assert.equal(byId['done-dispense'].status, 'DONE');       // history untouched
  assert.equal(byId['buzz'].status, 'SENT');
});

test('a waiting dispense command does not make /wait report pending work', async () => {
  const device = { id: 'box-1', user_id: 'alice', timezone_offset: 420 };
  const table = commandTable([command('old-dispense', 'DISPENSE')]);
  const service = new DeviceService({
    device: { findUnique: async () => device },
    deviceCommand: table,
  });
  service.snapshot = async () => ({ stateVersion: 'v1' });
  const { pendingCommands } = await service['peek']('box-1', {});
  assert.equal(pendingCommands, 0);
  table.rows.push(command('buzz', 'BUZZ'));
  assert.equal((await service['peek']('box-1', {})).pendingCommands, 1);  // control
});
