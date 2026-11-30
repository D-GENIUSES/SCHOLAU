-- Individual winding arrows matching the reference; preserve previous runs.
alter table private.puzzle_levels add column height integer, add column paths jsonb;
alter table private.puzzle_levels drop constraint if exists puzzle_levels_width_check;
alter table private.puzzle_levels add constraint puzzle_levels_width_check check(width between 3 and 14);
update private.puzzle_levels set enabled=false,ordinal=ordinal+100 where game='arrows';
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values
('arrows-path-01','arrows',1,3,5,6,'[2, 2, 3, 1, 3, 0, 2, 3]'::jsonb,'[[2, 7, 12, 17, 22], [11, 6, 1, 0, 5], [23, 28, 27, 26, 25], [14, 13, 18, 19], [20, 21, 16, 15], [4, 9, 8, 3], [24, 29], [10]]'::jsonb),
('arrows-path-02','arrows',2,3,6,7,'[3, 3, 0, 2, 2, 2, 3, 0, 1]'::jsonb,'[[26, 20, 19, 25, 31, 30], [1, 2, 3, 9, 8, 7], [24, 18, 12, 6, 0], [16, 10, 11, 17, 23], [22, 21, 27, 33, 39], [40, 34, 28, 29, 35, 41], [32, 38, 37, 36], [4], [5]]'::jsonb),
('arrows-path-03','arrows',3,3,7,8,'[3, 0, 1, 3, 1, 3, 1, 0, 0, 3, 3, 0]'::jsonb,'[[27, 20, 13, 6, 5, 4], [26, 33, 32, 25, 24, 17], [52, 51, 50, 49, 42, 43], [7, 0, 1, 8, 15, 14], [34, 41, 40, 47, 48], [23, 30, 29, 36, 35], [38, 39, 46, 53, 54, 55], [12, 19, 18, 11, 10, 3], [16, 9], [22, 21], [28], [2]]'::jsonb),
('arrows-path-04','arrows',4,3,8,9,'[3, 3, 1, 2, 1, 3, 1, 1, 1, 1, 3, 3, 1, 1]'::jsonb,'[[52, 44, 36, 35, 27, 26, 25], [46, 45, 53, 54, 55, 63, 62], [32, 24, 16, 8, 0, 1, 2], [65, 66, 67, 68, 60, 61, 69], [31, 30, 29, 21, 20, 12, 13], [56, 48, 49, 50, 51, 43, 42], [15, 14, 22, 23], [19, 11, 3, 4, 5, 6, 7], [37, 38], [47], [64], [33, 41, 40], [70, 71], [39]]'::jsonb),
('arrows-path-05','arrows',5,3,9,10,'[1, 3, 0, 0, 3, 3, 0, 0, 3, 2, 0, 3, 1, 0, 2, 0, 1]'::jsonb,'[[1, 10, 9, 18, 27, 36, 37], [84, 85, 86, 87, 78, 77, 76], [44, 43, 42, 51, 50, 41, 32], [47, 38, 39, 48, 49, 40, 31], [88, 89, 80, 71, 62, 61, 60], [75, 74, 73, 64, 55, 46, 45], [24, 33, 34, 35, 26, 17, 8], [20, 21, 22, 23, 14, 13, 4], [54], [63, 72], [2, 11, 12, 3], [83, 82], [52], [5, 6, 15, 16, 7], [81], [0], [53]]'::jsonb),
('arrows-path-06','arrows',6,3,10,11,'[0, 0, 0, 3, 2, 2, 2, 2, 3, 3, 0, 2, 2, 0, 3, 0, 3, 2, 1]'::jsonb,'[[28, 27, 26, 25, 24, 23, 13, 3], [84, 94, 104, 103, 102, 101, 91, 81], [69, 59, 49, 39, 29, 19, 18, 8], [64, 65, 75, 76, 66, 67, 57, 56], [62, 52, 42, 32, 22, 21, 20, 30], [72, 71, 61, 60, 70, 80, 90, 100], [68, 78, 88, 89, 99, 98, 108], [95, 85, 86, 87, 97, 96, 106], [2, 12, 11, 1, 0], [31, 41, 51, 50], [14, 4, 5, 15, 16, 17, 7], [105], [109], [9], [40], [6], [10], [107], [79]]'::jsonb),
('arrows-path-07','arrows',7,3,10,12,'[2, 2, 3, 3, 0, 1, 2, 2, 0, 1, 3, 2, 1, 3, 0, 1, 1, 0, 1, 0]'::jsonb,'[[61, 71, 81, 91, 92, 82, 83, 93], [108, 109, 99, 89, 79, 78, 77, 87], [12, 11, 10, 20, 30, 31, 41, 40], [35, 36, 37, 38, 48, 58, 57], [52, 53, 43, 42, 32, 33, 34, 24], [4, 14, 15, 25, 26, 16, 6, 7], [51, 50, 60, 70, 80, 90, 100, 110], [46, 45, 44, 54, 55, 65, 64, 74], [18, 17, 27, 28, 29, 19], [105, 104, 114, 115, 116, 117, 118, 119], [23, 13, 3, 2], [101, 111, 112, 102, 103, 113], [66, 67, 68, 69], [1, 0], [9], [59], [39], [8], [49], [5]]'::jsonb),
('arrows-path-08','arrows',8,3,11,13,'[2, 3, 1, 2, 3, 3, 2, 0, 1, 0, 1, 0, 2, 3, 0, 1, 3, 3, 1, 3, 3]'::jsonb,'[[50, 39, 28, 17, 6, 7, 18, 29, 40], [57, 58, 47, 48, 37, 36, 25, 24, 23], [12, 11, 22, 33, 44, 55, 56, 67, 68], [92, 81, 82, 83, 94, 93, 104, 105, 116], [89, 88, 77, 78, 79, 80, 91, 102, 101], [134, 135, 136, 125, 124, 113, 112, 111, 110], [114, 115, 126, 137, 138, 139, 128, 129, 140], [61, 72, 71, 70, 59, 60, 49, 38, 27], [87, 76, 75, 86, 85, 74, 73, 62, 63], [42, 43, 54, 53, 52, 41, 30, 19, 8], [141, 130, 119, 118, 117, 106, 107], [0, 1, 2, 3, 4, 15, 16, 5], [108, 97, 98, 109, 120, 131], [123, 122], [9, 20, 31, 32, 21, 10], [142], [100, 99], [133, 132], [64, 65], [66], [121]]'::jsonb),
('arrows-path-09','arrows',9,3,12,14,'[0, 0, 0, 0, 1, 2, 1, 3, 1, 1, 1, 1, 3, 3, 2, 3, 1, 3, 0, 2, 3, 3]'::jsonb,'[[118, 106, 105, 117, 129, 130, 131, 119, 107], [66, 78, 90, 91, 92, 80, 79, 67, 55], [104, 103, 115, 127, 126, 125, 124, 112, 100], [72, 60, 48, 49, 61, 73, 85, 86, 74], [30, 29, 28, 27, 15, 3, 4, 16, 17], [121, 122, 134, 135, 136, 148, 147, 146, 158], [9, 8, 7, 6, 18, 19, 31, 43, 44], [63, 62, 50, 51, 52, 53, 54, 42, 41], [140, 139, 151, 152, 153, 154, 142, 143], [10, 11, 23, 35, 47, 46, 58, 59], [159, 160, 161, 162, 163, 164, 165, 166], [95, 94, 93, 81, 69, 70, 71], [12, 13, 1, 2, 14, 26, 25, 37, 36], [101, 89, 77, 76, 88, 87, 99, 111, 110], [84, 96, 97, 109, 108, 120], [156, 157, 145, 133, 132], [82, 83], [24], [5], [155, 167], [0], [144]]'::jsonb),
('arrows-path-10','arrows',10,3,13,15,'[0, 1, 0, 0, 2, 1, 1, 1, 3, 2, 1, 0, 1, 1, 2, 3, 1, 3, 0, 1, 3, 3, 3]'::jsonb,'[[133, 134, 135, 136, 137, 138, 139, 152, 153, 140], [30, 31, 44, 45, 32, 19, 18, 5, 6, 7], [14, 13, 26, 27, 40, 53, 54, 41, 42, 29], [75, 62, 49, 48, 35, 36, 37, 50, 51, 38], [67, 66, 79, 78, 91, 92, 105, 118, 119, 132], [146, 147, 148, 149, 162, 161, 160, 173, 174, 175], [165, 178, 191, 192, 193, 194, 181, 180, 167, 168], [64, 77, 90, 89, 88, 101, 100, 99, 112, 113], [163, 176, 177, 190, 189, 188, 187, 186, 185, 184], [104, 117, 130, 131, 144, 143, 156, 169], [69, 70, 83, 96, 95, 94, 107, 120, 121], [85, 86, 87, 74, 61, 60, 47, 34], [24, 23, 22, 21, 8, 9, 10], [142, 155, 154, 141, 128, 129], [158, 159, 172, 171, 170, 183], [3, 4, 17, 16, 15, 2, 1, 0], [103, 102, 115, 116], [39], [25], [11, 12], [65], [182], [52]]'::jsonb),
('arrows-path-11','arrows',11,3,14,17,'[1, 1, 1, 0, 1, 2, 3, 2, 0, 2, 3, 1, 0, 3, 2, 0, 2, 2, 3, 3, 3, 0, 3, 3, 3, 3, 0, 2]'::jsonb,'[[61, 47, 48, 62, 76, 77, 78, 79, 65, 66], [193, 192, 178, 177, 191, 190, 176, 175, 161, 162], [209, 208, 222, 221, 220, 219, 233, 234, 235, 236], [97, 111, 125, 139, 153, 167, 181, 195, 194, 180], [36, 22, 8, 9, 23, 24, 10, 11, 25, 26], [33, 34, 35, 21, 7, 6, 5, 4, 3, 17], [182, 168, 169, 183, 184, 185, 171, 170, 156, 155], [149, 148, 147, 133, 119, 118, 117, 116, 130], [74, 88, 89, 103, 102, 101, 100, 86, 72, 58], [226, 227, 213, 199, 200, 201, 187, 173, 174, 188], [84, 98, 99, 113, 114, 128, 142, 141, 127, 126], [82, 83, 69, 68, 54, 53, 39, 40], [29, 15, 14, 28, 42, 43, 44, 30, 16], [225, 224, 210, 211, 212, 198, 197], [215, 214, 228, 229, 230, 216, 202, 203, 217], [55, 41, 27], [207, 206, 205, 204, 218, 232], [223, 237], [2, 1, 0], [85, 71, 70], [57, 56], [13], [140], [112], [196], [154], [12], [231]]'::jsonb),
('arrows-path-12','arrows',12,3,14,18,'[1, 1, 3, 3, 1, 3, 0, 3, 1, 0, 2, 3, 1, 0, 3, 3, 3, 3, 2, 3, 0, 1, 3, 3, 2, 3, 0, 0, 0]'::jsonb,'[[87, 101, 100, 86, 72, 73, 74, 75, 61, 47, 48], [30, 44, 58, 59, 60, 46, 32, 33, 34, 20, 21], [245, 231, 232, 233, 219, 218, 204, 205, 191, 190, 189], [64, 65, 66, 67, 53, 39, 25, 26, 27, 13, 12], [153, 152, 151, 137, 123, 109, 108, 107, 93, 94, 95], [187, 186, 172, 171, 170, 169, 155, 156, 157, 143, 142], [226, 227, 213, 212, 198, 184, 183, 197, 196, 182, 168], [243, 244, 230, 229, 228, 242, 241, 240, 239, 238], [124, 138, 139, 125, 111, 97, 83, 69, 68, 54, 55], [14, 28, 42, 56, 70, 84, 98, 112, 113, 99, 85], [166, 167, 181, 195, 209, 208, 194, 193, 207, 206, 220], [36, 50, 51, 37, 23, 9, 8, 7, 6], [246, 247, 248, 234, 235, 249, 250], [71, 57, 43, 29, 15, 16, 17, 18, 19, 5], [147, 161, 162, 148, 134, 133, 132, 131], [4, 3, 2, 1], [224, 225, 211, 210], [146, 160, 174, 173, 159, 145, 144, 130, 129], [236, 222, 223, 237], [89, 88, 102, 103, 117, 116, 115, 114, 128, 127, 126], [52], [40, 41], [141, 140], [0], [251], [154], [38, 24], [11], [10]]'::jsonb);
create or replace function public.get_puzzle_library_v1() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.require_user(); result jsonb;
begin
 select jsonb_build_object(
 'levels',coalesce((select jsonb_agg(jsonb_build_object('id',id,'game',game,'ordinal',ordinal,'version',version,'width',width,'cells',cells,'height',height,'paths',paths) order by game,ordinal) from private.puzzle_levels where enabled),'[]'::jsonb),
 'runs',coalesce((select jsonb_agg(to_jsonb(r)-'user_id') from (
 select distinct on (r.level_id) r.* from private.puzzle_runs r where user_id=u order by r.level_id,updated_at desc,id
 ) r),'[]'::jsonb),
 'progress',coalesce((select jsonb_agg(to_jsonb(p)) from (select level_id,min(jsonb_array_length(moves)) as best_moves from private.puzzle_runs where user_id=u and completed group by level_id) p),'[]'::jsonb)) into result;
 return result;
end $$;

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
 if l.version>=3 then
 current_idx:=(l.paths->idx->>(jsonb_array_length(l.paths->idx)-1))::integer;
 direction:=(l.cells->>idx)::integer;
 dx:=case direction when 1 then 1 when 3 then -1 else 0 end;
 dy:=case direction when 0 then -1 when 2 then 1 else 0 end;
 x:=current_idx%l.width+dx;y:=current_idx/l.width+dy;
 while x>=0 and x<l.width and y>=0 and y<l.height loop
 if exists(select 1 from jsonb_array_elements(l.paths) with ordinality a(points,n),lateral jsonb_array_elements_text(a.points) p(point)
 where not ((a.n::integer-1)=any(removed)) and p.point::integer=y*l.width+x) then
 perform private.raise_error('VALIDATION_FAILED','Another arrow is blocking this path.'); end if;
 x:=x+dx;y:=y+dy;
 end loop;
 elsif l.version>=2 then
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
