# Portfolio API

The Express backend for my portfolio. It serves public content and powers the admin panel (CRUD, image uploads, contact messages). Data is stored in **Supabase** (Postgres + Storage).

**Live API:** <https://portfolio-server-axm9.onrender.com/api/health>
**Frontend:** <https://aryangupta123.netlify.app> ([portfolio-client](https://github.com/aryansray0987/portfolio-client))

**Stack:** Node.js · Express 5 · Supabase · JWT · bcrypt · Multer + Sharp

```
React client (Netlify) ──► this API (Render) ──secret key──► Supabase (Postgres tables + Storage bucket)
```

All routes live under `/api`. The root URL `/` intentionally returns `{"error":"Not found"}`.

## Setup

### 1. Supabase
1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates the tables, turns on Row Level Security, grants table access to `service_role` only, creates the public `portfolio` storage bucket, and adds starter data. It is safe to re-run.
3. Open **Project Settings → API Keys** and copy the **Project URL** (without `/rest/v1/`) and a **secret key** (`sb_secret_...`, or the legacy `service_role` key). Keep the key secret. Don't use the anon/publishable key; RLS blocks it.

### 2. Environment
```bash
npm install
cp .env.example .env
npm run hash -- 'your-strong-password'   # PowerShell: use single quotes
```
Then fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `CLIENT_URL`.
The `.env` file is git-ignored and never pushed.

| Variable | Description |
|---|---|
| `SUPABASE_URL` | Project URL, e.g. `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (server only) |
| `SUPABASE_BUCKET` | Storage bucket name (`portfolio`) |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD_HASH` | bcrypt hash from `npm run hash` |
| `JWT_SECRET` | Random string used to sign login tokens |
| `CLIENT_URL` | Allowed frontend origins, comma-separated, no trailing `/` |

### 3. Run
```bash
npm run dev    # http://localhost:5000/api/health  →  {"ok":true}
```

## Deploy to Render
1. **New → Web Service** → connect this GitHub repo.
2. Settings:
   - Runtime: **Node**, plan: **Free**
   - Build command: `npm install`
   - Start command: `npm start`
   - **Health Check Path:** `/api/health` (Settings → Health Checks)
3. **Environment:** add the same variables as `.env`. In production:
   ```
   CLIENT_URL=https://aryangupta123.netlify.app,http://localhost:5173
   ```
4. Deploy, then check `https://<service>.onrender.com/api/health` → `{"ok":true}`.

Alternatively, **New → Blueprint** reads [`render.yaml`](render.yaml) and creates the service with these settings.

**How updates work:**
- Code changes: `git push` to `main` → Render builds, starts the new version and checks `/api/health`. If the build, start or health check fails, the previous version stays live.
- Env var changes (e.g. `CLIENT_URL`, keys): edit them in **Render → Environment**. Saving redeploys automatically. Render does not read the local `.env` file.

**Keep it awake:** Render's free tier sleeps after about 15 minutes idle (the first request then takes 30–50 s), and free Supabase projects pause after about a week without database activity. A free job at <https://cron-job.org> that hits `/api/health` every 10 minutes keeps both awake, because that endpoint queries the database. Without it, visit the site at least weekly so Supabase stays active.

## Troubleshooting
| Symptom | Likely cause |
|---|---|
| Site shows "Failed to fetch" | The frontend's URL is missing from `CLIENT_URL` (CORS) |
| `/api/health` → `Database unreachable` | Wrong Supabase key or URL, or the Supabase project is paused |
| `permission denied for table ...` | Run the `grant ... to service_role` lines from `schema.sql` |
| Login says "Invalid email or password" | `ADMIN_PASSWORD_HASH` doesn't match; regenerate it with single quotes |

## Admin auth
- There is one admin account. The email and **bcrypt hash** of the password live in env vars, never in the DB or the code.
- `POST /api/auth/login` is rate-limited to 10 attempts per 15 minutes and returns a JWT that lasts 7 days.
- The `requireAuth` middleware protects every `/api/admin/*` route (`Authorization: Bearer <token>`).
- In Supabase, RLS is on with no policies, so the public anon key can't touch the data. Only this server's service_role key can.
- To change the password, rerun `npm run hash` and update the env. Changing `JWT_SECRET` logs out every existing session.

## API
| Method | Route | Auth |
|---|---|---|
| GET | `/api/health` | – |
| GET | `/api/portfolio` | – |
| GET | `/api/projects/:slug` | – |
| POST | `/api/contact` | – (rate-limited) |
| POST | `/api/auth/login` | – |
| GET | `/api/auth/me` | ✔ |
| GET / PUT | `/api/admin/profile` | ✔ |
| GET | `/api/admin/stats` | ✔ |
| GET / POST | `/api/admin/:collection` | ✔ |
| PUT / DELETE | `/api/admin/:collection/:id` | ✔ |
| PUT | `/api/admin/:collection/reorder` | ✔ |
| POST | `/api/admin/upload` | ✔ |
| GET / PATCH / DELETE | `/api/admin/messages[/:id]` | ✔ |

`:collection` is one of `projects`, `skills`, `experience`, `education` or `certifications`.

## Adding a new field
1. Add the column in Supabase: `alter table projects add column ...`
2. Add it to the whitelist in `src/config/collections.js`.
3. Update the client: the admin form config and the display component.
