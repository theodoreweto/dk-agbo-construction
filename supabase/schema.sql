-- ============================================================================
-- DK Agbo Construction Ltd — Supabase schema
-- ----------------------------------------------------------------------------
-- Run this file once in Supabase → SQL Editor (or `supabase db push`).
-- It is idempotent: safe to re-run.
--
-- Tables: quotes, orders, contacts, products, projects, testimonials
-- Storage buckets: product-images, project-images, gallery-images
-- Security: RLS enabled everywhere. Anonymous visitors may:
--   • insert quote / order / contact requests
--   • read active products, projects and testimonials
-- No anonymous reads of submissions and no anonymous writes to content.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Shared helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. QUOTES
-- ============================================================================
create table if not exists public.quotes (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  name           text not null check (char_length(name) between 1 and 120),
  phone          text not null check (char_length(phone) between 7 and 40),
  email          text check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  location       text not null check (char_length(location) between 2 and 200),
  material       text not null check (char_length(material) between 1 and 120),
  quantity       text not null check (char_length(quantity) between 1 and 160),
  message        text check (message is null or char_length(message) <= 4000),
  source         text,
  status         text not null default 'new' check (status in ('new','contacted','quoted','won','lost','archived')),
  admin_notes    text
);

comment on table public.quotes is 'Quote requests submitted from the website (homepage quick quote and quote page).';
comment on column public.quotes.source is 'Where the request came from, e.g. "Quote request — quote page".';
comment on column public.quotes.status is 'Internal pipeline status for the future admin dashboard.';

-- ============================================================================
-- 2. ORDERS
-- ============================================================================
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  customer_name     text not null check (char_length(customer_name) between 1 and 120),
  phone             text not null check (char_length(phone) between 7 and 40),
  email             text check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  delivery_location text not null check (char_length(delivery_location) between 2 and 200),
  product           text not null check (char_length(product) between 1 and 120),
  quantity          text not null check (char_length(quantity) between 1 and 160),
  notes             text check (notes is null or char_length(notes) <= 4000),
  source            text,
  status            text not null default 'pending' check (status in ('pending','confirmed','dispatched','delivered','cancelled')),
  admin_notes       text
);

comment on table public.orders is 'Simple online order requests. Payment and dispatch are confirmed by the DK Agbo team.';

-- ============================================================================
-- 3. CONTACTS
-- ============================================================================
create table if not exists public.contacts (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 120),
  phone       text not null check (char_length(phone) between 7 and 40),
  email       text check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  subject     text not null check (char_length(subject) between 1 and 120),
  message     text not null check (char_length(message) between 1 and 4000),
  status      text not null default 'new' check (status in ('new','read','replied','archived')),
  admin_notes text
);

comment on table public.contacts is 'General contact-form messages.';

-- ============================================================================
-- 4. PRODUCTS
-- ============================================================================
create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  slug              text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name              text not null check (char_length(name) between 1 and 120),
  category          text not null check (category in ('sand','blocks','aggregates','quarry')),
  tagline           text,
  description       text not null,
  image_url         text,
  best_for          text[] not null default '{}',
  ordering_options  text[] not null default '{}',
  unit_label        text not null default 'Per trip',
  price_note        text not null default 'Price on request',
  sort_order        integer not null default 0,
  is_active         boolean not null default true,
  featured          boolean not null default false
);

comment on table public.products is 'Catalogue shown on products.html. Admins will manage this table in the future dashboard.';

-- ============================================================================
-- 5. PROJECTS
-- ============================================================================
create table if not exists public.projects (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  slug            text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title           text not null check (char_length(title) between 1 and 160),
  category        text not null check (category in ('residential','commercial','roads','infrastructure')),
  location        text not null check (char_length(location) between 1 and 160),
  materials       text,
  description     text,
  image_url       text,
  status          text not null default 'Completed' check (status in ('Completed','Ongoing')),
  gallery         text[] not null default '{}',
  sort_order      integer not null default 0,
  is_active       boolean not null default true
);

comment on table public.projects is 'Project gallery shown on the homepage and projects.html. gallery holds optional storage paths in the gallery-images bucket.';

-- ============================================================================
-- 6. TESTIMONIALS
-- ============================================================================
create table if not exists public.testimonials (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  name             text not null unique check (char_length(name) between 1 and 120),
  role             text,
  location         text,
  quote            text not null check (char_length(quote) between 1 and 1200),
  rating           smallint not null default 5 check (rating between 1 and 5),
  avatar_initials  text check (avatar_initials is null or char_length(avatar_initials) between 1 and 3),
  sort_order       integer not null default 0,
  is_active        boolean not null default true
);

comment on table public.testimonials is 'Client testimonials displayed in the homepage slider.';

-- ============================================================================
-- Indexes
-- ============================================================================
create index if not exists quotes_created_at_idx         on public.quotes (created_at desc);
create index if not exists quotes_status_idx             on public.quotes (status);
create index if not exists orders_created_at_idx         on public.orders (created_at desc);
create index if not exists orders_status_idx             on public.orders (status);
create index if not exists contacts_created_at_idx       on public.contacts (created_at desc);
create index if not exists contacts_status_idx           on public.contacts (status);
create index if not exists products_active_sort_idx      on public.products (is_active, sort_order);
create index if not exists products_category_idx         on public.products (category);
create index if not exists projects_active_sort_idx      on public.projects (is_active, sort_order);
create index if not exists projects_category_idx         on public.projects (category);
create index if not exists testimonials_active_sort_idx  on public.testimonials (is_active, sort_order);

-- ============================================================================
-- updated_at triggers
-- ============================================================================
drop trigger if exists quotes_set_updated_at on public.quotes;
create trigger quotes_set_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists contacts_set_updated_at on public.contacts;
create trigger contacts_set_updated_at before update on public.contacts
  for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists testimonials_set_updated_at on public.testimonials;
create trigger testimonials_set_updated_at before update on public.testimonials
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.quotes       enable row level security;
alter table public.orders       enable row level security;
alter table public.contacts     enable row level security;
alter table public.products     enable row level security;
alter table public.projects     enable row level security;
alter table public.testimonials enable row level security;

-- Submissions: anyone may insert, nobody (except service_role) may read via anon.
drop policy if exists "quotes_insert_public" on public.quotes;
create policy "quotes_insert_public" on public.quotes
  for insert to anon, authenticated with check (true);

drop policy if exists "orders_insert_public" on public.orders;
create policy "orders_insert_public" on public.orders
  for insert to anon, authenticated with check (true);

drop policy if exists "contacts_insert_public" on public.contacts;
create policy "contacts_insert_public" on public.contacts
  for insert to anon, authenticated with check (true);

-- Content: public read of active rows only.
drop policy if exists "products_read_active" on public.products;
create policy "products_read_active" on public.products
  for select to anon, authenticated using (is_active);

drop policy if exists "projects_read_active" on public.projects;
create policy "projects_read_active" on public.projects
  for select to anon, authenticated using (is_active);

drop policy if exists "testimonials_read_active" on public.testimonials;
create policy "testimonials_read_active" on public.testimonials
  for select to anon, authenticated using (is_active);

-- Authenticated staff (future dashboard, Supabase Auth) may manage content and submissions.
drop policy if exists "quotes_manage_staff" on public.quotes;
create policy "quotes_manage_staff" on public.quotes
  for all to authenticated using (true) with check (true);

drop policy if exists "orders_manage_staff" on public.orders;
create policy "orders_manage_staff" on public.orders
  for all to authenticated using (true) with check (true);

drop policy if exists "contacts_manage_staff" on public.contacts;
create policy "contacts_manage_staff" on public.contacts
  for all to authenticated using (true) with check (true);

drop policy if exists "products_manage_staff" on public.products;
create policy "products_manage_staff" on public.products
  for all to authenticated using (true) with check (true);

drop policy if exists "projects_manage_staff" on public.projects;
create policy "projects_manage_staff" on public.projects
  for all to authenticated using (true) with check (true);

drop policy if exists "testimonials_manage_staff" on public.testimonials;
create policy "testimonials_manage_staff" on public.testimonials
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- Grants (RLS still applies)
-- ============================================================================
grant usage on schema public to anon, authenticated;

-- Remove any broader grants from an earlier run of this file.
revoke all on public.quotes, public.orders, public.contacts from anon;

-- Anonymous submissions may set only customer-facing columns. Selecting the
-- row back is not required: the browser generates the UUID before inserting.
-- Internal columns (status, admin_notes, timestamps) stay out of reach.
grant insert (id, name, phone, email, location, material, quantity, message, source)
  on public.quotes to anon, authenticated;
grant insert (id, customer_name, phone, email, delivery_location, product, quantity, notes, source)
  on public.orders to anon, authenticated;
grant insert (id, name, phone, email, subject, message)
  on public.contacts to anon, authenticated;

grant select on public.products, public.projects, public.testimonials to anon, authenticated;
grant select, insert, update, delete on public.quotes, public.orders, public.contacts to authenticated;
grant select, insert, update, delete on public.products, public.projects, public.testimonials to authenticated;

-- ============================================================================
-- STORAGE BUCKETS
--   product-images  → product photos
--   project-images  → project cover photos
--   gallery-images  → additional gallery photos
-- Public read; uploads are restricted to authenticated staff (future dashboard).
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']),
  ('project-images', 'project-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']),
  ('gallery-images', 'gallery-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public_read_media" on storage.objects;
create policy "public_read_media" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('product-images','project-images','gallery-images'));

drop policy if exists "staff_manage_media" on storage.objects;
create policy "staff_manage_media" on storage.objects
  for all to authenticated
  using (bucket_id in ('product-images','project-images','gallery-images'))
  with check (bucket_id in ('product-images','project-images','gallery-images'));

-- Done. Next: run supabase/seed.sql to populate the catalogue.
