-- ClipLearning MVP - extensions, shared helpers, and profiles.
-- Execute before all other migrations.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  timezone text not null default 'Asia/Tokyo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create or replace function public.cliplearning_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, '学習者' || left(replace(new.id::text, '-', ''), 6))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists cliplearning_on_auth_user_created on auth.users;

create trigger cliplearning_on_auth_user_created
after insert on auth.users
for each row
execute function public.cliplearning_handle_new_user();

insert into public.profiles (id, display_name)
select id, '学習者' || left(replace(id::text, '-', ''), 6)
from auth.users
on conflict (id) do nothing;

revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.cliplearning_handle_new_user() from public, anon, authenticated;
