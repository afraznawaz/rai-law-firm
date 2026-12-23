-- ============================================================================
-- Case Law library (Explore › Knowledge › Case Law, admin "Case Law")
-- ============================================================================
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. supabase/schema.sql includes this for new projects.
--
-- The case_laws table already exists (empty). This adds what the admin CMS
-- needs: a page address (slug), parties/judges/decision date, draft or
-- published, and an updated_at stamp.
-- ============================================================================

alter table public.case_laws add column if not exists slug          text;
alter table public.case_laws add column if not exists parties       text;
alter table public.case_laws add column if not exists judges        text;
alter table public.case_laws add column if not exists decision_date text;
alter table public.case_laws add column if not exists published     boolean not null default false;
alter table public.case_laws add column if not exists updated_at    timestamptz not null default now();

create unique index if not exists case_laws_slug_key on public.case_laws (slug) where slug is not null;
create index if not exists case_laws_published_idx on public.case_laws (published, year desc, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists case_laws_set_updated_at on public.case_laws;
create trigger case_laws_set_updated_at before update on public.case_laws
  for each row execute function public.set_updated_at();

-- The website reads case law through the backend only (service role).
alter table public.case_laws enable row level security;
