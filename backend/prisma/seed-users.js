import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('👤 Seeding users...');

  // ==========================================
  // 1. SUPER ADMIN
  // ==========================================
  const superEmail = 'admin@domain.com';
  const superPassword = 'SuperAdmin2024!';
  const superHash = await bcrypt.hash(superPassword, 10);

  const superUser = await prisma.user.upsert({
    where: { email: superEmail },
    update: {},
    create: {
      email: superEmail,
      passwordHash: superHash,
      name: 'Super Admin',
      role: 'super',
      tenantId: null,
    },
  });

  console.log('✅ Super user:', superUser.email);
  console.log('   Password:', superPassword);

  // ==========================================
  // 2. ADMIN TENANT
  // ==========================================
  // Pastikan slug ini SAMA dengan slug yang kamu buat di seed.js
  const tenant = await prisma.tenant.findUnique({ where: { slug: 'toko1' } });
  
  if (tenant) {
    const tenantEmail = 'admin@toko1.com';
    const tenantPassword = 'Tenant2024!';
    const tenantHash = await bcrypt.hash(tenantPassword, 10);

    const tenantUser = await prisma.user.upsert({
      where: { email: tenantEmail },
      update: {},
      create: {
        email: tenantEmail,
        passwordHash: tenantHash,
        name: 'Admin Toko',
        role: 'tenant_admin',
        tenantId: tenant.id,
      },
    });

    console.log('✅ Tenant admin:', tenantUser.email);
    console.log('   Password:', tenantPassword);
  } else {
    console.log('⚠️ Tenant dengan slug "toko1" tidak ditemukan.');
    console.log('   Pastikan kamu sudah menjalankan "node prisma/seed.js" terlebih dahulu.');
  }

  console.log('🎉 Seed users selesai!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());