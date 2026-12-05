-- 在 Supabase SQL Editor 执行一次，为评论增加直接回复关系。
-- 不修改现有 RLS 策略；历史评论的 parent_id 自动为 NULL。

alter table public.comments
  add column if not exists parent_id uuid
  references public.comments(id) on delete cascade;

create index if not exists comments_parent_id_idx
  on public.comments(parent_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'comments_parent_id_not_self'
      and conrelid = 'public.comments'::regclass
  ) then
    alter table public.comments
      add constraint comments_parent_id_not_self
      check (parent_id is null or parent_id <> id);
  end if;
end $$;
