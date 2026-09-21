import { PrismaClient } from '@prisma/client';
import { isEmail } from 'class-validator';
import * as bcrypt from 'bcrypt';

// Run explicitly on the server; public registration always creates PATIENT accounts.
export async function createAdmin(prisma: PrismaClient, env: NodeJS.ProcessEnv) {
  const email = env.ADMIN_EMAIL?.trim();
  const password = env.ADMIN_PASSWORD;
  const name = env.ADMIN_NAME?.trim() || 'ผู้ดูแลระบบ';
  if (!email || !isEmail(email) || !password || password.length < 12) {
    throw new Error('ตั้ง ADMIN_EMAIL และ ADMIN_PASSWORD (อย่างน้อย 12 ตัวอักษร) ก่อนสร้างบัญชี');
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'ADMIN') throw new Error('อีเมลนี้เป็นบัญชีผู้ใช้ทั่วไปแล้ว กรุณาใช้อีเมลแยกสำหรับผู้ดูแลระบบ');
    return { email: existing.email, created: false };
  }
  const user = await prisma.user.create({ data: { email, name, password: await bcrypt.hash(password, 12), role: 'ADMIN' } });
  return { email: user.email, created: true };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  createAdmin(prisma, process.env)
    .then(result => console.log(`${result.created ? 'สร้างบัญชี ADMIN แล้ว' : 'มีบัญชี ADMIN นี้แล้ว (รหัสผ่านเดิม)'}: ${result.email}`))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
