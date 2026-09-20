require('ts-node/register');
require('reflect-metadata');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ValidationPipe } = require('@nestjs/common');
const { CreateMedicationDto } = require('../src/modules/medications/dto/create-medication.dto');
const { MedicationsService } = require('../src/modules/medications/medications.service');

const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = (fields) => pipe.transform(
  { name: 'Paracetamol', ...fields },
  { type: 'body', metatype: CreateMedicationDto },
);

test('expiry can be omitted, null, or an empty date input', async () => {
  for (const fields of [{}, { do_not_use_after: null }, { do_not_use_after: '' }]) {
    const dto = await validate(fields);
    assert.ok(dto.do_not_use_after == null);
  }
});

test('valid expiry dates are preserved and invalid dates are rejected', async () => {
  const dto = await validate({ do_not_use_after: '2027-12-31' });
  assert.equal(dto.do_not_use_after, '2027-12-31');
  await assert.rejects(validate({ do_not_use_after: 'not-a-date' }), { status: 400 });
});

test('blank expiry creates without a date and clears an existing date on update', async () => {
  const writes = [];
  const prisma = {
    medication: {
      findUnique: async () => ({ id: 'med-1', do_not_use_after: new Date('2027-12-31') }),
      create: async ({ data }) => { writes.push(data); return data; },
      update: async ({ data }) => { writes.push(data); return data; },
    },
    schedule: { deleteMany: async () => ({ count: 0 }) },
  };
  const service = new MedicationsService(prisma);
  const dto = await validate({ do_not_use_after: '' });
  await service.create(dto, { id: "owner", role: "PATIENT" });
  await service.update('med-1', dto, { id: 'owner', role: 'PATIENT' });
  assert.equal(writes.length, 2);
  for (const data of writes) assert.equal(data.do_not_use_after, null);
});
