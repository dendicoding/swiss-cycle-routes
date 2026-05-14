create extension if not exists "pgcrypto";

do $$
begin
  create type public.user_role as enum ('admin', 'user');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.users (
  uuid uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'user',
  username text not null unique,
  birth_date date,
  picture text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.paths (
  uuid uuid primary key default gen_random_uuid(),
  user_uuid uuid not null references public.users(uuid) on delete cascade,
  start_coordinate text not null,
  end_coordinate text not null,
  date date not null default current_date,
  picnic boolean not null default false,
  hotel boolean not null default false,
  landscape boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists paths_user_uuid_idx on public.paths(user_uuid);

alter table if exists public.users drop column if exists password_hash;
alter table if exists public.users add column if not exists created_at timestamptz not null default now();
alter table if exists public.paths add column if not exists created_at timestamptz not null default now();

alter table public.users enable row level security;
alter table public.paths enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users
  for select
  to authenticated
  using (auth.uid() = uuid);

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own"
  on public.users
  for insert
  to authenticated
  with check (auth.uid() = uuid);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users
  for update
  to authenticated
  using (auth.uid() = uuid)
  with check (auth.uid() = uuid);

drop policy if exists "paths_select_own" on public.paths;
create policy "paths_select_own"
  on public.paths
  for select
  to authenticated
  using (auth.uid() = user_uuid);

drop policy if exists "paths_insert_own" on public.paths;
create policy "paths_insert_own"
  on public.paths
  for insert
  to authenticated
  with check (auth.uid() = user_uuid);

drop policy if exists "paths_update_own" on public.paths;
create policy "paths_update_own"
  on public.paths
  for update
  to authenticated
  using (auth.uid() = user_uuid)
  with check (auth.uid() = user_uuid);

drop policy if exists "paths_delete_own" on public.paths;
create policy "paths_delete_own"
  on public.paths
  for delete
  to authenticated
  using (auth.uid() = user_uuid);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (uuid, username, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(coalesce(new.email, new.id::text), '@', 1)),
    'user'
  )
  on conflict (uuid) do update
    set username = excluded.username;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();