create table if not exists public.user_course_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_course_progress enable row level security;

drop policy if exists "Users can read own progress" on public.user_course_progress;
create policy "Users can read own progress"
on public.user_course_progress
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own progress" on public.user_course_progress;
create policy "Users can insert own progress"
on public.user_course_progress
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own progress" on public.user_course_progress;
create policy "Users can update own progress"
on public.user_course_progress
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create table if not exists public.user_question_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  lesson_id text,
  selected_answer jsonb not null,
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);

alter table public.user_question_attempts enable row level security;

create index if not exists user_question_attempts_user_answered_idx
on public.user_question_attempts (user_id, answered_at desc);

drop policy if exists "Users can read own attempts" on public.user_question_attempts;
create policy "Users can read own attempts"
on public.user_question_attempts
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own attempts" on public.user_question_attempts;
create policy "Users can insert own attempts"
on public.user_question_attempts
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create table if not exists public.user_feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('content_unclear', 'question_error', 'pace', 'bug', 'suggestion')),
  message text not null check (char_length(message) between 2 and 1200),
  page_context text,
  created_at timestamptz not null default now()
);

alter table public.user_feedback enable row level security;

create index if not exists user_feedback_created_idx
on public.user_feedback (created_at desc);

drop policy if exists "Users can insert feedback" on public.user_feedback;
create policy "Users can insert feedback"
on public.user_feedback
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read own feedback" on public.user_feedback;
create policy "Users can read own feedback"
on public.user_feedback
for select
to authenticated
using ((select auth.uid()) = user_id);
