update private.puzzle_levels set enabled=false, ordinal=ordinal+100 where game='arrows';
alter table private.puzzle_levels drop constraint if exists puzzle_levels_width_check;
alter table private.puzzle_levels add constraint puzzle_levels_width_check check(width between 3 and 14);

insert into private.puzzle_levels(id,game,ordinal,version,width,cells) values
('arrows-maze-01','arrows',1,2,4,'[3,0,0,1,3,1,0,1,3,0,1,1,3,1,2,1,2,2,2,2]'::jsonb),
('arrows-maze-02','arrows',2,2,5,'[3,0,0,0,0,3,3,1,2,1,3,3,2,3,1,3,1,1,2,1,3,2,2,3,1,3,2,2,2,1]'::jsonb),
('arrows-maze-03','arrows',3,2,6,'[0,0,0,0,0,1,3,3,0,3,0,1,3,0,3,0,1,1,3,3,1,0,0,1,3,0,1,2,1,1,3,2,3,3,1,1,3,2,2,2,2,1]'::jsonb),
('arrows-maze-04','arrows',4,2,7,'[0,0,0,0,0,0,0,3,0,0,3,0,1,1,3,3,2,3,0,0,1,3,0,3,0,2,0,1,3,2,3,3,1,0,1,3,2,1,2,1,1,1,3,1,0,2,2,1,1,3,2,2,2,2,2,2]'::jsonb),
('arrows-maze-05','arrows',5,2,8,'[0,0,0,0,0,0,0,0,3,2,0,0,1,0,0,1,3,3,0,0,0,1,2,1,3,3,0,0,3,2,3,1,3,1,0,0,3,1,2,1,3,0,3,2,0,3,3,1,3,3,0,1,1,0,1,1,3,3,2,2,0,3,2,1,2,2,2,2,2,2,2,1]'::jsonb),
('arrows-maze-06','arrows',6,2,9,'[0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,1,1,3,3,2,2,0,3,0,1,1,3,2,3,2,2,3,2,3,1,3,1,2,2,1,2,2,1,1,3,3,2,2,0,2,1,0,1,3,3,2,2,2,3,1,1,1,3,3,2,2,1,1,0,0,1,3,2,2,1,2,2,2,1,1,2,2,2,2,2,2,2,2,2]'::jsonb),
('arrows-maze-07','arrows',7,2,10,'[0,0,0,0,0,0,0,0,0,1,3,0,2,3,3,1,1,1,0,1,3,2,3,1,0,0,2,1,1,1,3,3,1,0,2,0,1,0,1,1,3,2,0,1,1,0,3,3,0,1,3,3,1,1,1,2,1,1,0,1,3,3,1,1,2,1,0,1,1,1,3,3,3,0,1,1,1,1,1,1,3,3,0,3,0,3,2,0,1,1,3,2,2,1,1,2,2,2,0,1,2,2,2,2,2,2,2,2,2,1]'::jsonb),
('arrows-maze-08','arrows',8,2,11,'[0,0,0,0,0,0,0,0,0,0,1,3,0,0,3,0,0,0,1,0,0,1,3,3,0,1,0,0,0,0,3,0,1,3,3,3,0,1,2,3,3,0,1,1,3,1,1,0,0,2,1,1,0,1,1,3,0,3,1,2,3,1,1,2,0,1,3,0,0,3,1,2,3,3,1,0,1,3,3,0,1,2,2,1,2,3,1,1,3,0,0,3,2,1,2,2,0,1,1,3,0,2,3,3,2,2,1,1,2,1,3,0,3,2,3,3,1,2,2,1,1,2,2,2,2,2,2,2,2,2,2,1]'::jsonb),
('arrows-maze-09','arrows',9,2,12,'[0,0,0,0,0,0,0,0,0,0,0,0,3,3,1,2,0,0,2,1,2,0,0,1,3,0,0,1,0,0,3,0,2,0,1,1,3,0,1,1,1,0,1,0,1,0,0,1,3,0,2,3,3,3,0,2,0,1,0,1,3,1,2,1,1,1,0,2,0,0,1,1,3,3,3,1,1,1,2,2,0,0,1,1,3,2,3,1,2,2,3,2,0,0,3,1,3,1,1,0,2,1,2,1,0,2,0,1,3,0,3,3,1,2,1,2,2,3,1,1,3,3,2,3,3,2,2,3,1,2,0,1,3,0,3,2,3,3,2,0,2,3,0,1,3,3,2,1,2,2,1,2,1,2,0,1,2,2,2,2,2,2,2,2,2,2,2,2]'::jsonb),
('arrows-maze-10','arrows',10,2,13,'[0,0,0,0,0,0,0,0,0,0,0,0,1,3,0,0,0,3,3,1,0,0,0,0,0,1,3,3,0,2,3,0,0,3,0,0,1,1,1,3,3,2,3,0,3,3,3,0,3,0,1,1,3,0,3,1,2,1,2,0,0,0,0,0,1,3,3,3,3,1,0,1,0,0,3,3,1,1,3,3,3,0,0,3,1,2,2,2,0,1,1,3,3,3,0,2,0,3,3,2,1,0,1,1,3,3,0,3,1,2,2,2,3,0,3,1,1,3,3,1,0,2,3,2,2,1,2,0,0,1,3,0,2,3,3,2,2,3,0,1,2,1,1,3,0,2,2,1,2,2,1,0,2,3,1,1,3,3,2,1,0,1,1,1,0,1,1,0,1,3,2,1,1,1,2,2,3,3,3,3,1,1,3,2,2,2,2,2,2,2,2,2,2,2,2]'::jsonb),
('arrows-maze-11','arrows',11,2,14,'[0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,0,1,0,3,0,0,0,1,2,1,0,1,1,3,3,3,3,1,2,0,0,0,2,0,1,1,1,3,1,2,0,3,1,0,0,0,1,1,0,1,1,3,3,1,2,0,3,1,0,0,2,1,2,1,1,3,0,3,3,2,0,3,3,3,2,0,1,2,1,3,2,3,0,3,3,3,3,3,2,0,3,1,1,3,3,0,3,3,3,3,3,3,2,3,2,1,1,3,3,2,3,2,3,0,3,3,3,2,3,1,1,3,2,3,0,3,0,3,2,3,3,2,1,1,1,3,2,1,2,3,2,0,3,3,0,1,1,2,1,3,3,0,2,0,3,3,3,2,0,0,2,1,1,3,3,0,1,1,1,2,2,3,0,0,1,2,1,3,0,0,1,1,2,2,1,1,0,0,2,3,1,3,0,0,3,3,3,1,1,1,1,0,3,0,1,3,1,1,2,0,2,2,2,3,2,1,0,1,1,3,2,2,2,2,2,2,2,2,2,2,2,2,1]'::jsonb),
('arrows-maze-12','arrows',12,2,14,'[3,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,3,0,3,0,0,1,0,2,0,3,0,1,3,3,0,0,1,1,2,0,1,2,3,3,2,1,3,0,1,2,0,1,1,0,0,1,2,0,3,1,3,3,2,3,0,3,3,3,3,0,1,2,0,1,3,3,1,2,2,3,3,0,0,3,0,1,1,1,3,3,3,3,2,2,0,0,1,0,1,1,1,1,3,3,2,3,2,2,0,1,0,1,0,1,1,1,3,2,3,0,3,1,0,0,0,0,3,1,1,1,3,1,2,1,1,1,1,0,1,1,0,2,0,1,3,2,3,1,1,1,1,1,0,2,2,3,1,1,3,2,2,0,1,1,2,3,1,2,1,1,0,1,3,2,1,1,2,2,3,1,2,1,2,1,1,1,3,2,3,3,2,2,1,0,1,2,2,1,1,1,3,2,0,2,3,1,1,1,2,2,1,1,2,1,3,3,2,3,1,2,0,3,2,1,2,2,3,1,3,3,1,1,0,1,2,2,3,2,3,2,1,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2]'::jsonb);

create or replace function public.save_puzzle_run_v1(p_id uuid,p_level_id text,p_moves jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 u uuid := private.require_user(); l private.puzzle_levels; prior private.puzzle_runs;
 removed integer[] := '{}'; matched integer[] := '{}'; opened integer := null;
 item jsonb; idx integer; current_idx integer; direction integer; dx integer; dy integer; x integer; y integer;
 route_seen integer[] := '{}'; total integer; done boolean; result private.puzzle_runs;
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
 if jsonb_typeof(item)<>'number' or item::text !~ '^[0-9]{1,3}$' then perform private.raise_error('VALIDATION_FAILED','Invalid move.'); end if;
 idx:=(item::text)::integer;
 if idx<0 or idx>=total then perform private.raise_error('VALIDATION_FAILED','Invalid cell.'); end if;
 if l.game='arrows' then
 if idx=any(removed) then perform private.raise_error('VALIDATION_FAILED','Arrow already removed.'); end if;
 if l.version>=2 then
 current_idx:=idx;route_seen:=array[idx];
 loop
 direction:=(l.cells->>current_idx)::integer;
 if direction<0 or direction>3 then perform private.raise_error('VALIDATION_FAILED','Invalid arrow direction.'); end if;
 dx:=case direction when 1 then 1 when 3 then -1 else 0 end;
 dy:=case direction when 0 then -1 when 2 then 1 else 0 end;
 x:=current_idx%l.width+dx;y:=current_idx/l.width+dy;
 if x<0 or x>=l.width or y<0 or y>=total/l.width then exit; end if;
 current_idx:=y*l.width+x;
 if current_idx=any(route_seen) then perform private.raise_error('VALIDATION_FAILED','Arrow path loops.'); end if;
 if not (current_idx=any(removed)) then perform private.raise_error('VALIDATION_FAILED','Arrow blocked.'); end if;
 route_seen:=array_append(route_seen,current_idx);
 end loop;
 else
 direction:=(l.cells->>idx)::integer;
 if direction<0 or direction>3 then perform private.raise_error('VALIDATION_FAILED','Invalid arrow direction.'); end if;
 dx:=case direction when 1 then 1 when 3 then -1 else 0 end;
 dy:=case direction when 0 then -1 when 2 then 1 else 0 end;
 x:=idx%l.width+dx;y:=idx/l.width+dy;
 while x>=0 and x<l.width and y>=0 and y<total/l.width loop
 if not ((y*l.width+x)=any(removed)) then perform private.raise_error('VALIDATION_FAILED','Arrow blocked.'); end if;
 x:=x+dx;y:=y+dy;
 end loop;
 end if;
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
