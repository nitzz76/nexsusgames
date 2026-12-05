begin;
alter table public.arcade_rounds drop constraint arcade_rounds_game_check,
  add constraint arcade_rounds_game_check check (game in (
    'drift','snake','stack','pairs','breaker','words','lights','cross',
    'runner','hoop','pong','merge','mines'));
alter table public.arcade_ratings drop constraint arcade_ratings_game_check,
  add constraint arcade_ratings_game_check check (game in (
    'drift','snake','stack','pairs','breaker','words','lights','cross',
    'runner','hoop','pong','merge','mines'));
commit;
