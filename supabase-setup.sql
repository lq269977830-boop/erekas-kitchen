-- 在 Supabase 控制台 SQL Editor 里整段粘贴执行一次即可。
-- 说明：anon key 是公开值，这张表允许匿名读写，链接请不要外传。

create table if not exists public.kitchen_state (
  id integer primary key,
  data jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- 显式授权：无论建项目时「Grant API access to new tables automatically」是否勾选都能用
grant usage on schema public to anon;
grant select, insert, update on public.kitchen_state to anon;

alter table public.kitchen_state enable row level security;

-- 让 Realtime 的 UPDATE 事件携带完整新行，否则前端拿不到 data 字段
alter table public.kitchen_state replica identity full;

drop policy if exists "kitchen anon read" on public.kitchen_state;
create policy "kitchen anon read"
  on public.kitchen_state for select to anon using (true);

drop policy if exists "kitchen anon insert" on public.kitchen_state;
create policy "kitchen anon insert"
  on public.kitchen_state for insert to anon with check (true);

drop policy if exists "kitchen anon update" on public.kitchen_state;
create policy "kitchen anon update"
  on public.kitchen_state for update to anon using (true) with check (true);

do $$
begin
  alter publication supabase_realtime add table public.kitchen_state;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
