// Exercise the real HTTP routes, JWT role lookup and validation without a live DB.
process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'admin-http-test-secret-not-for-real-deployment';
require('reflect-metadata');
const assert = require('node:assert/strict');
const { NestFactory } = require('@nestjs/core');
const { JwtService } = require('@nestjs/jwt');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/src/app.module');
const { PrismaService } = require('../dist/src/prisma/prisma.service');

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const db = app.get(PrismaService);
  db.$connect = async () => {};
  db.$disconnect = async () => {};
  const users = [{ id: 'alice', role: 'PATIENT', name: 'Alice', email: 'alice@example.test' }, { id: 'admin', role: 'ADMIN', name: 'Admin', email: 'admin@example.test' }];
  const devices = [
    { id: 'owned', user_id: 'alice', name: 'Owned box', mac_address: 'AA:BB:CC:DD:EE:01', api_key: 'test-key-one', status: 'OFFLINE' },
    { id: 'other', user_id: 'bob', name: 'Other box', mac_address: 'AA:BB:CC:DD:EE:02', api_key: 'test-key-two', status: 'OFFLINE' },
    { id: 'free', user_id: null, name: 'Free box', mac_address: 'AA:BB:CC:DD:EE:03', api_key: 'test-key-three', status: 'OFFLINE' },
  ];
  const match = (device, where = {}) => Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(item => match(device, item));
    if (key === 'mac_address' && value?.equals) return device[key].toLowerCase() === value.equals.toLowerCase();
    return device[key] === value;
  });
  const selected = (device, select) => !device ? null : !select ? { ...device } : Object.fromEntries(Object.entries(select).filter(([, v]) => v === true).map(([key]) => [key, device[key]]));
  db.user.findUnique = async ({ where }) => users.find(u => u.id === where.id) || null;
  db.device.findUnique = async ({ where, select }) => selected(devices.find(d => match(d, where)), select);
  db.device.findFirst = db.device.findUnique;
  db.device.findMany = async ({ where, select }) => devices.filter(d => match(d, where)).map(d => selected(d, select));
  db.device.updateMany = async ({ where, data }) => {
    const targets = devices.filter(d => match(d, where));
    targets.forEach(d => Object.assign(d, data));
    return { count: targets.length };
  };
  db.device.update = async ({ where, data, select }) => { const d = devices.find(d => match(d, where)); Object.assign(d, data); return selected(d, select); };
  db.device.create = async ({ data }) => { const d = { id: 'new', api_key: 'new-hardware-key', user_id: null, ...data }; devices.push(d); return d; };
  const cleanup = [];
  db.deviceSetupSession.deleteMany = async () => { cleanup.push('sessions'); return { count: 1 }; };
  db.compartment.updateMany = async () => { cleanup.push('slots'); return { count: 3 }; };
  db.compartment.upsert = async () => ({});
  db.medication.updateMany = async () => { cleanup.push('medications'); return { count: 1 }; };
  db.deviceCommand.updateMany = async () => { cleanup.push('commands'); return { count: 1 }; };
  db.$transaction = async fn => fn(db);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const jwt = app.get(JwtService);
    const admin = jwt.sign({ sub: 'admin' });
    // A forged role claim cannot override the role read from the user record.
    const patient = jwt.sign({ sub: 'alice', role: 'ADMIN' });
    let checks = 0;
    async function check(path, status, token, method = 'GET', data) {
      const response = await fetch(base + path, {
        method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        ...(data ? { body: JSON.stringify(data) } : {}),
      });
      const body = await response.json();
      assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(body)}`);
      checks++; return body;
    }
    await check('/api/admin/devices', 401);
    await check('/api/admin/devices', 403, patient);
    const inventory = await check('/api/admin/devices', 200, admin);
    assert.deepEqual(inventory.map(d => d.id), ['owned', 'other', 'free']);
    assert.ok(inventory.every(d => !('api_key' in d)));
    assert.deepEqual((await check('/api/devices', 200, patient)).map(d => d.id), ['owned']);
    for (const id of ['owned', 'other', 'free']) {
      await check(`/api/devices/${id}/setup-label`, 403, patient);
      const label = await check(`/api/devices/${id}/setup-label`, 200, admin);
      assert.match(label.ssid, /^PillBox_[A-F0-9]{6}$/);
      assert.equal(label.api_key, undefined);
    }
    assert.equal(devices[0].user_id, 'alice');
    await check('/api/devices/other/setup-session', 403, admin, 'POST');
    await check('/api/admin/devices/other', 403, patient, 'PATCH', { name: 'No' });
    await check('/api/admin/devices/other', 400, admin, 'PATCH', { name: '   ' });
    await check('/api/admin/devices/other', 200, admin, 'PATCH', { name: ' Renamed ', user_id: 'admin' });
    assert.equal(devices[1].name, 'Renamed'); assert.equal(devices[1].user_id, 'bob');
    await check('/api/devices', 403, patient, 'POST', { name: 'New', mac_address: 'AA:BB:CC:DD:EE:04' });
    const created = await check('/api/devices', 201, admin, 'POST', { name: 'New', mac_address: 'aa:bb:cc:dd:ee:04' });
    assert.equal(created.mac_address, 'AA:BB:CC:DD:EE:04'); assert.equal(created.user_id, null); assert.ok(created.api_key);
    await check('/api/devices', 409, admin, 'POST', { name: 'Duplicate', mac_address: 'AA:BB:CC:DD:EE:04' });
    await check('/api/devices/other/pairing', 404, patient, 'DELETE'); assert.equal(cleanup.length, 0);
    await check('/api/devices/other/pairing', 200, admin, 'DELETE');
    assert.equal(devices[1].user_id, null);
    assert.deepEqual(cleanup, ['sessions', 'slots', 'medications', 'commands']);
    console.log(`PASS: ${checks} admin HTTP checks`);
  } finally { await app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
