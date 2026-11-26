import { HttpError, slugify } from '../lib/http.js';

/**
 * Whitelist of editable fields per table. Anything not listed here is ignored,
 * so the client can never write to columns like `id` or `created_at`.
 */
export const collections = {
  projects: {
    fields: ['title', 'slug', 'summary', 'description', 'tech', 'image_url', 'github_url', 'live_url', 'featured'],
    required: ['title', 'slug'],
    arrays: ['tech'],
    booleans: ['featured'],
    slugFrom: 'title',
  },
  skills: {
    fields: ['name', 'category', 'icon'],
    required: ['name', 'category'],
  },
  experience: {
    fields: ['role', 'company', 'location', 'start_date', 'end_date', 'description'],
    required: ['role', 'company'],
  },
  education: {
    fields: ['institution', 'degree', 'field', 'start_year', 'end_year', 'grade', 'description'],
    required: ['institution', 'degree'],
  },
  certifications: {
    fields: ['title', 'issuer', 'issued_on', 'url', 'image_url'],
    required: ['title'],
  },
};

export const profileConfig = {
  fields: [
    'name', 'title', 'tagline', 'bio', 'avatar_url', 'resume_url', 'email', 'location',
    'github_url', 'linkedin_url', 'twitter_url', 'website_url', 'open_to_work',
  ],
  required: ['name'],
  booleans: ['open_to_work'],
};

/** Pick whitelisted fields from a request body and normalise their values. */
export function clean(body = {}, cfg, { creating = false } = {}) {
  const out = {};

  for (const field of cfg.fields) {
    if (!(field in body)) continue;
    let value = body[field];

    if (cfg.arrays?.includes(field)) {
      if (typeof value === 'string') value = value.split(',');
      value = Array.isArray(value) ? value.map((v) => String(v).trim()).filter(Boolean) : [];
    } else if (cfg.booleans?.includes(field)) {
      value = Boolean(value);
    } else if (value === null || value === undefined) {
      value = null;
    } else {
      value = String(value).trim();
      if (value === '') value = null;
    }
    out[field] = value;
  }

  if (cfg.slugFrom) {
    if (out.slug) out.slug = slugify(out.slug);
    else if (creating && out[cfg.slugFrom]) out.slug = slugify(out[cfg.slugFrom]);
  }

  for (const field of cfg.required ?? []) {
    const missing = creating ? !out[field] : field in out && !out[field];
    if (missing) throw new HttpError(400, `"${field}" is required`);
  }

  if (!creating && Object.keys(out).length === 0) throw new HttpError(400, 'Nothing to update');
  return out;
}
