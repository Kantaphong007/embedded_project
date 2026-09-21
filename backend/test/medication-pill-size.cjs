require('ts-node/register');
require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ValidationPipe } = require('@nestjs/common');
const { CreateMedicationDto } = require('../src/modules/medications/dto/create-medication.dto');
const { MedicationsService } = require('../src/modules/medications/medications.service');
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = fields => pipe.transform({ name: 'Paracetamol', ...fields }, { type: 'body', metatype: CreateMedicationDto });

test('pill_size_mm is optional; empty strings clear it and all four size categories are preserved', async () => {
  assert.equal((await validate({})).pill_size_mm, undefined);
  for (const value of [null, '']) assert.equal((await validate({ pill_size_mm: value })).pill_size_mm, null);
  for (const value of [8, 13, 15, 25]) {
    assert.equal((await validate({ pill_size_mm: value })).pill_size_mm, value);
  }
});
test('other sizes, invalid types and out-of-range choices are rejected', async () => {
  for (const pill_size_mm of [0, -1, 12.5, 20, 26, NaN, Infinity, {}, [], '8', '500 mg', '   ']) await assert.rejects(validate({ pill_size_mm }), { status: 400 });
});
test('pill_size_mm survives create/read/edit, clears explicitly, and omitted updates preserve it', async () => {
  let saved;
  const db = {
    medication: {
      create: async ({ data }) => { saved = { id: 'med-1', ...data }; return { ...saved }; },
      findUnique: async () => ({ ...saved }),
      update: async ({ data }) => {
        Object.assign(saved, Object.fromEntries(Object.entries(data).filter(([,value]) => value !== undefined)));
        return { ...saved };
      },
    },
    schedule: { deleteMany: async () => ({ count: 0 }) },
  };
  const service = new MedicationsService(db), account = { id: 'owner', role: 'PATIENT' };
  const created = await service.create(await validate({ pill_size_mm: 25, amount_per_dose: 2 }), account);
  assert.equal(created.pill_size_mm, 25); assert.equal(created.amount_per_dose, 2);
  assert.equal((await service.findOne('med-1', account)).pill_size_mm, 25);
  await service.update('med-1', await validate({ pill_size_mm: 8 }), account);
  assert.equal(saved.pill_size_mm, 8); assert.equal(saved.amount_per_dose, 2);
  await service.update('med-1', await validate({ description: 'Edited' }), account);
  assert.equal(saved.pill_size_mm, 8);
  await service.update('med-1', await validate({ pill_size_mm: '' }), account);
  assert.equal(saved.pill_size_mm, null); assert.equal(saved.amount_per_dose, 2);
});
