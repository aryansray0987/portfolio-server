import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import { supabase, BUCKET } from '../lib/supabase.js';
import { HttpError, parseId, unwrap } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { collections, profileConfig, clean } from '../config/collections.js';

const router = Router();
router.use(requireAuth);

/* ---------- Dashboard stats ---------- */

router.get('/stats', async (_req, res) => {
  const count = (table, filter) => {
    let q = supabase.from(table).select('*', { count: 'exact', head: true });
    if (filter) q = filter(q);
    return q;
  };
  const tables = [...Object.keys(collections), 'messages'];
  const results = await Promise.all([...tables.map((t) => count(t)), count('messages', (q) => q.eq('read', false))]);

  const stats = {};
  tables.forEach((t, i) => {
    if (results[i].error) throw new HttpError(500, results[i].error.message);
    stats[t] = results[i].count ?? 0;
  });
  stats.unread = results.at(-1).count ?? 0;
  res.json(stats);
});

/* ---------- Profile (single row, id = 1) ---------- */

router.get('/profile', async (_req, res) => {
  res.json(unwrap(await supabase.from('profile').select('*').eq('id', 1).single()));
});

router.put('/profile', async (req, res) => {
  const data = { ...clean(req.body, profileConfig), updated_at: new Date().toISOString() };
  res.json(unwrap(await supabase.from('profile').update(data).eq('id', 1).select().single()));
});

/* ---------- File upload -> Supabase Storage ---------- */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const ok = file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf';
    cb(ok ? null : new HttpError(400, 'Only images and PDF files are allowed'), ok);
  },
});

const FOLDERS = ['projects', 'profile', 'resume', 'certifications', 'misc'];

router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No file uploaded');
  const folder = FOLDERS.includes(req.body.folder) ? req.body.folder : 'misc';

  let buffer = req.file.buffer;
  let contentType = req.file.mimetype;
  let ext = 'pdf';

  if (contentType !== 'application/pdf') {
    // Compress every image to WebP (max 1600px) to stay well inside the free storage tier.
    buffer = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    contentType = 'image/webp';
    ext = 'webp';
  }

  const path = `${folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new HttpError(500, `Upload failed: ${error.message}`);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  res.status(201).json({ url: data.publicUrl, path, size: buffer.length });
});

/* ---------- Contact messages ---------- */

router.get('/messages', async (_req, res) => {
  res.json(unwrap(await supabase.from('messages').select('*').order('created_at', { ascending: false })));
});

router.patch('/messages/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const read = Boolean(req.body?.read);
  res.json(unwrap(await supabase.from('messages').update({ read }).eq('id', id).select().single()));
});

router.delete('/messages/:id', async (req, res) => {
  const id = parseId(req.params.id);
  unwrap(await supabase.from('messages').delete().eq('id', id));
  res.status(204).end();
});

/* ---------- Generic CRUD for every collection ---------- */

for (const [table, cfg] of Object.entries(collections)) {
  const base = `/${table}`;

  router.get(base, async (_req, res) => {
    res.json(
      unwrap(
        await supabase
          .from(table)
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ),
    );
  });

  router.post(base, async (req, res) => {
    const data = clean(req.body, cfg, { creating: true });
    const last = unwrap(
      await supabase.from(table).select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle(),
    );
    data.sort_order = (last?.sort_order ?? -1) + 1;
    res.status(201).json(unwrap(await supabase.from(table).insert(data).select().single()));
  });

  // Body: { ids: [3, 1, 2] } -> sort_order follows array position. Must be before "/:id".
  router.put(`${base}/reorder`, async (req, res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || ids.length === 0) throw new HttpError(400, 'ids must be a non-empty array');
    const parsed = ids.map(parseId);
    const results = await Promise.all(
      parsed.map((id, index) => supabase.from(table).update({ sort_order: index }).eq('id', id)),
    );
    results.forEach(unwrap);
    res.json({ ok: true });
  });

  router.put(`${base}/:id`, async (req, res) => {
    const id = parseId(req.params.id);
    const data = clean(req.body, cfg);
    res.json(unwrap(await supabase.from(table).update(data).eq('id', id).select().single()));
  });

  router.delete(`${base}/:id`, async (req, res) => {
    const id = parseId(req.params.id);
    unwrap(await supabase.from(table).delete().eq('id', id));
    res.status(204).end();
  });
}

export default router;
