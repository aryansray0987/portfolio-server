# Portfolio API

The Express backend for my portfolio. It serves public content and powers the admin panel (CRUD, image uploads, contact messages). Data is stored in **Supabase** (Postgres + Storage).

**Stack:** Node.js · Express 5 · Supabase · JWT · bcrypt · Multer + Sharp

```
React client ──► this API (Render) ──service key──► Supabase (Postgres tables + Storage bucket)
```

## Setup

### 1. Supabase
1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates the tables, turns on Row Level Security, creates the public `portfolio` storage bucket, and adds starter data.
3. Open **Project Settings → API** and copy the **Project URL** and the **service_role** key. Keep the key secret.

### 2. Environment
```bash
npm install
cp .env.example .env
npm run hash -- "your-strong-password"   # paste the 2 printed lines into .env
```
Then fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL` and `CLIENT_URL`.

### 3. Run
```bash
npm run dev    # http://localhost:5000/api/health  →  {"ok":true}
```

## Deploy to Render
1. Push this repo to GitHub.
2. In Render, go to **New → Blueprint** and pick this repo. It reads [`render.yaml`](render.yaml).
   (Or use **New → Web Service** with build command `npm install` and start command `npm start`.)
3. Fill in the env vars with the same values as `.env`. Set `CLIENT_URL` to the deployed frontend URL, e.g. `https://yourname.vercel.app`. Separate several URLs with commas.

**Keep it awake:** Render's free tier sleeps after about 15 minutes idle, and free Supabase projects pause after about a week of inactivity. A free job at <https://cron-job.org> that hits `/api/health` every 10 minutes keeps both awake, because that endpoint queries the database.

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
