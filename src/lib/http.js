export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Unwrap a Supabase `{ data, error }` result, converting DB errors to HTTP errors. */
export function unwrap({ data, error }) {
  if (error) {
    if (error.code === '23505') throw new HttpError(409, 'A record with this value already exists (check the slug).');
    if (error.code === 'PGRST116') throw new HttpError(404, 'Not found');
    const err = new Error(error.message);
    err.status = 500;
    throw err;
  }
  return data;
}

export function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id');
  return id;
}
