-- 貼到 Supabase Dashboard 的 SQL Editor，整段執行一次（plan 3 第 4 節）
create table public.staff (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  role       text not null default 'coach' check (role in ('head_coach','coach')),
  disabled   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.staff enable row level security;

revoke all on table public.staff from anon, authenticated;
grant select on table public.staff to authenticated;
grant select, insert, update on table public.staff to service_role;

create schema if not exists private;

create or replace function private.session_alive() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions
    where id = (auth.jwt() ->> 'session_id')::uuid
      and user_id = auth.uid()
  );
$$;
revoke all on function private.session_alive() from public;
grant usage on schema private to authenticated;
grant execute on function private.session_alive() to authenticated;

create policy staff_read_own on public.staff for select to authenticated
using (user_id = (select auth.uid()) and not disabled and (select private.session_alive()));

-- 總教練：先在 Authentication > Users 建好帳號（Email 填 手機號碼@phone.invalid，勾 Auto confirm），
-- 把下面的號碼換掉再執行這一段；應回傳 1 列。
-- insert into public.staff (user_id, email, role)
-- select id, email, 'head_coach' from auth.users where email = '09xxxxxxxx@phone.invalid'
-- on conflict (user_id) do update set role = 'head_coach', disabled = false
-- returning email, role;
