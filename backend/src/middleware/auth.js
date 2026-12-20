import { verifyToken } from '../services/auth.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = header.slice(7);
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.user = payload;
  next();
}

export function requireSuper(req, res, next) {
  if (req.user?.role !== 'super') {
    return res.status(403).json({ error: 'Super user only' });
  }
  next();
}

export function requireTenant(req, res, next) {
  if (req.user?.role === 'super') {
    const tenantId = req.query.tenantId || req.body.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId required for super user' });
    }
    req.tenantId = tenantId;
    return next();
  }

  if (!req.user?.tenantId) {
    return res.status(403).json({ error: 'Tenant only' });
  }

  req.tenantId = req.user.tenantId;
  next();
}
