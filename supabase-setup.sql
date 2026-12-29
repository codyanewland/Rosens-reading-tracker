-- Rosen's Reading Tracker: separate private progress for each account
create table if not exists public.chapter_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id text not null,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

alter table public.chapter_progress enable row level security;

drop policy if exists "Users can view their own chapter progress" on public.chapter_progress;
create policy "Users can view their own chapter progress"
on public.chapter_progress for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own chapter progress" on public.chapter_progress;
create policy "Users can insert their own chapter progress"
on public.chapter_progress for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own chapter progress" on public.chapter_progress;
create policy "Users can update their own chapter progress"
on public.chapter_progress for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own chapter progress" on public.chapter_progress;
create policy "Users can delete their own chapter progress"
on public.chapter_progress for delete
to authenticated
using (auth.uid() = user_id);

grant select, insert, update, delete on public.chapter_progress to authenticated;
