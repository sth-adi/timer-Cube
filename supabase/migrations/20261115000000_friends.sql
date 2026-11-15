-- Friends: one-way follows, and an opt-in switch for letting followers read an account's solves.
--
--  * public_stats.visible_to_followers — the owner's switch. Defaults to false, so no existing
--    account's solves become readable until its owner turns this on (Friends page).
--  * follows — who follows whom. Anyone signed in can follow any account by username (one-way, no
--    approval); a follower sees nothing beyond what the followee's switch allows.
--  * Two extra SELECT policies on solves and sessions: a follower may read the rows of an account
--    that has the switch on. The owner-only policies are untouched, and nobody but the owner can
--    ever write another account's rows.
--
-- Safe to run more than once.

alter table public.public_stats add column if not exists visible_to_followers boolean not null default false;

create table if not exists public.follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  followee_id uuid not null references auth.users (id) on delete cascade,
  created_at  bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create index if not exists follows_followee_idx on public.follows (followee_id);

alter table public.follows enable row level security;

drop policy if exists "follows are visible to both sides" on public.follows;
create policy "follows are visible to both sides" on public.follows
  for select using (auth.uid() = follower_id or auth.uid() = followee_id);

drop policy if exists "users follow as themselves" on public.follows;
create policy "users follow as themselves" on public.follows
  for insert with check (auth.uid() = follower_id);

drop policy if exists "users unfollow as themselves" on public.follows;
create policy "users unfollow as themselves" on public.follows
  for delete using (auth.uid() = follower_id);

-- True when the signed-in user follows `owner` and `owner` has the switch on. A function (rather than
-- the same subquery in each policy) so the rule is written once; security definer so it can read
-- public_stats/follows without the caller needing those policies to match.
create or replace function public.can_read_friend_data(owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.follows f
    join public.public_stats p on p.user_id = f.followee_id
    where f.follower_id = auth.uid()
      and f.followee_id = owner
      and p.visible_to_followers
  );
$$;

revoke all on function public.can_read_friend_data(uuid) from public;
grant execute on function public.can_read_friend_data(uuid) to authenticated;

drop policy if exists "Followers read visible solves" on public.solves;
create policy "Followers read visible solves" on public.solves
  for select using (public.can_read_friend_data(user_id));

drop policy if exists "Followers read visible sessions" on public.sessions;
create policy "Followers read visible sessions" on public.sessions
  for select using (public.can_read_friend_data(user_id));
