import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { supabase } from '../lib/supabase.js';
import { HttpError, unwrap } from '../lib/http.js';

const router = Router();

const ordered = (table) =>
  supabase.from(table).select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true });

// Everything the public site needs, in one request.
router.get('/portfolio', async (_req, res) => {
  const [profile, projects, skills, experience, education, certifications] = await Promise.all([
    supabase.from('profile').select('*').eq('id', 1).maybeSingle(),
    ordered('projects'),
    ordered('skills'),
    ordered('experience'),
    ordered('education'),
    ordered('certifications'),
  ]);

  res.set('Cache-Control', 'public, max-age=60');
  res.json({
    profile: unwrap(profile),
    projects: unwrap(projects),
    skills: unwrap(skills),
    experience: unwrap(experience),
    education: unwrap(education),
    certifications: unwrap(certifications),
  });
});

router.get('/projects/:slug', async (req, res) => {
  const project = unwrap(await supabase.from('projects').select('*').eq('slug', req.params.slug).maybeSingle());
  if (!project) throw new HttpError(404, 'Project not found');
  res.json(project);
});

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many messages. Please try again later.' },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/contact', contactLimiter, async (req, res) => {
  const { name = '', email = '', message = '', website = '' } = req.body || {};

  // Honeypot: real users never see or fill the "website" field.
  if (website) return res.status(201).json({ ok: true });

  const clean = { name: String(name).trim(), email: String(email).trim(), message: String(message).trim() };
  if (!clean.name || clean.name.length > 100) throw new HttpError(400, 'Please enter your name');
  if (!EMAIL_RE.test(clean.email) || clean.email.length > 200) throw new HttpError(400, 'Please enter a valid email');
  if (!clean.message || clean.message.length > 5000) throw new HttpError(400, 'Message must be 1–5000 characters');

  unwrap(await supabase.from('messages').insert(clean));
  res.status(201).json({ ok: true });
});

export default router;
