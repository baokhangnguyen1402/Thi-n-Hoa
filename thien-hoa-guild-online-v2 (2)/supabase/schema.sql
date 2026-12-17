-- THIEN HOA Guild Chronicle — Supabase schema
create extension if not exists pgcrypto;

create type public.guild_role as enum (
  'owner', 'admin', 'war_manager', 'dungeon_manager', 'builder', 'member'
);
create type public.member_status as enum ('active', 'reserve', 'inactive');
create type public.attendance_status as enum ('present', 'late', 'absent', 'excused');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Thành viên',
  role public.guild_role not null default 'member',
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  character_name text not null unique,
  sect text not null default 'Chưa cập nhật',
  rank_title text not null default 'Thành viên',
  status public.member_status not null default 'active',
  joined_on date default current_date,
  note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.war_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null default current_date,
  description text default '',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.war_events(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  status public.attendance_status not null default 'present',
  note text default '',
  marked_by uuid references public.profiles(id),
  marked_at timestamptz not null default now(),
  unique(event_id, member_id)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  pinned boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.current_role()
returns public.guild_role
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.has_role(allowed public.guild_role[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(public.current_role() = any(allowed), false)
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), 'member')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.war_events enable row level security;
alter table public.attendance enable row level security;
alter table public.announcements enable row level security;

create policy "profiles readable by authenticated" on public.profiles
for select to authenticated using (true);
-- Only the owner may change profile roles. No self-service role updates.
create policy "owner manages profiles" on public.profiles
for update to authenticated
using (public.has_role(array['owner']::public.guild_role[]))
with check (public.has_role(array['owner']::public.guild_role[]));

create policy "members readable" on public.members
for select to authenticated using (true);
create policy "members manage" on public.members
for all to authenticated
using (public.has_role(array['owner','admin','war_manager','dungeon_manager','builder']::public.guild_role[]))
with check (public.has_role(array['owner','admin','war_manager','dungeon_manager','builder']::public.guild_role[]));

create policy "events readable" on public.war_events
for select to authenticated using (true);
create policy "events manage" on public.war_events
for all to authenticated
using (public.has_role(array['owner','admin','war_manager']::public.guild_role[]))
with check (public.has_role(array['owner','admin','war_manager']::public.guild_role[]));

create policy "attendance readable" on public.attendance
for select to authenticated using (true);
create policy "attendance manage" on public.attendance
for all to authenticated
using (public.has_role(array['owner','admin','war_manager']::public.guild_role[]))
with check (public.has_role(array['owner','admin','war_manager']::public.guild_role[]));

create policy "announcements readable" on public.announcements
for select to authenticated using (true);
create policy "announcements manage" on public.announcements
for all to authenticated
using (public.has_role(array['owner','admin','war_manager','dungeon_manager','builder']::public.guild_role[]))
with check (public.has_role(array['owner','admin','war_manager','dungeon_manager','builder']::public.guild_role[]));

-- Enable realtime publication for live multi-user updates.
do $$
begin
  alter publication supabase_realtime add table public.members;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.attendance;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.announcements;
exception when duplicate_object then null;
end $$;


-- Kho chiến thuật Bang Chiến
create table public.war_strategies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  battlefield text default '',
  objective text default '',
  formation text default '',
  movement text default '',
  notes text default '',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.war_strategies enable row level security;
create policy "strategies readable" on public.war_strategies
for select to authenticated using (true);
create policy "war managers manage strategies" on public.war_strategies
for all to authenticated
using (public.has_role(array['owner','admin','war_manager']::public.guild_role[]))
with check (public.has_role(array['owner','admin','war_manager']::public.guild_role[]));
do $$
begin
  alter publication supabase_realtime add table public.war_strategies;
exception when duplicate_object then null;
end $$;
