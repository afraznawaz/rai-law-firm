-- ============================================================================
-- Security Phase 2: database changes. Safe to run more than once.
-- Supabase Dashboard > SQL Editor > New query > paste > Run.
-- ============================================================================

-- 1. Comment author names come from the signed-in account, not from the browser.
--    (Before, a signed-in user could post a comment under any name, e.g. "Admin".)
create or replace function public.set_comment_author()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  new.user_id := auth.uid();
  select coalesce(nullif(raw_user_meta_data->>'full_name', ''), split_part(email, '@', 1))
    into new.user_name
    from auth.users where id = auth.uid();
  return new;
end $$;

drop trigger if exists article_comments_set_author on public.article_comments;
create trigger article_comments_set_author
  before insert on public.article_comments
  for each row execute function public.set_comment_author();

-- 2. One confirmed booking per date + time (also in schema.sql; repeated here in
--    case the live database was created before it was added). If this fails,
--    there are already duplicate confirmed bookings: cancel one of each pair first.
create unique index if not exists bookings_one_confirmed_per_slot
  on public.bookings (preferred_date, preferred_time) where status = 'confirmed';

-- 3. Checks (read-only): RLS must be on for every table, and the only policies
--    should be the two on article_comments.
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;

select tablename, policyname, roles, cmd from pg_policies where schemaname = 'public' order by 1, 2;
