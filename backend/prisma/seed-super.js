import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
async function main() {
  const email = 'admin@akunmain.com';
  const password = process.env.SUPER_PASSWORD;
  const hash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash: hash },
    create: { email, passwordHash: hash, name: 'Super Admin', role: 'super' },
  });
  console.log('✅ Super user:', email);
}
main().finally(() => prisma.$disconnect());
