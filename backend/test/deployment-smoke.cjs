// Exercise production HTTP authentication without a live database.
process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'deployment-smoke-test-secret-not-for-real-use';
require('reflect-metadata');
const assert = require('node:assert/strict');
const { NestFactory } = require('@nestjs/core');
const { JwtService } = require('@nestjs/jwt');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/src/app.module');
const { PrismaService } = require('../dist/src/prisma/prisma.service');
const { DeviceSetupService } = require('../dist/src/modules/device-setup/device-setup.service');

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const db = app.get(PrismaService);
  db.$connect = async () => {};
  db.$disconnect = async () => {};
  db.user.findUnique = async ({ where }) => where.id === 'owner' ? { id: 'owner', email: 'owner@example.test', role: 'PATIENT' } : null;
  db.user.create = async ({ data }) => { assert.equal(data.role, 'PATIENT'); return { id: 'visitor', ...data }; };
  db.device.findUnique = async ({ where }) => where.api_key === 'test-device-key' || where.id === 'device-1' ? { id: 'device-1', user_id: 'owner' } : null;
  db.device.findFirst = async ({ where }) => where.api_key === 'test-device-key' ? { id: 'device-1' } : null;
  db.medication.findFirst = async () => ({ id: 'med-1' });
  db.intakeLog.findMany = async () => [];
  db.intakeLog.create = async ({ data }) => ({ id: 'log-1', ...data });
  db.$queryRaw = async () => { throw new Error('private database details'); };
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    let checks = 0;
    async function check(path, status, options = {}) {
      const response = await fetch(base + path, options);
      assert.equal(response.status, status, `${options.method || 'GET'} ${path}`);
      checks++;
      return response.json();
    }
    await check('/api/intake-logs', 401);
    await check('/api/intake-logs/today-summary', 401);
    await check('/api/intake-logs/test', 401, { method: 'PUT' });
    await check('/api/intake-logs', 401, { method: 'POST' });
    await check('/api/medications/device-sync', 401, { method: 'POST' });
    await check('/api/device/sync', 401);
    await check('/api/devices/device-1/setup', 401);
    await check('/api/devices/device-1/setup-label', 401);
    await check('/api/devices/device-1/setup-session', 401, { method: 'POST' });
    await check('/api/devices/device-1/pairing', 401, { method: 'DELETE' });
    await check('/api/device/setup/complete', 401, { method: 'POST' });
    await check('/api/intake-logs', 401, { headers: { authorization: 'Bearer invalid' } });
    await check('/api/intake-logs', 401, { method: 'POST', headers: { 'x-api-key': 'invalid' } });
    await check('/api/auth/register', 201, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'visitor@example.test', password: 'valid-password', name: 'Visitor', role: 'ADMIN' }),
    });
    const token = app.get(JwtService).sign({ sub: 'owner' });
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    await check('/api/intake-logs', 200, { headers });
    const body = JSON.stringify({ device_id: 'device-1', medication_id: 'med-1', status: 'DISPENSED' });
    db.device.findFirst = async ({ where }) => where.api_key && where.api_key !== 'test-device-key' ? null : { id: 'device-1' };
    await check('/api/intake-logs', 401, { method: 'POST', headers, body });
    await check('/api/intake-logs', 201, {
      method: 'POST', headers: { 'x-api-key': 'test-device-key', 'content-type': 'application/json' }, body,
    });
    const setup = app.get(DeviceSetupService);
    setup.info = async (id, userId) => { assert.equal(id, 'device-1'); assert.equal(userId, 'owner'); return { id }; };
    setup.issue = async (id, userId) => { assert.equal(userId, 'owner'); return { session_id: 'session-1' }; };
    setup.complete = async (deviceId, tokenValue) => { assert.equal(deviceId, 'device-1'); assert.equal(tokenValue, '0123456789ABCDEF0123'); return { ok: true }; };
    db.device.findUnique = async ({ where }) => where.api_key === 'test-device-key' ? { id: 'device-1' } : null;
    await check('/api/devices/device-1/setup', 200, { headers });
    await check('/api/devices/device-1/setup-session', 201, { method: 'POST', headers });
    await check('/api/device/setup/complete', 401, { method: 'POST', headers, body: JSON.stringify({ token: '0123456789ABCDEF0123' }) });
    const hardwareHeaders = { 'x-api-key': 'test-device-key', 'content-type': 'application/json' };
    await check('/api/device/setup/complete', 400, { method: 'POST', headers: hardwareHeaders, body: JSON.stringify({ token: 'bad' }) });
    await check('/api/device/setup/complete', 200, { method: 'POST', headers: hardwareHeaders, body: JSON.stringify({ token: '0123456789ABCDEF0123' }) });
    const health = await check('/api/health', 503);
    assert.equal(health.database, 'down');
    assert.ok(!JSON.stringify(health).includes('private database details'));
    console.log(`PASS: ${checks} production HTTP checks`);
  } finally {
    await app.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
