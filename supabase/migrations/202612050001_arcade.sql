begin;
create table public.arcade_players (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 24)
);
create table public.arcade_rounds (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.arcade_players on delete cascade,
  game text not null check (game in ('drift','snake','stack','pairs','breaker','words','lights','cross')),
  seed bigint not null,
  started timestamptz not null default now(),
  score integer check (score >= 0)
);
create index arcade_rounds_leaders on public.arcade_rounds(game,player,score desc) where score is not null;
create table public.arcade_ratings (
  player uuid not null references public.arcade_players on delete cascade,
  game text not null check (game in ('drift','snake','stack','pairs','breaker','words','lights','cross')),
  stars smallint not null check (stars between 1 and 5),
  primary key(player,game)
);
alter table public.arcade_players enable row level security;
alter table public.arcade_rounds enable row level security;
alter table public.arcade_ratings enable row level security;
revoke all on public.arcade_players, public.arcade_rounds, public.arcade_ratings from public, anon, authenticated;
grant select, insert, update on public.arcade_players,public.arcade_rounds,public.arcade_ratings to service_role;
create function public.arcade_leaders(game_id text) returns table(name text, score integer)
language sql stable security invoker set search_path='' as $$
  select p.name,max(r.score) from public.arcade_rounds r join public.arcade_players p on p.id=r.player
  where r.game=game_id and r.score is not null group by p.id,p.name order by max(r.score) desc,p.name,p.id limit 10
$$;
revoke all on function public.arcade_leaders(text) from public,anon,authenticated;
grant execute on function public.arcade_leaders(text) to service_role;
commit;
