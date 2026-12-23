-- ============================================================================
-- Client review submissions + cleanup of two unused tables
-- ============================================================================
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- 1. Reviews: visitors can now send a review from Explore › Client Reviews.
--    It waits as "pending" until an admin approves (shown) or rejects it.
--    Reviews the admin adds stay "approved". The email is optional and never
--    shown on the website.
-- 2. Removes "lawyers" (the old Lawyer Accounts list, replaced by
--    lawyer_profiles) and "google_reviews" (the removed Google Reviews
--    feature). Nothing on the website uses them any more.
-- ============================================================================

alter table public.reviews add column if not exists status text not null default 'approved';
alter table public.reviews add column if not exists email  text;
alter table public.reviews add column if not exists source text not null default 'admin';

alter table public.reviews drop constraint if exists reviews_status_check;
alter table public.reviews add constraint reviews_status_check check (status in ('pending', 'approved'));
alter table public.reviews drop constraint if exists reviews_source_check;
alter table public.reviews add constraint reviews_source_check check (source in ('admin', 'client'));

create index if not exists reviews_status_idx on public.reviews (status, created_at desc);

drop table if exists public.lawyers;
drop table if exists public.google_reviews;
