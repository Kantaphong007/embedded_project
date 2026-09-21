// Run inside the backend container with OWNER_EMAIL and OWNER_PASSWORD supplied via env.
// Creates an empty workspace: no example medication schedules or hardware commands.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password || password.length < 20) throw new Error('Owner credentials are required');
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('Owner account already exists; password unchanged');
    return;
  }
  await prisma.user.create({ data: { email, password: await bcrypt.hash(password, 12), name: 'ผู้ดูแลกล่องยา', role: 'ADMIN' } });
  console.log('Owner account created; workspace is empty');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
