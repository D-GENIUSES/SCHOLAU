-- Independent puzzle storage. No battle, academic attempt, or XP changes.
create table private.puzzle_levels (
 id text primary key, game text not null check(game in ('arrows','pairs')),
 ordinal integer not null, version integer not null, width integer not null check(width between 3 and 5),
 cells jsonb not null, enabled boolean not null default true, unique(game,ordinal)
);
create table private.puzzle_runs (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 level_id text not null references private.puzzle_levels(id), moves jsonb not null default '[]',
 completed boolean not null default false, updated_at timestamptz not null default now()
);
create index puzzle_runs_owner on private.puzzle_runs(user_id,updated_at desc);
alter table private.puzzle_levels enable row level security;
alter table private.puzzle_runs enable row level security;
revoke all on private.puzzle_levels, private.puzzle_runs from public,anon,authenticated;
insert into private.puzzle_levels(id,game,ordinal,version,width,cells) values
('arrows-01','arrows',1,1,4,'[3, 3, 3, 0, 3, 3, 1, 0, 3, 0, 0, 3, 2, 3, 1, 1]'::jsonb),
('arrows-02','arrows',2,1,4,'[3, 0, 1, 0, 3, 3, 0, 3, 3, 3, 3, 1, 3, 3, 2, 0]'::jsonb),
('arrows-03','arrows',3,1,4,'[3, 0, 0, 3, 3, 0, 0, 3, 2, 0, 1, 1, 3, 3, 0, 1]'::jsonb),
('arrows-04','arrows',4,1,4,'[3, 0, 2, 1, 3, 0, 1, 0, 3, 0, 1, 1, 2, 3, 2, 1]'::jsonb),
('arrows-05','arrows',5,1,4,'[0, 0, 0, 1, 3, 0, 1, 2, 3, 1, 2, 1, 3, 3, 2, 2]'::jsonb),
('arrows-06','arrows',6,1,4,'[3, 0, 0, 0, 3, 3, 0, 3, 3, 2, 0, 2, 2, 1, 2, 1]'::jsonb),
('arrows-07','arrows',7,1,5,'[0, 0, 1, 1, 0, 0, 2, 0, 1, 0, 3, 1, 1, 0, 0, 3, 2, 1, 0, 1, 0, 2, 2, 2, 1]'::jsonb),
('arrows-08','arrows',8,1,5,'[3, 1, 1, 1, 1, 3, 0, 3, 1, 0, 0, 2, 2, 1, 1, 3, 2, 1, 1, 0, 0, 2, 2, 2, 0]'::jsonb),
('arrows-09','arrows',9,1,5,'[0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 3, 1, 1, 1, 3, 3, 0, 1, 1, 3, 2, 3, 2, 2]'::jsonb),
('arrows-10','arrows',10,1,5,'[0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 3, 0, 1, 1, 1, 3, 3, 2, 1, 1, 2, 1, 2, 2, 2]'::jsonb),
('arrows-11','arrows',11,1,5,'[0, 0, 1, 1, 0, 3, 3, 3, 3, 0, 3, 2, 1, 1, 1, 2, 3, 0, 0, 1, 3, 2, 3, 2, 1]'::jsonb),
('arrows-12','arrows',12,1,5,'[0, 1, 0, 0, 1, 0, 3, 0, 1, 0, 0, 3, 3, 1, 0, 3, 2, 0, 2, 0, 3, 2, 0, 2, 1]'::jsonb),
('pairs-01','pairs',1,1,4,'[1, 0, 2, 4, 4, 0, 2, 5, 3, 5, 1, 3]'::jsonb),
('pairs-02','pairs',2,1,4,'[3, 0, 3, 1, 2, 5, 4, 2, 4, 1, 0, 5]'::jsonb),
('pairs-03','pairs',3,1,4,'[0, 1, 5, 2, 3, 4, 0, 3, 4, 1, 2, 5]'::jsonb),
('pairs-04','pairs',4,1,4,'[1, 4, 2, 3, 0, 2, 3, 5, 0, 4, 1, 5]'::jsonb),
('pairs-05','pairs',5,1,4,'[4, 2, 0, 5, 0, 1, 1, 3, 3, 5, 4, 2]'::jsonb),
('pairs-06','pairs',6,1,4,'[0, 2, 0, 5, 3, 3, 4, 1, 1, 5, 2, 4]'::jsonb),
('pairs-07','pairs',7,1,4,'[5, 0, 1, 3, 2, 5, 1, 0, 3, 4, 2, 4]'::jsonb),
('pairs-08','pairs',8,1,4,'[0, 4, 3, 5, 2, 4, 5, 3, 1, 0, 1, 2]'::jsonb),
('pairs-09','pairs',9,1,4,'[2, 3, 3, 4, 5, 1, 0, 4, 2, 1, 5, 0]'::jsonb),
('pairs-10','pairs',10,1,4,'[3, 3, 0, 1, 2, 1, 4, 4, 5, 2, 5, 0]'::jsonb),
('pairs-11','pairs',11,1,4,'[0, 4, 2, 5, 4, 2, 1, 3, 1, 3, 5, 0]'::jsonb),
('pairs-12','pairs',12,1,4,'[3, 5, 4, 2, 1, 1, 0, 4, 3, 0, 2, 5]'::jsonb);
create function public.get_puzzle_library_v1() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); result jsonb;
begin
 select jsonb_build_object(
 'levels',coalesce((select jsonb_agg(jsonb_build_object('id',id,'game',game,'ordinal',ordinal,'version',version,'width',width,'cells',cells) order by game,ordinal) from private.puzzle_levels where enabled),'[]'::jsonb),
 'runs',coalesce((select jsonb_agg(to_jsonb(r)-'user_id') from (
 select distinct on (r.level_id) r.* from private.puzzle_runs r where user_id=u order by r.level_id,updated_at desc,id
 ) r),'[]'::jsonb),
 'progress',coalesce((select jsonb_agg(to_jsonb(p)) from (select level_id,min(jsonb_array_length(moves)) as best_moves from private.puzzle_runs where user_id=u and completed group by level_id) p),'[]'::jsonb)) into result;
 return result;
end $$;
create function public.save_puzzle_run_v1(p_id uuid,p_level_id text,p_moves jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 u uuid := private.require_user(); l private.puzzle_levels; prior private.puzzle_runs;
 removed integer[] := '{}'; matched integer[] := '{}'; opened integer := null;
 item jsonb; idx integer; direction integer; dx integer; dy integer; x integer; y integer;
 total integer; done boolean; result private.puzzle_runs;
begin
 if p_id is null or p_level_id is null or p_moves is null or jsonb_typeof(p_moves)<>'array' then
 perform private.raise_error('VALIDATION_FAILED','Invalid puzzle save.'); end if;
 if jsonb_array_length(p_moves)>256 or octet_length(p_moves::text)>2048 then
 perform private.raise_error('VALIDATION_FAILED','Move limit reached.'); end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,1709));
 select * into l from private.puzzle_levels where id=p_level_id and enabled;
 if not found then perform private.raise_error('NOT_FOUND','Puzzle unavailable.'); end if;
 select * into prior from private.puzzle_runs where id=p_id;
 if found then
 if prior.user_id<>u or prior.level_id<>p_level_id then perform private.raise_error('FORBIDDEN'); end if;
 if prior.moves=p_moves then return to_jsonb(prior)-'user_id'; end if;
 if prior.completed or jsonb_array_length(p_moves)<jsonb_array_length(prior.moves) or
 exists(select 1 from jsonb_array_elements(prior.moves) with ordinality a(v,n) where p_moves->(a.n::int-1)<>a.v) then
 perform private.raise_error('STALE_REVISION','This game was updated in another tab. Reload to continue.'); end if;
 else
 if (select count(*) from private.puzzle_runs where user_id=u and updated_at>now()-interval '1 minute')>=20 then
 perform private.raise_error('RATE_LIMITED','Please wait before starting another game.'); end if;
 end if;
 total:=jsonb_array_length(l.cells);
 for item in select value from jsonb_array_elements(p_moves) loop
 if jsonb_typeof(item)<>'number' or item::text !~ '^[0-9]{1,2}$' then perform private.raise_error('VALIDATION_FAILED','Invalid move.'); end if;
 idx:=(item::text)::integer;
 if idx<0 or idx>=total then perform private.raise_error('VALIDATION_FAILED','Invalid cell.'); end if;
 if l.game='arrows' then
 if idx=any(removed) then perform private.raise_error('VALIDATION_FAILED','Arrow already removed.'); end if;
 direction:=(l.cells->>idx)::integer;
 dx:=case direction when 1 then 1 when 3 then -1 else 0 end;
 dy:=case direction when 0 then -1 when 2 then 1 else 0 end;
 x:=idx%l.width+dx;y:=idx/l.width+dy;
 while x>=0 and x<l.width and y>=0 and y<total/l.width loop
 if not ((y*l.width+x)=any(removed)) then perform private.raise_error('VALIDATION_FAILED','Arrow blocked.'); end if;
 x:=x+dx;y:=y+dy;
 end loop;
 removed:=array_append(removed,idx);
 else
 if idx=any(matched) or idx=opened then perform private.raise_error('VALIDATION_FAILED','Invalid card.'); end if;
 if opened is null then opened:=idx;
 else
 if l.cells->opened=l.cells->idx then matched:=array_append(array_append(matched,opened),idx); end if;
 opened:=null;
 end if;
 end if;
 end loop;
 done:=case when l.game='arrows' then cardinality(removed)=total else cardinality(matched)=total end;
 insert into private.puzzle_runs(id,user_id,level_id,moves,completed) values(p_id,u,p_level_id,p_moves,done)
 on conflict(id) do update set moves=excluded.moves,completed=excluded.completed,updated_at=clock_timestamp()
 where puzzle_runs.user_id=u and puzzle_runs.level_id=p_level_id
 returning * into result;
 if not found then perform private.raise_error('FORBIDDEN'); end if;
 return to_jsonb(result)-'user_id';
end $$;
revoke all on function public.get_puzzle_library_v1(),public.save_puzzle_run_v1(uuid,text,jsonb) from public,anon;
grant execute on function public.get_puzzle_library_v1(),public.save_puzzle_run_v1(uuid,text,jsonb) to authenticated;
