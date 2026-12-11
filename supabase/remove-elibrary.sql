-- ============================================================================
-- Optional clean-up after removing the E-Library from the website.
-- Deletes the e-library tables, their data and the view-counter function.
-- This cannot be undone: export the tables first if you might want the data.
-- Run in Supabase Dashboard > SQL Editor.
-- ============================================================================
drop function if exists public.increment_elib_views(text);
drop table if exists public.elibrary_comments;
drop table if exists public.elibrary_posts;
