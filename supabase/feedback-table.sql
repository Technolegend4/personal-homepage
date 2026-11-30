-- ============================================================
-- 个人主页 · 反馈表（feedback）建表脚本
-- 项目：https://sxfadffnggbouvdgqnpg.supabase.co
-- 用法：Supabase 控制台 → SQL Editor → New query → 粘贴全文 → Run
-- 说明：脚本可重复执行（用了 if not exists / drop policy if exists）
-- ============================================================

-- 1) 建表
create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  name        text,                                   -- 访客称呼（选填）
  type        text        not null default 'content', -- 反馈类型
  feedback    text        not null,                   -- 反馈正文
  created_at  timestamptz not null default now(),     -- 提交时间（自动）
  constraint feedback_text_len   check (char_length(feedback) between 1 and 2000),
  constraint feedback_name_len   check (name is null or char_length(name) <= 60),
  constraint feedback_type_valid check (type in ('content', 'structure', 'bug', 'idea'))
);

-- 2) 按时间倒序查询的索引
create index if not exists feedback_created_at_idx
  on public.feedback (created_at desc);

-- 3) 开启行级安全（RLS）
alter table public.feedback enable row level security;

-- 4) 只允许匿名访客【插入】，不允许读取 / 修改 / 删除
--    这样页面用 anon key 就能提交，但任何人都无法从公网读到别人留下的反馈。
drop policy if exists "anon can insert feedback" on public.feedback;
create policy "anon can insert feedback"
  on public.feedback
  for insert
  to anon
  with check (true);

-- 5) 校验：确认表和策略都已就绪
select
  (select count(*) from information_schema.tables
     where table_schema = 'public' and table_name = 'feedback') as table_ready,
  (select count(*) from pg_policies
     where schemaname = 'public' and tablename = 'feedback')   as policy_count;
