import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** ค่า default สำหรับ dev เท่านั้น ค่าเหล่านี้อยู่ใน git จึงถือว่าเป็นค่าสาธารณะ */
const DEV_PASSWORD = '123456';
const DEV_API_KEY = 'esp32_sec_key_246f28abc199';

/**
 * บน production ต้องรับค่าจาก env เท่านั้น
 * ถ้าไม่ส่งมา จะสุ่มให้และพิมพ์ออกหน้าจอครั้งเดียว ไม่ตกไปใช้ค่าที่อยู่ใน git
 */
function readSecret(envName: string, devFallback: string, label: string): string {
  const fromEnv = process.env[envName];
  if (fromEnv) return fromEnv;

  if (!IS_PRODUCTION) return devFallback;

  const generated = randomBytes(24).toString('base64url');
  console.log(`🔐 ไม่ได้ตั้ง ${envName} จึงสุ่ม${label}ให้: ${generated}`);
  console.log('   บันทึกค่านี้ไว้เดี๋ยวนี้ ระบบจะไม่แสดงให้อีก');
  return generated;
}

async function main() {
  console.log('🌱 Starting Prisma Database Seeding with User & ESP32 Auth...');

  if (IS_PRODUCTION) {
    console.log('⚠️  กำลัง seed บน production: จะมีข้อมูลยาตัวอย่างถูกสร้างขึ้นด้วย');
  }

  // 1. Create Default User (Patient/Caregiver)
  const email = process.env.SEED_USER_EMAIL || 'patient@example.com';
  const password = readSecret('SEED_USER_PASSWORD', DEV_PASSWORD, 'รหัสผ่านผู้ใช้');
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password: hashedPassword,
      name: process.env.SEED_USER_NAME || 'คุณสมชาย ใจดี',
      role: 'PATIENT',
    },
  });
  console.log(`✅ Created User: ${user.name} (${user.email})`);

  // 2. Create ESP32 IoT Device
  //    API Key นี้คือสิ่งเดียวที่กั้นไม่ให้คนอื่นสั่งจ่ายยาหรือปลอมประวัติ
  //    ค่า default อยู่ใน git จึงห้ามใช้บนเครื่องที่เปิดออกอินเทอร์เน็ต
  const deviceApiKey = readSecret('SEED_DEVICE_API_KEY', DEV_API_KEY, 'API Key ของอุปกรณ์');
  const macAddress = process.env.SEED_DEVICE_MAC || '24:6F:28:AB:C1:99';
  const device = await prisma.device.upsert({
    where: { mac_address: macAddress },
    update: { api_key: deviceApiKey, user_id: user.id },
    create: {
      mac_address: macAddress,
      api_key: deviceApiKey,
      name: 'กล่องยาอัจฉริยะ ESP32 (หลัก)',
      status: 'OFFLINE',
      user_id: user.id,
    },
  });
  console.log(`✅ Created Device: ${device.name}`);
  console.log(`   MAC: ${device.mac_address}`);
  console.log(`   API Key (ใส่ใน secrets.h ของ ESP32): ${device.api_key}`);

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
