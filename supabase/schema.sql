-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to re-run (uses IF NOT EXISTS / ON CONFLICT).

-- ============ Tables (structured data) ============

create table if not exists profile (
  id            int primary key default 1 check (id = 1),   -- exactly one row
  name          text not null default 'Your Name',
  title         text,
  tagline       text,
  bio           text,
  avatar_url    text,
  resume_url    text,
  email         text,
  location      text,
  github_url    text,
  linkedin_url  text,
  twitter_url   text,
  website_url   text,
  open_to_work  boolean not null default true,
  updated_at    timestamptz not null default now()
);

create table if not exists projects (
  id           bigint generated always as identity primary key,
  title        text not null,
  slug         text not null unique,
  summary      text,
  description  text,
  tech         text[] not null default '{}',
  image_url    text,
  github_url   text,
  live_url     text,
  featured     boolean not null default false,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists skills (
  id          bigint generated always as identity primary key,
  name        text not null,
  category    text not null default 'Other',
  icon        text,                       -- devicon slug (e.g. "react") or an image URL
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists experience (
  id           bigint generated always as identity primary key,
  role         text not null,
  company      text not null,
  location     text,
  start_date   text,                      -- free text, e.g. "Jun 2025"
  end_date     text,                      -- empty = "Present"
  description  text,                      -- one bullet point per line
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists education (
  id           bigint generated always as identity primary key,
  institution  text not null,
  degree       text not null,
  field        text,
  start_year   text,
  end_year     text,
  grade        text,
  description  text,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists certifications (
  id          bigint generated always as identity primary key,
  title       text not null,
  issuer      text,
  issued_on   text,
  url         text,
  image_url   text,                       -- certificate image (Supabase Storage URL)
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists messages (
  id          bigint generated always as identity primary key,
  name        text not null,
  email       text not null,
  message     text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ============ Security ============
-- RLS on + no policies = the public anon key can read/write NOTHING.
-- Only our Express server (service_role key) can access these tables.

alter table profile        enable row level security;
alter table projects       enable row level security;
alter table skills         enable row level security;
alter table experience     enable row level security;
alter table education      enable row level security;
alter table certifications enable row level security;
alter table messages       enable row level security;

-- Added later: certificate images (safe to re-run on existing projects)
alter table certifications add column if not exists image_url text;

-- Newer Supabase projects don't auto-grant table access to the API roles.
-- Grant it ONLY to service_role (our server). anon/authenticated stay locked out.
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- ============ Storage bucket (unstructured data: images, PDFs) ============
-- Public read so <img src="..."> works; only the server can upload.

insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do nothing;

-- ============ Starter data (edit or delete from the admin panel) ============

insert into profile (id, name, title, tagline, bio, location)
values (
  1,
  'Your Name',
  'Full-Stack Developer',
  'I build fast, accessible web apps with React, Node.js and PostgreSQL.',
  'Write a few lines about yourself here from the admin panel.',
  'India'
)
on conflict (id) do nothing;

insert into skills (name, category, icon, sort_order)
select * from (values
  ('JavaScript', 'Languages', 'javascript', 0),
  ('React',      'Frontend',  'react',      1),
  ('Tailwind CSS','Frontend', 'tailwindcss',2),
  ('Node.js',    'Backend',   'nodejs',     3),
  ('Express',    'Backend',   'express',    4),
  ('PostgreSQL', 'Database',  'postgresql', 5),
  ('Git',        'Tools',     'git',        6)
) as v(name, category, icon, sort_order)
where not exists (select 1 from skills);
