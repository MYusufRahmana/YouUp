-- Foundation schema only. No INSERT/seed statements run at migration time.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.owner_allowlist (
 email text primary key check (email = lower(trim(email)) and email like '%@%')
);
revoke all on private.owner_allowlist from public, anon, authenticated;
create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Anda' check (char_length(display_name) between 1 and 24),
 timezone text not null default 'Asia/Jakarta' check (timezone = 'Asia/Jakarta'),
 theme text not null default 'system' check (theme in ('system','light','dark')),
 flame_scale numeric(3,2) not null default 1 check (flame_scale between 0.7 and 1.3),
 animations boolean not null default true,
 screenshot_ai boolean not null default false,
 context jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.sports (
 id text primary key check (id ~ '^[a-z][a-z0-9_]{0,39}$'),
 label text not null check (char_length(label) between 1 and 40),
 icon text not null,
 distance_rule text not null check (distance_rule in ('required','optional','none')),
 duration_required boolean not null default true,
 position smallint not null default 0,
 active boolean not null default true
);
-- Never trust an editable user_metadata field as owner authority.
create function public.owner_access() returns boolean
language sql stable security definer set search_path = ''
as $$
 select exists (
  select 1 from auth.users u
  join private.owner_allowlist a on a.email = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null
 )
$$;
revoke all on function public.owner_access() from public, anon;
grant execute on function public.owner_access() to authenticated;
alter table public.profiles enable row level security;
alter table public.sports enable row level security;
revoke all on public.profiles, public.sports from public, anon, authenticated;
grant select on public.profiles, public.sports to authenticated;
create policy owner_reads_profile on public.profiles for select to authenticated
 using (user_id = auth.uid() and public.owner_access());
create policy owner_reads_sports on public.sports for select to authenticated using (public.owner_access());
-- Only initial write API; caller cannot supply another user's ID.
create function public.ensure_profile() returns uuid
language plpgsql security definer set search_path = ''
as $$
declare owner_id uuid := auth.uid();
begin
 if not public.owner_access() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 insert into public.profiles(user_id) values (owner_id) on conflict (user_id) do nothing;
 return owner_id;
end
$$;
revoke all on function public.ensure_profile() from public, anon;
grant execute on function public.ensure_profile() to authenticated;
commit;
