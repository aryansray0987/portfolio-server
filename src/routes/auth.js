import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { HttpError } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// Dummy hash so failed lookups take the same time as real comparisons.
const DUMMY_HASH = bcrypt.hashSync('not-the-real-password', 12);

router.post('/login', loginLimiter, async (req, res) => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD_HASH, JWT_SECRET } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD_HASH || !JWT_SECRET) {
    throw new HttpError(500, 'Admin credentials are not configured on the server');
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const emailMatches = email === ADMIN_EMAIL.trim().toLowerCase();
  const passwordMatches = await bcrypt.compare(password, emailMatches ? ADMIN_PASSWORD_HASH : DUMMY_HASH);

  if (!emailMatches || !passwordMatches) throw new HttpError(401, 'Invalid email or password');

  const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { subject: email, expiresIn: '7d' });
  res.json({ token });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ email: req.admin.sub, role: req.admin.role });
});

export default router;
