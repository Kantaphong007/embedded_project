require('ts-node/register');
require('reflect-metadata');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ValidationPipe } = require('@nestjs/common');
const { CreateMedicationDto } = require('../src/modules/medications/dto/create-medication.dto');

const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = (amount) => pipe.transform(
  { name: 'Paracetamol', amount_per_dose: amount },
  { type: 'body', metatype: CreateMedicationDto },
);

test('medication dose accepts positive integers', async () => {
  for (const amount of [1, 2, 10]) {
    const dto = await validate(amount);
    assert.equal(dto.amount_per_dose, amount);
  }
});

test('medication dose rejects fractions, zero, negatives and non-numeric values', async () => {
  for (const amount of [0.5, 1.5, 0, -1, '2', '', 'invalid']) {
    await assert.rejects(validate(amount), { status: 400 });
  }
});

test('omitted dose remains optional for callers using the service default', async () => {
  const dto = await validate(undefined);
  assert.equal(dto.amount_per_dose, undefined);
});
