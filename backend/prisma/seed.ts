import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Prisma Database Seeding with User & ESP32 Auth...');

  // 1. Create Default User (Patient/Caregiver)
  const hashedPassword = await bcrypt.hash('123456', 10);
  const user = await prisma.user.upsert({
    where: { email: 'patient@example.com' },
    update: {},
    create: {
      email: 'patient@example.com',
      password: hashedPassword,
      name: 'คุณสมชาย ใจดี',
      role: 'PATIENT',
    },
  });
  console.log(`✅ Created User: ${user.name} (${user.email})`);

  // 2. Create ESP32 IoT Device with Fixed API Key for testing
  const deviceApiKey = 'esp32_sec_key_246f28abc199';
  const device = await prisma.device.upsert({
    where: { mac_address: '24:6F:28:AB:C1:99' },
    update: { api_key: deviceApiKey, user_id: user.id },
    create: {
      mac_address: '24:6F:28:AB:C1:99',
      api_key: deviceApiKey,
      name: 'กล่องยาอัจฉริยะ ESP32 (หลัก)',
      status: 'ONLINE',
      user_id: user.id,
    },
  });
  console.log(`✅ Created Device: ${device.name} (API Key: ${device.api_key})`);

  // 3. Create Medications
  const med1 = await prisma.medication.create({
    data: {
      name: 'พาราเซตามอล (Paracetamol)',
      description: 'ยาบรรเทาปวด ลดไข้',
      amount_per_dose: 1.0,
      meal_timing: 'AFTER_MEAL',
      take_morning: true,
      take_noon: true,
      take_evening: true,
      take_bedtime: false,
      take_immediately_after: true,
      drink_plenty_water: true,
      take_as_needed: true,
      source: 'WEB',
      device_id: device.id,
      user_id: user.id,
      do_not_use_after: new Date('2027-12-31'),
      schedules: {
        create: [
          { scheduled_time: '08:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
          { scheduled_time: '12:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
          { scheduled_time: '18:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
        ],
      },
    },
  });

  const med2 = await prisma.medication.create({
    data: {
      name: 'อะม็อกซีซิลลิน (Amoxicillin)',
      description: 'ยาปฏิชีวนะ รักษาการติดเชื้อแบคทีเรีย',
      amount_per_dose: 2.0,
      meal_timing: 'BEFORE_MEAL',
      take_morning: true,
      take_evening: true,
      before_meal_30_60_min: true,
      take_until_finished: true,
      drink_plenty_water: true,
      rfid_code: 'RFID-AMX-8801',
      source: 'ESP32_DEVICE',
      device_id: device.id,
      user_id: user.id,
      do_not_use_after: new Date('2026-10-15'),
      schedules: {
        create: [
          { scheduled_time: '07:30', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
          { scheduled_time: '17:30', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
        ],
      },
    },
  });

  console.log(`✅ Created Medications: ${med1.name}, ${med2.name}`);

  // 4. Assign Medications to 3 Compartment Slots of Smart Pill Dispenser
  await prisma.compartment.upsert({
    where: { device_id_slot_number: { device_id: device.id, slot_number: 1 } },
    update: { medication_id: med1.id },
    create: { device_id: device.id, slot_number: 1, medication_id: med1.id },
  });

  await prisma.compartment.upsert({
    where: { device_id_slot_number: { device_id: device.id, slot_number: 2 } },
    update: { medication_id: med2.id },
    create: { device_id: device.id, slot_number: 2, medication_id: med2.id },
  });

  await prisma.compartment.upsert({
    where: { device_id_slot_number: { device_id: device.id, slot_number: 3 } },
    update: { medication_id: null },
    create: { device_id: device.id, slot_number: 3, medication_id: null },
  });

  console.log(`✅ Assigned Compartment Slots: Slot 1 -> ${med1.name}, Slot 2 -> ${med2.name}, Slot 3 -> Empty`);

  // 5. Sample Intake Logs
  const now = new Date();
  await prisma.intakeLog.createMany({
    data: [
      {
        device_id: device.id,
        medication_id: med1.id,
        status: 'DISPENSED',
        timestamp: new Date(now.getTime() - 4 * 3600 * 1000),
      },
      {
        device_id: device.id,
        medication_id: med2.id,
        status: 'DISPENSED',
        timestamp: new Date(now.getTime() - 8 * 3600 * 1000),
      },
    ],
  });

  console.log('🎉 Database seeding with Auth finished successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
