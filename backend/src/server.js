import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import chatRoute from './routes/chat.js';
import authRoute from './routes/auth.js';
import superRoute from './routes/super.js';
import tenantRoute from './routes/tenant.js';

const app = express();

app.use(cors({ origin: env.corsOrigins }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_, res) => {
  res.json({
    ok: true,
    service: 'livechat-backend',
    env: env.nodeEnv,
    ts: Date.now(),
  });
});

app.use('/api/chat', chatRoute);
app.use('/api/auth', authRoute);
app.use('/api/super', superRoute);
app.use('/api/tenant', tenantRoute);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal error' });
});

app.listen(env.port, '127.0.0.1', () => {
  console.log(`🚀 Livechat backend running on port ${env.port}`);
});
