import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const tenantCache = new Map();
const CACHE_TTL = 60_000;

export async function tenantResolver(req, res, next) {
  try {
    const slug = req.headers['x-tenant'] || req.body?.tenant || req.query?.tenant;
    if (!slug) return res.status(400).json({ error: 'Tenant required' });

    const cached = tenantCache.get(slug);
    if (cached && Date.now() - cached.at < CACHE_TTL) {
      req.tenant = cached.data;
      return next();
    }

    const tenant = await prisma.tenant.findUnique({
      where: { slug },
      include: {
        intents: { where: { isActive: true }, orderBy: { priority: 'desc' } },
        rules: { where: { isActive: true } },
      },
    });

    if (!tenant || !tenant.isActive) {
      return res.status(404).json({ error: 'Tenant not found' });
    }

    tenantCache.set(slug, { data: tenant, at: Date.now() });
    req.tenant = tenant;
    next();
  } catch (err) {
    console.error('[tenantResolver]', err);
    res.status(500).json({ error: 'Internal error' });
  }
}
