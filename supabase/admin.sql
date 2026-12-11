-- ============================================================================
-- DK Agbo Construction Ltd — admin security
-- ----------------------------------------------------------------------------
-- Run this in Supabase → SQL Editor AFTER supabase/schema.sql.
--
-- It does three things:
--   1. Creates a public.staff allowlist.
--   2. Replaces the blanket "any authenticated user" policies with
--      "staff only" policies (defence in depth if sign-ups are ever enabled).
--   3. Restricts storage uploads to staff.
--
-- It also adds the tables behind the dashboard's settings, profile and
-- login-activity pages. Re-running this file is safe.
--
-- The site's anon key is public, so without an allowlist anyone who could
-- create an account would inherit the authenticated role and see enquiries.
--
-- BEFORE RUNNING: create your login in
--   Authentication → Users → Add user  (tick "Auto Confirm User")
-- The allowlist insert at the bottom matches both known business emails; if
-- you use a different address, add it there before running this file.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Staff allowlist
-- ----------------------------------------------------------------------------
create table if not exists public.staff (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null unique,
  role       text not null default 'admin' check (role in ('admin','editor')),
  created_at timestamptz not null default now()
);

comment on table public.staff is
  'Allowlist of Supabase Auth users who may use the admin dashboard.';

alter table public.staff enable row level security;

revoke all on public.staff from anon, authenticated;
grant select on public.staff to authenticated;

drop policy if exists "staff_read_self" on public.staff;
create policy "staff_read_self" on public.staff
  for select to authenticated
  using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 2. Staff check used by every policy
-- ----------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff where user_id = auth.uid()
  );
$$;

revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

comment on function public.is_staff() is
  'True when the current Supabase Auth user is on the staff allowlist.';

-- ----------------------------------------------------------------------------
-- 3. Replace blanket authenticated policies with staff-only policies
-- ----------------------------------------------------------------------------
drop policy if exists "quotes_manage_staff" on public.quotes;
create policy "quotes_manage_staff" on public.quotes
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "orders_manage_staff" on public.orders;
create policy "orders_manage_staff" on public.orders
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "contacts_manage_staff" on public.contacts;
create policy "contacts_manage_staff" on public.contacts
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "products_manage_staff" on public.products;
create policy "products_manage_staff" on public.products
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "projects_manage_staff" on public.projects;
create policy "projects_manage_staff" on public.projects
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "testimonials_manage_staff" on public.testimonials;
create policy "testimonials_manage_staff" on public.testimonials
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Storage uploads: staff only, still limited to the three public buckets.
drop policy if exists "staff_manage_media" on storage.objects;
create policy "staff_manage_media" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('product-images','project-images','gallery-images')
    and public.is_staff()
  )
  with check (
    bucket_id in ('product-images','project-images','gallery-images')
    and public.is_staff()
  );

-- ----------------------------------------------------------------------------
-- 4. Add the first admin
-- ----------------------------------------------------------------------------
-- Add whichever of these accounts exist in Authentication → Users.
insert into public.staff (user_id, email)
select id, email
from auth.users
where lower(email) in (lower('jagbo4828@gmail.com'), lower('theodoreweto@gmail.com'))
on conflict (user_id) do nothing;

-- Check the result (should list your account):
--   select user_id, email, role, created_at from public.staff;
--
-- Add another staff member later:
--   insert into public.staff (user_id, email)
--   select id, email from auth.users where lower(email) = lower('colleague@example.com')
--   on conflict (user_id) do nothing;
--
-- Remove access:
--   delete from public.staff where email = 'colleague@example.com';
--
-- Also disable public sign-ups: Authentication → Sign In / Providers → Email →
-- turn off "Allow new users to sign up".

-- ----------------------------------------------------------------------------
-- 5. Staff profile fields
-- ----------------------------------------------------------------------------
alter table public.staff add column if not exists full_name text;
alter table public.staff add column if not exists job_title text;
alter table public.staff add column if not exists phone text;
alter table public.staff add column if not exists avatar_url text;
alter table public.staff add column if not exists bio text;
alter table public.staff add column if not exists last_seen_at timestamptz;
alter table public.staff add column if not exists updated_at timestamptz not null default now();

drop trigger if exists staff_set_updated_at on public.staff;
create trigger staff_set_updated_at before update on public.staff
  for each row execute function public.set_updated_at();

-- Staff may update only their own profile columns, never role or email.
revoke update on public.staff from authenticated;
grant update (full_name, job_title, phone, avatar_url, bio, last_seen_at)
  on public.staff to authenticated;

drop policy if exists "staff_update_self" on public.staff;
create policy "staff_update_self" on public.staff
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 6. Company contact settings (public read, staff write)
-- ----------------------------------------------------------------------------
create table if not exists public.company_settings (
  id           text primary key default 'main' check (id = 'main'),
  company_name text not null default 'DK Agbo Construction Ltd',
  email        text not null default 'jagbo4828@gmail.com',
  phone        text not null default '+233 55 323 0369',
  whatsapp     text not null default '233553230369',
  address      text not null default 'P.O Box HP 101, Ho',
  updated_by   uuid references auth.users(id) on delete set null,
  updated_at   timestamptz not null default now()
);

comment on table public.company_settings is
  'Contact details shown on the public website; edited from the admin settings page.';

alter table public.company_settings enable row level security;

revoke all on public.company_settings from anon, authenticated;
grant select on public.company_settings to anon, authenticated;
grant insert, update on public.company_settings to authenticated;

drop policy if exists "company_settings_read_public" on public.company_settings;
create policy "company_settings_read_public" on public.company_settings
  for select to anon, authenticated
  using (true);

drop policy if exists "company_settings_write_staff" on public.company_settings;
create policy "company_settings_write_staff" on public.company_settings
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

insert into public.company_settings (id)
values ('main')
on conflict (id) do nothing;

drop trigger if exists company_settings_set_updated_at on public.company_settings;
create trigger company_settings_set_updated_at before update on public.company_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Login activity monitoring
-- ----------------------------------------------------------------------------
create table if not exists public.admin_login_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete set null,
  email      text,
  event      text not null check (event in ('login','logout','failed_login')),
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists admin_login_events_created_idx
  on public.admin_login_events (created_at desc);

comment on table public.admin_login_events is
  'Audit trail of staff sign-ins, sign-outs and failed login attempts.';

alter table public.admin_login_events enable row level security;

revoke all on public.admin_login_events from anon, authenticated;
grant insert on public.admin_login_events to anon;
grant select, insert, delete on public.admin_login_events to authenticated;

-- Failed attempts happen before a session exists, so anonymous inserts are
-- allowed for that event only. Successful sign-ins and sign-outs must match
-- the current authenticated staff user.
drop policy if exists "login_events_insert_failed" on public.admin_login_events;
create policy "login_events_insert_failed" on public.admin_login_events
  for insert to anon
  with check (event = 'failed_login' and user_id is null);

drop policy if exists "login_events_insert_staff" on public.admin_login_events;
create policy "login_events_insert_staff" on public.admin_login_events
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_staff());

drop policy if exists "login_events_read_staff" on public.admin_login_events;
create policy "login_events_read_staff" on public.admin_login_events
  for select to authenticated
  using (public.is_staff());

drop policy if exists "login_events_delete_staff" on public.admin_login_events;
create policy "login_events_delete_staff" on public.admin_login_events
  for delete to authenticated
  using (public.is_staff());

-- ----------------------------------------------------------------------------
-- 8. Profile photo bucket
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff-avatars', 'staff-avatars', true, 5242880,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public_read_avatars" on storage.objects;
create policy "public_read_avatars" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'staff-avatars');

drop policy if exists "staff_manage_avatars" on storage.objects;
create policy "staff_manage_avatars" on storage.objects
  for all to authenticated
  using (bucket_id = 'staff-avatars' and public.is_staff())
  with check (bucket_id = 'staff-avatars' and public.is_staff());
