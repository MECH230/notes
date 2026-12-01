-- =====================================================================
-- MECH230 notes: student grade reports (run once, after schema.sql)
-- =====================================================================
-- Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again; it will not delete data.
--
-- One row per student per term. "report" holds what the My grades page
-- shows: each homework, quiz and exam, which quizzes were dropped, the
-- averages and the total so far. It is built from the organized
-- gradebook by gradebook_to_sql.py.
--
-- Security (row-level security):
--   * A signed-in student can read only the row with their own email.
--   * An instructor can read every row.
--   * Nobody can add, change or delete rows from the website. Reports
--     are uploaded only from the SQL Editor.
-- =====================================================================

create table if not exists public.grade_reports (
  term        text not null,              -- e.g. 'F26'
  email       text not null check (email = lower(email)),
  report      jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (term, email)
);

alter table public.grade_reports enable row level security;

drop policy if exists "read own report or instructor" on public.grade_reports;
create policy "read own report or instructor"
  on public.grade_reports for select
  to authenticated
  using (
    email = lower((select auth.jwt()) ->> 'email')
    or public.is_instructor()
  );
-- No insert/update/delete policies on purpose.
