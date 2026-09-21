require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { DevicesService } = require('../src/modules/devices/devices.service');
const { AdminGuard } = require('../src/modules/auth/admin.guard');
const { createAdmin } = require('../prisma/create-admin');
const bcrypt = require('bcrypt');

test('admin inventory includes every owner and unpaired boxes without keys or passwords', async () => {
  const records = [{ id: 'a', user_id: 'alice' }, { id: 'b', user_id: 'bob' }, { id: 'c', user_id: null }];
  let selection;
  const service = new DevicesService({ device: {
    updateMany: async () => ({ count: 0 }),
    findMany: async ({ where, select }) => { selection = select; return records.filter(r => !where || r.user_id === where.user_id); },
  } });
  assert.deepEqual(await service.findAllForAdmin('ADMIN'), records);
  assert.equal(selection.api_key, undefined);
  assert.equal(selection.user.select.password, undefined);
  assert.deepEqual((await service.findAll('alice', 'PATIENT')).map(d => d.id), ['a']);
  assert.deepEqual((await service.findAll('alice', 'ADMIN')).map(d => d.id), ['a']);
  await assert.rejects(service.findAllForAdmin('PATIENT'), { status: 403 });
});
test('only an admin may rename another owner’s device; missing devices fail', async () => {
  let saved;
  const service = new DevicesService({ device: {
    findUnique: async ({ where }) => where.id === 'box' ? { id: 'box' } : null,
    update: async args => { saved = args; return args.data; },
  } });
  await assert.rejects(service.renameForAdmin('box', 'New', 'PATIENT'), { status: 403 });
  assert.equal(saved, undefined);
  await assert.rejects(service.renameForAdmin('missing', 'New', 'ADMIN'), { status: 404 });
  await service.renameForAdmin('box', 'New', 'ADMIN');
  assert.deepEqual(saved.data, { name: 'New' });
  assert.equal(saved.select.api_key, undefined);
});
test('admin guard fails closed for missing and ordinary users', () => {
  const guard = new AdminGuard();
  const ctx = user => ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) });
  for (const user of [undefined, { role: 'PATIENT' }, { role: 'CAREGIVER' }]) {
    assert.throws(() => guard.canActivate(ctx(user)), { status: 403 });
  }
  assert.equal(guard.canActivate(ctx({ role: 'ADMIN' })), true);
});
test('admin bootstrap hashes passwords and leaves existing accounts unchanged', async () => {
  let record;
  const db = { user: {
    findUnique: async () => record || null,
    create: async ({ data }) => { record = data; return data; },
  } };
  const env = { ADMIN_EMAIL: 'admin@example.test', ADMIN_PASSWORD: 'test-password-long-enough' };
  await assert.rejects(createAdmin(db, {}));
  assert.equal(record, undefined);
  assert.equal((await createAdmin(db, env)).created, true);
  assert.equal(record.role, 'ADMIN');
  assert.equal(await bcrypt.compare(env.ADMIN_PASSWORD, record.password), true);
  const original = record.password;
  assert.equal((await createAdmin(db, env)).created, false);
  assert.equal(record.password, original);
  record.role = 'PATIENT';
  await assert.rejects(createAdmin(db, env));
  assert.equal(record.role, 'PATIENT');
});
