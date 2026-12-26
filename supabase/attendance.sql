-- 貼到 Supabase Dashboard 的 SQL Editor，整段執行一次（需先執行過 staff.sql）
begin;

create table public.students (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 50),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- 缺席是預設值，不存紀錄。課表（週一至週五晚上、週六早晚、週日休）改變時要改最後一行 check。
create table public.attendance (
  student_id uuid not null references public.students(id),
  date       date not null,
  session    text not null check (session in ('morning','evening')),
  status     text not null check (status in ('present','late','leave')),
  primary key (student_id, date, session),
  check (extract(isodow from date) <> 7 and (session = 'evening' or extract(isodow from date) = 6))
);

alter table public.students enable row level security;
alter table public.attendance enable row level security;

revoke all on table public.students, public.attendance from anon, authenticated;
grant select, insert, update on table public.students to authenticated;
grant select, insert, update, delete on table public.attendance to authenticated;

-- staff 的 policy 只讓「未停用且 session 有效」的教練讀到自己那列，所以讀得到 = 可以存取
create policy students_coach on public.students for all to authenticated
using ((select exists (select 1 from public.staff)))
with check ((select exists (select 1 from public.staff)));

create policy attendance_coach on public.attendance for all to authenticated
using ((select exists (select 1 from public.staff)))
with check ((select exists (select 1 from public.staff)));

alter publication supabase_realtime add table public.students, public.attendance;

commit;
