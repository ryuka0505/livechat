import express from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireSuper } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../services/auth.js';
import { seedDefaultIntents } from '../data/default-intents.js';

const router = express.Router();
const prisma = new PrismaClient();

router.use(requireAuth, requireSuper);

// ============ TENANTS ============
router.get('/tenants', async (req, res) => {
  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { sessions: true, intents: true, users: true } },
    },
  });
  res.json(tenants);
});

router.get('/tenants/:id', async (req, res) => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: req.params.id },
    include: {
      intents: { orderBy: { priority: 'desc' } },
      rules: true,
      users: { select: { id: true, email: true, name: true, role: true, isActive: true, lastLoginAt: true } },
    },
  });
  if (!tenant) return res.status(404).json({ error: 'Not found' });
  res.json(tenant);
});

router.post('/tenants', async (req, res) => {
  try {
    const { slug, name, greeting, themeColor } = req.body;
    if (!slug || !name) {
      return res.status(400).json({ error: 'Slug & name required' });
    }

    const tenant = await prisma.tenant.create({
      data: {
        slug,
        name,
        greeting: greeting || `Halo! 👋 Selamat datang di ${name}.`,
        themeColor: themeColor || '#2563eb',
        botName: 'Customer Service',
        botRole: 'CS',
        botStatus: 'Online',
        headerTitle: 'Customer Service',
        labelUsername: 'User',
      },
    });

    // Auto-create default handover rules
    await prisma.handoverRule.createMany({
      data: [
        {
          tenantId: tenant.id,
          ruleType: 'explicit_request',
          config: { keywords: ['admin', 'cs', 'manusia', 'customer service'] },
        },
        {
          tenantId: tenant.id,
          ruleType: 'keyword',
          config: { keywords: ['tipu', 'penipuan', 'scam', 'hilang', 'komplain'] },
        },
        {
          tenantId: tenant.id,
          ruleType: 'failed_count',
          config: { threshold: 5 },
        },
      ],
    });

    // Auto-seed default intents (add-only)
    const seedResult = await seedDefaultIntents(prisma, tenant.id);

    res.json({
      ...tenant,
      _seeded: {
        intentsAdded: seedResult.added,
        intentsSkipped: seedResult.skipped,
      },
    });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Slug sudah dipakai' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.put('/tenants/:id', async (req, res) => {
  try {
    const { slug, name, greeting, themeColor, waNumber, tgChatId, isActive } = req.body;
    const tenant = await prisma.tenant.update({
      where: { id: req.params.id },
      data: { slug, name, greeting, themeColor, waNumber, tgChatId, isActive },
    });
    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.delete('/tenants/:id', async (req, res) => {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { sessions: true, users: true } } },
    });
    if (!tenant) return res.status(404).json({ error: 'Not found' });

    await prisma.tenant.delete({ where: { id: req.params.id } });
    res.json({ ok: true, deleted: tenant._count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// ============ USERS ============
router.get('/users', async (req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true, email: true, name: true, role: true,
      tenantId: true, isActive: true, lastLoginAt: true, createdAt: true,
      passwordHash: true,
      tenant: { select: { slug: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Tandai punya password atau tidak, jangan kirim hash
  const result = users.map(u => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    tenantId: u.tenantId,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    tenant: u.tenant,
    hasPassword: !!u.passwordHash,
  }));

  res.json(result);
});

router.post('/users', async (req, res) => {
  try {
    const { email, password, name, role, tenantId } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, name required' });
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: role || 'tenant_admin',
        tenantId: tenantId || null,
      },
      select: { id: true, email: true, name: true, role: true, tenantId: true },
    });

    res.json(user);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Email sudah dipakai' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// HAPUS USER
router.delete('/users/:id', async (req, res) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'Tidak bisa hapus akun sendiri' });
    }

    if (target.role === 'super') {
      return res.status(400).json({ error: 'Super user tidak bisa dihapus' });
    }

    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// RESET PASSWORD USER
router.post('/users/:id/reset-password', async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter' });
    }

    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.role === 'super' && target.id !== req.user.id) {
      return res.status(403).json({ error: 'Tidak bisa reset password super user lain' });
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: req.params.id },
      data: { passwordHash },
    });

    res.json({ ok: true, message: 'Password berhasil direset' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// GANTI PASSWORD SENDIRI
router.post('/change-own-password', async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old & new password required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const valid = await verifyPassword(oldPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Password lama salah' });
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash },
    });

    res.json({ ok: true, message: 'Password berhasil diganti' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// UPDATE USER
router.put('/users/:id', async (req, res) => {
  try {
    const { name, role, tenantId, isActive } = req.body;

    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.role === 'super' && target.id !== req.user.id && role && role !== 'super') {
      return res.status(403).json({ error: 'Tidak bisa ubah role super user lain' });
    }

    const data = {};
    if (name !== undefined) data.name = name;
    if (role !== undefined) data.role = role;
    if (tenantId !== undefined) data.tenantId = tenantId || null;
    if (isActive !== undefined) data.isActive = isActive;

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, email: true, name: true, role: true, tenantId: true, isActive: true },
    });

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  }
});

export default router;
