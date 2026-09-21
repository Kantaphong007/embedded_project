require('ts-node/register'); require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { DeviceSetupService, setupAccess } = require('../src/modules/device-setup/device-setup.service');
const { DeviceOwnerGuard } = require('../src/modules/devices/device-owner.guard');
function fixture() {
  let state = { device: { id: 'd1', name: 'Test box', mac_address: 'AA:BB:CC:DD:EE:FF', api_key: 'test-only-key', user_id: null, status: 'OFFLINE', last_seen_at: null }, sessions: [], slots: [{ is_active: true }], commands: [{ status: 'SENT' }] };
  const matches = (s, w) => ['id','token_hash','device_id','user_id'].every(k => !w[k] || s[k] === w[k]);
  const db = {
    device: {
      findFirst: async ({ where }) => where.mac_address.equals.toUpperCase() === state.device.mac_address ? structuredClone(state.device) : null,
      findUnique: async ({ where }) => where.id === state.device.id ? structuredClone(state.device) : null,
      updateMany: async ({ where, data }) => {
        const allowed = where.OR ? where.OR.some(r => r.user_id === state.device.user_id) : !('user_id' in where) || where.user_id === state.device.user_id;
        if (where.id !== state.device.id || !allowed) return { count: 0 };
        Object.assign(state.device, data); return { count: 1 };
      },
    },
    deviceSetupSession: {
      findUnique: async ({ where }) => structuredClone(state.sessions.find(s => matches(s, where)) || null),
      findFirst: async ({ where }) => { const s = state.sessions.find(s => matches(s, where)); return s ? { ...structuredClone(s), device: structuredClone(state.device) } : null; },
      create: async ({ data }) => { const s = { id: `session-${state.sessions.length+1}`, consumed_at: null, ...data }; state.sessions.push(s); return structuredClone(s); },
      updateMany: async ({ where, data }) => { const s = state.sessions.find(s => matches(s, where) && !s.consumed_at && s.expires_at > where.expires_at.gt); if (!s) return { count: 0 }; Object.assign(s, data); return { count: 1 }; },
      deleteMany: async ({ where }) => { state.sessions = state.sessions.filter(s => !matches(s, where) || (where.OR && s.user_id !== where.OR[1].user_id && s.expires_at >= where.OR[0].expires_at.lt)); },
    },
    medication: { updateMany: async () => ({ count: 0 }) },
    compartment: { upsert: async () => ({}), updateMany: async ({ data }) => state.slots.forEach(s => Object.assign(s, data)) },
    deviceCommand: { updateMany: async ({ data }) => state.commands.forEach(c => Object.assign(c, data)) },
    $transaction: async fn => { const old = structuredClone(state); try { return await fn(db); } catch(e) { state = old; throw e; } },
  };
  return { service: new DeviceSetupService(db), state: () => state, db };
}
test('token is hashed, device-bound, expiring, retryable; success waits for a later hardware sync', async () => {
  const f=fixture(), t=await f.service.issue('d1','owner');
  assert.match(t.token,/^[A-F0-9]{20}$/); assert.ok(Date.parse(t.expires_at)>Date.now());
  assert.equal(f.state().sessions[0].token_hash,createHash('sha256').update(t.token).digest('hex'));
  assert.equal(f.state().sessions[0].token,undefined);
  await f.service.complete('d1',t.token.toLowerCase()); await f.service.complete('d1',t.token);
  assert.equal(f.state().device.user_id,'owner');
  assert.equal((await f.service.sessionStatus('d1','owner',t.session_id)).completed,false);
  f.state().device.last_seen_at=new Date(Date.now()+1000);
  assert.equal((await f.service.sessionStatus('d1','owner',t.session_id)).completed,true);
});
test('wrong hardware, expired token and another owner are rejected', async () => {
  const f=fixture(), t=await f.service.issue('d1','owner');
  await assert.rejects(f.service.complete('different',t.token),{status:403});
  f.state().sessions[0].expires_at=new Date(0);
  await assert.rejects(f.service.complete('d1',t.token),{status:403});
  assert.equal(f.state().device.user_id,null);
  f.state().device.user_id='other';
  await assert.rejects(f.service.issue('d1','owner'),{status:403});
  assert.equal((await f.service.label('d1','owner','ADMIN')).id, 'd1');
  assert.equal(f.state().device.user_id, 'other');
});
test('issued tickets cannot claim the same hardware for two accounts', async () => {
  const f=fixture(), first=await f.service.issue('d1','first'), second=await f.service.issue('d1','second');
  await f.service.complete('d1',first.token);
  await assert.rejects(f.service.complete('d1',second.token),{status:409});
  assert.equal(f.state().device.user_id,'first');
});
test('unpair requires ownership, closes pending commands and revokes consumed tickets', async () => {
  const f=fixture(), t=await f.service.issue('d1','owner'); await f.service.complete('d1',t.token);
  await assert.rejects(f.service.unpair('d1','other'),{status:404});
  await f.service.unpair('d1','owner');
  assert.equal(f.state().device.user_id,null); assert.equal(f.state().commands[0].status,'EXPIRED'); assert.equal(f.state().slots[0].is_active,false);
  await assert.rejects(f.service.complete('d1',t.token),{status:403});
});
test('a session revoked while waiting for the device lock cannot re-pair', async () => {
  const f=fixture(), t=await f.service.issue('d1','owner'), update=f.db.device.updateMany;
  f.db.device.updateMany=async args=>{ f.state().sessions=[]; return update(args); };
  await assert.rejects(f.service.complete('d1',t.token),{status:403}); assert.equal(f.state().device.user_id,null);
});
test('label has a derived AP password but no hardware key; all printing requires admin', async () => {
  const f=fixture(); await assert.rejects(f.service.label('d1','owner','PATIENT'),{status:403});
  const label=await f.service.label('d1','owner','ADMIN');
  assert.equal(label.setup_path,'/setup/AA:BB:CC:DD:EE:FF'); assert.match(label.ssid,/^PillBox_[A-F0-9]{6}$/); assert.match(label.password,/^[a-f0-9]{16}$/);
  assert.ok(!JSON.stringify(label).includes(f.state().device.api_key)); assert.equal((await f.service.info('d1','owner')).password,undefined);
  assert.notDeepEqual(setupAccess('key-A'),setupAccess('key-B'));
});
test('hardware control guard scopes lookup to logged-in owner', async () => {
  let where; const guard=new DeviceOwnerGuard({device:{findFirst:async args=>{where=args.where;return null;}}});
  await assert.rejects(guard.canActivate({switchToHttp:()=>({getRequest:()=>({user:{id:'owner'},params:{deviceId:'d1'}})})}),{status:404});
  assert.equal(where.user_id,'owner');
});

test('MAC QR resolves case-insensitively and stores canonical device IDs throughout setup', async () => {
  const f = fixture();
  assert.equal((await f.service.info('aa:bb:cc:dd:ee:ff', 'owner')).id, 'd1');
  const t = await f.service.issue('aa:bb:cc:dd:ee:ff', 'owner');
  assert.equal(f.state().sessions[0].device_id, 'd1');
  await f.service.complete('d1', t.token);
  f.state().device.last_seen_at = new Date(Date.now() + 1000);
  assert.equal((await f.service.sessionStatus('AA:BB:CC:DD:EE:FF', 'owner', t.session_id)).completed, true);
  await assert.rejects(f.service.info('AA:BB:CC:DD:EE:FF', 'other'), { status: 403 });
  await assert.rejects(f.service.info('AA:BB:CC:DD:EE:00', 'owner'), { status: 404 });
  await assert.rejects(f.service.info('not-a-device', 'owner'), { status: 404 });
});

test('owners cannot print labels; admins can print paired and unpaired labels without claiming', async () => {
  const f = fixture();
  f.state().device.user_id = 'owner';
  await assert.rejects(f.service.label('d1', 'owner', 'PATIENT'), { status: 403 });
  await assert.rejects(f.service.label('d1', 'other', 'PATIENT'), { status: 403 });
  const label = await f.service.label('aa:bb:cc:dd:ee:ff', 'admin', 'ADMIN');
  assert.equal(label.id, 'd1');
  assert.equal(f.state().device.user_id, 'owner');
  await assert.rejects(f.service.issue('d1', 'admin'), { status: 403 });
  await assert.rejects(f.service.label('missing', 'admin', 'ADMIN'), { status: 404 });
});
test('admin can unpair any owner and revoke sessions, assignments and pending commands', async () => {
  const f = fixture(), ticket = await f.service.issue('d1', 'owner');
  await f.service.complete('d1', ticket.token);
  await f.service.unpair('d1', 'admin', 'ADMIN');
  assert.equal(f.state().device.user_id, null);
  assert.equal(f.state().slots[0].is_active, false);
  assert.equal(f.state().slots[0].medication_id, null);
  assert.equal(f.state().commands[0].status, 'EXPIRED');
  assert.equal(f.state().sessions.length, 0);
  await assert.rejects(f.service.complete('d1', ticket.token), { status: 403 });
});
test('setup label uses the exact firmware HMAC bytes and SSID prefix', () => {
  const digest = require('node:crypto').createHmac('sha256', 'fixture-key').update('pillbox-setup-ap-v1').digest();
  assert.deepEqual(setupAccess('fixture-key'), {
    ssid: 'PillBox_' + digest.subarray(0, 3).toString('hex').toUpperCase(),
    password: digest.subarray(3, 11).toString('hex'),
  });
});
