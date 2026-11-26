import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { supabase } from './lib/supabase.js';
import { HttpError } from './lib/http.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.set('trust proxy', 1); // Render sits behind a proxy; needed for rate limiting by IP
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // No origin = curl / server-to-server / same-origin. Unknown origins get no CORS headers.
      cb(null, !origin || allowedOrigins.includes(origin));
    },
  }),
);
app.use(express.json({ limit: '1mb' }));

// Health check. Touches the DB so an external pinger also keeps Supabase from pausing.
app.get('/api/health', async (_req, res) => {
  const { error } = await supabase.from('profile').select('id').limit(1);
  if (error) return res.status(503).json({ ok: false, error: 'Database unreachable' });
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Express 5 forwards async errors here automatically.
app.use((err, _req, res, _next) => {
  let status = err.status || err.statusCode || 500;
  if (err.name === 'MulterError') status = 400;
  if (status >= 500) console.error(err);
  const safe = err instanceof HttpError || status < 500;
  res.status(status).json({ error: safe ? err.message : 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
