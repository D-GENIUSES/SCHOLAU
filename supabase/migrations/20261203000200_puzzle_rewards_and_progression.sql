-- Add game rewards and new immutable boards; retain historical runs.
alter table private.point_rules drop constraint point_rules_code_check;
alter table private.point_rules add constraint point_rules_code_check check(code in ('lesson_complete','review_correct','practice_first','mock_first','battle_win','battle_draw','battle_loss','signup_welcome','admin_manual','puzzle_complete'));
alter table public.points_ledger drop constraint points_ledger_source_type_check;
alter table public.points_ledger add constraint points_ledger_source_type_check check(source_type in ('lesson','review','practice','mock','battle','correction','signup','admin','puzzle'));
insert into private.point_rules(code,version,amount,daily_cap,policy,effective_from) values('puzzle_complete',1,5,null,'{"once_per_game_level":true}',now());
update private.puzzle_levels set enabled=false,ordinal=ordinal+1000 where enabled and (game='arrows' or (game='pairs' and ordinal>=10));
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-01','arrows',1,3,7,8,'[2,3,1,3,1,1,0,1,3,3,2,1,3,1,0,0,3,0,1]'::jsonb,'[[35,36,37,38,45],[18,17,10,3,2],[51,52,53,54,55],[24,23,22,15,14],[30,31,32,39,40],[25,26,33,34],[27,20,19,12,5],[46,47],[9,8,7],[1,0],[50,43,42,49],[13],[29,28],[41],[6],[11],[21],[4],[48]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-02','arrows',2,3,8,9,'[3,1,1,2,2,3,1,3,1,1,3,2,3,1,0,1,3,1,1,0]'::jsonb,'[[48,49,50,58,66,65],[1,0,8,16,17,18],[19,20,21,22,30,31],[70,69,68,60,59,67],[36,44,45,46,47,55],[42,34,26,25,24],[9,10,11,12],[32,33,41,40],[61,62,63],[4,5,13,14,6,7],[57],[71],[56],[27,28,29,37,38],[3],[15],[64],[39],[23],[2]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-03','arrows',3,3,9,10,'[3,0,2,0,1,1,0,3,1,3,3,2,0,3,3,1,3,0,1,1,1,1]'::jsonb,'[[86,85,84,83,82,81],[15,6,7,16,17,8],[61,62,71,80,79,88],[37,38,29,28,19,10],[30,31,32,33,34],[4,5,14,13,22,23],[3,12,21,20,11,2],[67,58,57,56,65,64],[52,51,50,41,42,43],[49,40,39,48,47],[27,36,45,46,55,54],[60,59,68,77,78,87],[18,9,0],[76,75,74],[63],[24,25,26],[73,72],[1],[44],[89],[53],[35]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-04','arrows',4,3,10,11,'[1,2,3,0,0,3,2,1,3,2,1,1,3,3,1,3,2,2,3,3,2,1,0]'::jsonb,'[[75,65,66,56,46,47,48],[10,20,21,22,32,42,52],[86,87,88,98,97,107,106],[14,24,34,44,54,53,43],[15,5,4,3,13,12,2],[64,74,84,85,95,94,93],[92,91,81,71,70,80,90],[35,36,37,27,28,29],[63,73,83,82,72,62,61],[59,69,79,89,99,109],[19,18,17,16,6,7],[8,9],[50,51,41,40],[105,104,103,102],[38,39],[31,30],[100],[101],[60],[1],[108],[49],[0]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-05','arrows',5,3,11,12,'[0,3,0,3,1,1,0,3,3,1,1,3,1,3,2,3,1,2,2,1,3,3,2,1,3]'::jsonb,'[[79,90,101,100,99,88,77],[12,23,34,35,46,45,44],[118,117,116,105,104,93,82],[28,17,6,5,4,3,2],[63,52,41,42,53,64,65],[122,123,124,125,126,127,128],[95,96,85,84,73,62,51],[83,72,71,70,59,58],[103,92,91,102,113,112,111],[30,29,18,7,8,9,10],[107,108,119,120],[81,80,69,68],[87,86,97,98],[1,0],[130],[66,67,56,55],[54,43,32,31,20,21],[110,121],[129],[74,75,76],[22],[11],[131],[109],[33]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-06','arrows',6,3,12,13,'[0,0,0,0,1,1,2,3,1,2,3,0,0,3,2,1,1,0,0,1,2,2,2,0,2,1]'::jsonb,'[[112,100,101,113,114,102,103,91],[109,108,96,84,85,73,72,60],[63,75,87,99,111,123,122,110],[47,59,58,70,82,94,93,81],[32,31,19,20,21,33,34,35],[30,29,28,16,15,3,4,5],[143,155,154,142,130,129,141],[39,40,41,42,54,53,52,51],[17,18,6,7,8,9,10],[140,128,116,115,127,139,138,150],[133,134,135,136,137,149,148],[50,62,61,49,37,38,26],[48,36,24,25,13,14,2],[147,146,145],[121,120,132],[71,83,95,107,106,105,117,118],[22,23],[12,0],[11],[131],[153],[144],[151],[1],[152],[119]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-07','arrows',7,3,12,14,'[2,0,0,1,1,0,1,3,0,2,1,1,3,3,1,3,1,3,1,2,3,1,3,3,3,1,1]'::jsonb,'[[67,66,54,55,43,42,41,53],[109,108,120,132,133,134,135,123],[39,40,28,16,17,29,30,18],[154,155,143,142,141,153,165,166],[4,5,6,7,8,9,10,11],[61,60,72,84,85,73,74,62],[101,100,88,87,99,98,110,111],[163,162,150,149,161,160,159,158],[0,1,2,14,26,27,15,3],[117,116,128,127,139,151,152,164],[93,81,69,68,56,57,58,59],[35,23,22,34,46,47],[113,112,124,136,148,147,146,145],[38,37,25,13,12],[78,90,102,114,115,103,104,105],[64,76,75,63,51,50,49,48],[71,70,82,83],[97,96],[119,107,106,94,95],[167],[144],[129],[157,156],[24],[36],[130],[131]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-08','arrows',8,3,13,15,'[3,3,1,1,0,2,1,2,1,3,0,1,2,3,0,1,1,0,2,0,2,1,0,3,0,0,0,0]'::jsonb,'[[176,189,188,187,174,161,160,173,172],[41,54,55,68,69,70,83,82,81],[10,9,8,21,34,35,48,61,62],[95,108,107,120,119,118,131,132,133],[6,19,32,45,58,71,84,85,72],[7,20,33,46,59,60,73,74,87],[99,112,113,126,127,114,115,128,129],[93,106,105,104,117,130,143,144,157],[153,154,141,142,155,168,167,180,181],[30,29,42,43,44,31,18,17,16],[36,49,50,63,76,77,64,51,38],[137,138,139,152,151,164,177,190,191],[156,169,182,183,170,171,184],[91,78,65,52,53,40,39],[1,2,15,28,27,26,13],[166,165,178,179,192,193,194],[90,89,102,103],[37,24],[186],[3],[185],[116],[11],[0],[5],[4],[25],[12]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-09','arrows',9,3,14,16,'[2,3,2,0,3,0,0,3,1,1,1,2,1,1,1,1,0,0,3,1,0,3,1,2,3,1,2,0,2,2]'::jsonb,'[[137,151,152,138,139,153,167,166,180],[202,201,215,216,217,218,204,190,189],[87,86,72,58,44,30,29,28,42],[80,94,95,81,67,68,69,55,41],[173,187,186,200,199,185,171,157,156],[223,209,208,222,221,207,206,205,191],[49,35,34,33,32,46,45,31,17],[169,155,154,140,126,127,113,99,98],[129,130,131,132,133,119,118,104,105],[2,3,4,18,19,5,6,20,21],[8,9,23,37,38,39,25,11,12],[212,211,197,198,184,183,182,196,210],[136,150,149,135,121,122],[123,109,110,124,125],[179,165,164,178,192,193,194],[83,82,96,97],[52,53,54,40,26,27,13],[0,14,15,1],[43,57,56,70,71,85,84],[181],[24,10],[168],[111],[220],[112],[195],[214],[7],[219],[213]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-10','arrows',10,3,14,17,'[0,3,3,3,3,3,0,0,0,2,2,1,1,1,0,0,2,0,3,0,2,1,2,3,1,2,1,0,2,0,0]'::jsonb,'[[107,121,135,134,133,147,161,175,174,160],[53,54,55,41,27,13,12,26,40,39],[101,102,88,87,86,85,71,72,58,57],[153,167,166,165,164,178,179,193,207,206],[183,197,198,199,213,214,228,227,226,225],[69,68,67,66,52,38,24,25,11,10],[142,128,114,100,99,98,84,70,56,42],[131,130,129,115,116,117,103,89,75],[6,5,19,33,32,46,45,31,17],[184,170,156,155,154,168,182,196,210],[186,200,201,215,216,202,203,189,190,204],[232,231,217,218,219,233,234,220,221],[82,83,97,96,110,109,108,122,123],[177,176,162,163,149,150,136,137,138],[9,23,37,51,65,79,93,92,78],[18,4,3,2,16,15,1],[237,223,209,195,181,180,194],[63,77,76,62,48,34,35,36,22],[126,112,113,127,141,140],[43,44,30,29,28,14,0],[208,222,236],[124,125],[229],[224],[139],[235],[111],[21],[230],[7],[8]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-11','arrows',11,3,14,19,'[0,2,2,3,1,3,2,2,3,1,1,2,3,1,1,1,1,3,0,3,3,0,1,3,3,0,3,3,1,2,1,3]'::jsonb,'[[44,45,59,73,72,71,57,56,42,28],[100,101,87,88,102,103,117,116,130,144],[171,157,158,172,173,159,145,131,132,146],[168,154,140,126,127,128,129,115,114,113],[196,210,224,238,239,225,211,212,226,227],[5,6,7,8,9,10,11,12,26,25],[133,147,161,162,163,177,191,192,206,220],[219,205,204,190,189,188,187,186,200,214],[32,33,34,35,36,22,21,20,19,18],[138,137,136,135,134,148,149,150,164,165],[251,237,223,222,236,235,221,207,208,209],[233,232,231,245,244,230,216,202,201,215],[247,248,249,250,264,263,262,261,260],[119,105,91,90,76,75,74,60,46,47],[139,125,111,110,124,123,109,95,96,97],[151,152,153,167,181,180,179,193,194],[121,122,108,94,80,66,52,53],[259,258,257,243,229,228,242,256,255],[4,3,17,16,2,1,15,14,0],[141,155,156,170,169,183,182],[241,240,254,253,252],[37,38,39,40,54,55,41],[82,68,69],[86,85],[112],[27,13],[99,98],[70],[195],[265],[83],[84]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('arrows-dense-12','arrows',12,3,14,20,'[1,1,2,2,3,3,1,0,3,0,3,0,2,1,1,1,0,1,3,3,2,3,3,0,1,0,0,1,0,3,2,0,1,0,0]'::jsonb,'[[126,127,141,140,154,155,156,142,143,129,130],[46,32,33,34,20,19,18,17,16,2,3],[162,148,147,146,160,161,175,189,188,202,216],[243,244,258,257,256,270,269,255,241,240,254],[276,275,261,260,274,273,259,245,246,232,231],[121,135,136,137,123,122,108,94,93,107,106],[149,150,164,163,177,176,190,204,205,219,220],[249,235,221,222,236,237,223,209,195,194,180],[253,239,238,224,210,196,182,183,169,168],[38,37,51,65,66,80,79,78,64,50,36],[58,44,30,31,45,59,60,61,62,76,75],[115,114,100,86,72,71,70,56,57,43],[262,263,277,278,264,250,251,265,279],[111,97,96,82,68,69,55,54,40,41],[48,49,35,21,22,23,24,10,11,12,13],[25,39,53,67,81,95,109,110,124,125],[0,14,28,29,15],[181,167,166,152,138,139],[252],[113],[271],[268,267,266],[112,98,99,85,84],[1],[153],[5],[7],[26,27],[8],[42],[272],[4],[83],[6],[9]]'::jsonb);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-10','pairs',10,2,4,null,'[0,1,2,1,6,0,4,5,9,8,4,10,3,7,5,8,9,3,2,7,10,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-11','pairs',11,2,4,null,'[7,1,0,3,8,4,2,5,0,2,6,7,10,5,3,9,6,8,10,4,1,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-12','pairs',12,2,4,null,'[2,6,8,8,4,1,1,7,9,6,3,7,5,10,9,4,5,3,0,10,2,0]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-13','pairs',13,2,4,null,'[0,0,6,10,7,9,1,4,2,1,9,3,8,2,6,10,3,8,5,7,4,5]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-14','pairs',14,2,4,null,'[8,2,3,10,1,4,0,1,0,9,5,6,7,6,8,9,2,3,4,10,5,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-15','pairs',15,2,4,null,'[3,10,5,2,4,9,4,5,8,0,6,9,1,7,1,6,0,8,3,2,7,10]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-16','pairs',16,2,4,null,'[0,1,2,0,4,5,4,7,3,9,1,9,6,5,8,6,7,10,2,10,8,3]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-17','pairs',17,2,4,null,'[1,0,2,2,0,4,9,5,1,10,3,8,7,3,4,7,6,9,8,5,10,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-18','pairs',18,2,4,null,'[8,4,4,3,6,0,5,10,10,6,0,9,2,2,9,7,5,3,7,1,1,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-19','pairs',19,2,4,null,'[0,1,10,4,1,5,4,5,8,3,9,7,7,10,6,0,3,9,6,8,2,2]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-20','pairs',20,2,4,null,'[1,2,9,3,6,10,8,5,7,1,8,7,0,9,10,0,2,3,5,6,4,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-21','pairs',21,2,4,null,'[8,6,0,9,5,3,2,10,1,10,4,7,4,6,2,9,0,8,1,3,5,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-22','pairs',22,2,4,null,'[9,1,2,6,4,6,3,5,5,10,4,8,2,8,10,1,7,3,0,9,7,0]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-23','pairs',23,2,4,null,'[4,9,7,5,2,3,1,7,4,1,9,0,0,10,5,2,6,8,10,6,8,3]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-24','pairs',24,2,4,null,'[0,8,3,10,1,1,4,6,2,4,6,0,8,7,9,9,5,3,7,2,10,5]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-25','pairs',25,2,4,null,'[8,2,1,5,4,10,0,7,4,6,2,6,5,7,0,3,9,8,3,9,1,10]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-26','pairs',26,2,4,null,'[6,0,4,8,10,9,1,5,0,9,4,7,3,6,5,8,2,3,10,7,2,1]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-27','pairs',27,2,4,null,'[5,6,9,3,8,5,7,0,2,2,4,6,1,7,3,9,0,8,1,10,10,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-28','pairs',28,2,4,null,'[0,5,6,6,2,3,1,4,7,2,1,8,10,10,9,4,7,3,9,0,5,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-29','pairs',29,2,4,null,'[1,10,4,9,2,9,2,4,0,1,8,7,3,3,5,5,6,8,6,10,7,0]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-30','pairs',30,2,4,null,'[10,12,2,13,5,3,6,7,3,8,4,10,7,5,0,9,1,0,9,15,1,14,11,2,11,13,14,15,12,8,4,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-31','pairs',31,2,4,null,'[6,6,13,11,1,4,0,7,1,14,12,12,3,2,4,3,2,9,8,13,5,5,14,15,8,7,10,9,10,15,0,11]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-32','pairs',32,2,4,null,'[12,2,14,9,8,4,2,3,1,6,4,1,5,7,8,13,9,15,3,10,10,5,0,11,6,7,12,14,0,13,11,15]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-33','pairs',33,2,4,null,'[0,13,12,7,11,15,3,0,3,8,5,7,14,6,9,10,9,14,4,13,2,11,2,8,1,10,1,15,12,5,6,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-34','pairs',34,2,4,null,'[15,1,13,5,7,10,0,5,9,2,4,13,3,8,1,0,9,7,6,11,6,14,12,4,14,12,3,15,10,11,2,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-35','pairs',35,2,4,null,'[4,7,2,3,13,10,6,11,1,5,4,14,10,12,7,8,11,9,1,14,0,12,6,5,9,0,2,15,8,3,15,13]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-36','pairs',36,2,4,null,'[10,9,0,8,14,0,1,14,5,7,4,5,2,12,15,11,6,7,10,13,3,11,12,15,6,2,4,3,13,9,8,1]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-37','pairs',37,2,4,null,'[2,14,8,10,13,3,1,14,9,9,0,0,7,12,5,15,13,10,15,11,7,3,4,12,2,5,6,8,11,1,4,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-38','pairs',38,2,4,null,'[1,11,0,4,3,3,4,11,7,5,6,8,9,10,2,2,14,7,13,0,1,13,6,15,12,5,8,12,9,14,15,10]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-39','pairs',39,2,4,null,'[5,7,3,4,1,6,2,13,2,11,9,5,10,0,13,11,12,12,0,1,4,14,8,14,9,8,15,3,7,6,10,15]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-40','pairs',40,2,4,null,'[1,9,4,15,7,12,3,14,0,4,8,1,6,10,2,15,0,5,2,9,11,8,13,13,5,10,14,7,11,12,6,3]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-41','pairs',41,2,4,null,'[5,15,15,4,6,2,3,5,7,3,0,7,10,11,9,14,8,12,6,10,13,0,1,14,2,11,13,12,9,4,1,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-42','pairs',42,2,4,null,'[9,1,12,7,1,6,14,10,2,3,9,6,4,14,3,11,2,5,8,11,5,15,8,13,0,13,0,4,7,10,15,12]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-43','pairs',43,2,4,null,'[5,1,4,14,4,10,3,6,8,14,0,11,7,6,7,11,13,12,0,13,9,3,10,12,15,15,2,9,5,2,8,1]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-44','pairs',44,2,4,null,'[11,6,0,2,8,4,7,1,5,2,14,11,6,9,8,12,3,14,13,7,10,12,1,9,15,15,4,13,10,0,3,5]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-45','pairs',45,2,4,null,'[5,4,1,15,0,8,3,5,11,13,2,7,9,1,0,2,13,9,11,14,10,12,12,15,3,6,6,4,8,7,14,10]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-46','pairs',46,2,4,null,'[1,5,15,12,2,7,10,11,14,1,2,8,3,9,4,9,4,3,7,11,0,13,5,12,0,6,15,8,6,13,10,14]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-47','pairs',47,2,4,null,'[9,1,6,2,14,6,3,7,12,0,13,11,10,14,0,15,15,8,2,11,4,12,1,7,8,9,10,13,4,5,5,3]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-48','pairs',48,2,4,null,'[9,5,2,8,11,10,0,13,15,9,2,6,14,12,4,15,12,1,4,5,7,0,3,13,6,14,10,3,8,11,1,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-49','pairs',49,2,4,null,'[8,13,11,4,1,2,0,9,12,7,2,14,14,11,10,9,7,6,5,4,10,1,5,0,3,13,15,8,6,3,15,12]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-50','pairs',50,2,4,null,'[14,19,10,17,11,5,3,11,8,7,6,8,20,4,0,12,3,15,2,16,12,15,5,13,0,16,9,20,1,14,18,19,10,7,9,17,4,2,6,1,18,13]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-51','pairs',51,2,4,null,'[5,10,17,2,19,0,6,7,13,5,0,11,15,1,4,12,18,2,3,14,20,19,7,16,11,13,6,4,1,8,16,17,15,20,14,10,12,3,9,18,8,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-52','pairs',52,2,4,null,'[13,16,7,9,0,6,13,16,7,5,14,0,3,11,1,9,15,11,8,10,20,17,18,12,12,10,5,20,15,8,19,18,4,17,1,4,2,3,2,14,19,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-53','pairs',53,2,4,null,'[13,9,6,20,1,4,0,7,12,8,3,5,2,1,13,8,12,11,0,14,17,16,19,16,9,14,18,15,17,20,10,18,7,3,6,15,19,4,5,11,10,2]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-54','pairs',54,2,4,null,'[4,1,3,16,13,8,6,6,0,10,5,17,7,10,2,11,19,14,14,5,16,9,13,15,12,8,20,15,11,2,1,3,12,18,17,19,20,4,9,7,0,18]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-55','pairs',55,2,4,null,'[15,7,20,3,12,16,15,17,14,5,6,0,19,8,9,8,10,9,13,20,2,1,3,19,7,17,18,6,18,11,10,12,0,14,4,2,13,5,1,4,11,16]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-56','pairs',56,2,4,null,'[4,6,20,19,18,14,1,8,0,14,7,12,15,9,2,13,10,13,7,16,0,3,11,17,6,8,17,10,16,20,1,4,18,15,9,19,3,5,5,12,2,11]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-57','pairs',57,2,4,null,'[2,11,10,3,16,4,12,7,17,8,4,15,0,13,6,14,12,20,17,3,18,14,1,19,5,16,19,1,18,5,9,13,10,0,2,7,11,6,8,20,15,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-58','pairs',58,2,4,null,'[10,0,11,19,2,13,1,12,6,17,11,18,14,10,3,14,8,20,4,13,7,8,9,16,15,18,5,3,0,16,2,19,15,9,7,17,1,6,12,20,5,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-59','pairs',59,2,4,null,'[14,12,3,19,3,5,2,9,6,10,11,15,13,1,18,6,7,13,8,16,5,17,20,17,1,20,4,8,0,15,9,14,19,11,12,18,10,7,4,2,16,0]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-60','pairs',60,2,4,null,'[4,14,5,19,0,10,9,6,15,1,14,9,8,17,16,13,11,17,12,10,3,11,16,2,13,15,0,12,1,19,2,6,20,18,5,4,3,7,8,20,7,18]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-61','pairs',61,2,4,null,'[0,6,1,4,3,7,2,4,5,10,2,14,8,20,0,7,6,12,15,1,19,16,9,13,16,11,13,3,9,18,17,17,20,5,10,19,12,8,11,15,18,14]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-62','pairs',62,2,4,null,'[3,13,16,8,14,2,0,11,18,14,7,13,9,18,4,10,6,12,16,20,1,17,5,19,11,4,12,5,10,19,1,17,0,6,15,7,2,20,15,3,8,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-63','pairs',63,2,4,null,'[6,11,12,2,3,14,18,5,4,17,19,13,4,1,0,14,16,6,1,15,9,12,20,8,13,11,8,15,18,17,10,20,5,16,3,2,10,9,7,0,19,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-64','pairs',64,2,4,null,'[1,4,0,6,20,8,12,18,2,6,14,20,3,7,17,17,5,5,19,11,13,1,15,15,9,14,7,19,4,10,3,16,8,18,13,12,0,9,11,16,10,2]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-65','pairs',65,2,4,null,'[2,1,0,2,20,10,3,12,16,6,6,8,3,7,7,15,15,20,4,11,5,19,16,12,8,18,4,14,17,11,9,17,13,18,1,5,9,10,14,13,0,19]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-66','pairs',66,2,4,null,'[11,13,16,14,0,0,17,20,8,12,14,10,8,12,5,1,4,18,9,7,3,6,1,13,7,15,3,15,5,4,19,19,2,20,6,17,2,10,18,9,11,16]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-67','pairs',67,2,4,null,'[4,2,4,0,19,9,14,5,15,12,0,6,7,8,17,11,3,13,1,8,1,16,3,15,19,9,17,20,14,5,18,20,7,13,16,10,18,11,10,6,2,12]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-68','pairs',68,2,4,null,'[20,3,18,3,8,7,15,4,17,11,19,0,1,20,6,8,18,9,16,6,10,9,15,12,5,19,16,17,0,13,2,10,12,5,4,2,1,11,14,14,13,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-69','pairs',69,2,4,null,'[18,20,18,13,8,4,0,5,14,6,1,7,19,6,2,11,2,17,12,20,10,19,1,15,4,13,8,16,16,14,10,3,0,7,9,15,9,12,17,11,3,5]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-70','pairs',70,2,4,null,'[1,11,13,18,11,10,18,9,25,5,16,25,9,7,3,19,19,12,4,22,21,6,2,15,1,17,3,24,13,16,24,4,20,23,15,8,0,7,23,12,21,0,6,10,14,22,5,20,17,2,8,14]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-71','pairs',71,2,4,null,'[2,6,16,6,1,16,10,7,8,9,21,8,5,10,18,11,4,14,15,12,0,24,24,25,3,17,4,5,13,20,17,22,2,13,19,20,0,18,12,23,14,11,3,22,23,21,19,1,7,9,15,25]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-72','pairs',72,2,4,null,'[6,0,8,9,21,10,3,14,21,17,20,16,19,19,11,11,15,18,2,10,13,25,12,24,24,4,5,23,7,14,0,17,12,18,8,22,3,6,4,1,20,2,1,22,9,13,25,5,16,15,23,7]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-73','pairs',73,2,4,null,'[10,3,2,4,1,14,21,9,6,16,15,14,24,18,16,2,11,1,7,4,9,12,12,15,20,17,13,22,19,8,23,19,8,11,25,0,3,17,7,23,5,13,20,25,24,6,21,10,0,22,5,18]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-74','pairs',74,2,4,null,'[0,1,2,11,3,4,10,6,23,16,20,11,24,17,22,9,8,20,19,0,3,25,13,16,7,15,14,23,15,19,18,21,21,24,1,25,7,8,18,10,13,22,17,6,5,4,12,14,9,5,12,2]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-75','pairs',75,2,4,null,'[14,4,25,24,22,12,9,6,6,8,3,1,14,7,1,17,4,10,5,16,13,11,23,18,13,16,8,9,0,2,22,3,20,18,15,5,21,0,10,24,19,21,7,15,17,25,2,19,23,12,20,11]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-76','pairs',76,2,4,null,'[4,6,1,3,13,15,10,25,0,8,21,7,20,22,11,17,24,2,1,5,25,23,19,11,14,20,16,17,0,18,14,15,9,22,12,9,24,10,13,19,5,6,4,3,7,12,16,23,8,18,2,21]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-77','pairs',77,2,4,null,'[20,20,9,21,1,25,6,14,23,3,24,7,18,1,2,11,3,25,0,12,4,19,16,16,13,21,10,15,24,22,23,17,5,15,8,12,10,18,5,8,22,19,2,14,13,11,7,4,17,0,9,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-78','pairs',78,2,4,null,'[6,2,12,22,22,5,20,4,8,1,7,2,0,17,10,23,15,13,10,11,9,24,21,16,1,18,11,12,16,4,7,19,15,13,5,25,14,9,25,20,19,23,21,0,3,3,18,8,24,6,17,14]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-79','pairs',79,2,4,null,'[12,20,8,23,17,3,22,16,5,6,20,9,15,6,8,23,10,16,14,10,3,7,7,13,2,18,12,21,2,22,21,5,11,4,1,19,14,1,0,17,4,0,18,11,24,19,9,25,15,13,24,25]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-80','pairs',80,2,4,null,'[11,5,24,18,25,25,9,16,1,0,4,6,20,2,8,15,7,10,19,24,20,7,3,21,4,8,13,17,2,13,14,1,22,18,15,3,14,11,12,22,12,10,16,19,5,23,23,17,0,21,6,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-81','pairs',81,2,4,null,'[13,10,1,24,7,7,5,23,23,6,17,8,4,12,3,25,15,9,24,20,16,21,11,14,21,19,0,20,16,15,2,25,1,22,12,19,17,0,4,6,18,2,5,8,11,10,13,22,9,3,14,18]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-82','pairs',82,2,4,null,'[0,16,2,9,13,14,8,11,20,19,22,13,21,19,16,11,6,3,24,20,15,17,5,22,5,15,1,4,10,7,6,25,12,0,18,8,17,10,7,14,24,12,3,18,1,23,4,25,23,9,21,2]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-83','pairs',83,2,4,null,'[21,20,19,25,1,9,25,5,24,17,14,3,6,12,4,8,19,10,24,22,0,11,14,15,6,20,23,17,10,22,9,23,16,8,21,11,2,2,18,15,12,4,0,5,13,1,18,7,7,16,3,13]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-84','pairs',84,2,4,null,'[3,0,5,16,25,20,4,18,0,9,7,23,10,13,1,13,6,9,6,14,4,7,12,23,8,22,14,5,20,17,15,21,2,17,1,25,2,12,10,3,18,24,19,15,19,24,8,11,16,22,11,21]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-85','pairs',85,2,4,null,'[0,12,7,22,11,16,11,13,2,23,6,7,24,21,8,21,1,5,5,10,22,19,12,25,9,18,4,8,23,10,3,17,14,14,15,0,20,19,13,24,3,25,17,2,9,15,20,16,1,4,18,6]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-86','pairs',86,2,4,null,'[0,2,17,22,17,7,10,18,13,9,1,25,4,3,9,25,19,14,1,24,3,14,5,13,11,15,8,16,23,23,21,19,8,4,12,2,6,20,5,22,11,18,6,24,21,7,10,20,15,12,0,16]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-87','pairs',87,2,4,null,'[10,6,19,3,1,17,15,16,7,14,2,20,2,16,12,20,14,18,11,18,5,7,0,21,22,6,13,15,22,21,10,9,4,12,24,5,9,3,8,13,17,25,4,23,11,0,23,1,24,19,8,25]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-88','pairs',88,2,4,null,'[8,3,0,2,4,19,14,24,6,7,1,3,16,12,2,16,14,6,9,17,13,11,7,25,19,12,10,11,22,4,18,23,23,10,20,18,22,13,24,21,5,20,1,25,17,21,15,5,8,0,15,9]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-89','pairs',89,2,4,null,'[18,3,2,0,14,4,11,22,15,8,25,6,7,9,6,15,0,16,22,10,4,12,13,23,3,8,16,24,18,13,17,19,21,1,1,19,9,5,21,2,11,12,20,25,24,14,5,10,17,7,23,20]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-90','pairs',90,2,4,null,'[10,3,2,12,15,12,21,22,2,29,1,23,4,7,24,30,26,26,20,28,5,14,11,28,5,24,14,25,8,18,0,20,6,17,18,21,9,19,4,11,27,27,6,19,8,10,17,15,16,0,13,1,9,7,29,23,25,16,22,3,13,30]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-91','pairs',91,2,4,null,'[20,1,26,21,16,10,5,30,7,17,21,22,3,11,6,9,29,13,27,13,3,14,28,12,17,8,7,15,2,16,11,20,0,30,19,18,26,19,24,29,25,18,24,14,4,9,8,25,5,1,23,27,22,23,28,0,2,15,12,10,6,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-92','pairs',92,2,4,null,'[5,29,8,13,22,3,20,7,0,1,12,9,16,7,15,15,6,11,26,28,26,9,17,4,4,2,5,23,3,14,21,24,11,19,10,12,18,19,25,25,10,20,17,6,1,28,21,27,18,24,30,0,14,27,22,16,23,13,2,30,29,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-93','pairs',93,2,4,null,'[26,22,9,5,17,8,7,7,30,29,3,14,4,10,6,23,13,18,6,23,21,24,14,16,10,8,4,17,11,15,20,19,25,3,1,18,13,26,27,29,24,2,28,1,20,28,12,9,27,0,19,25,0,11,2,5,16,12,21,30,22,15]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-94','pairs',94,2,4,null,'[2,3,10,8,6,0,18,26,9,12,5,14,4,7,6,17,12,11,0,21,1,29,25,24,20,20,22,30,5,2,13,19,29,14,22,11,8,18,27,27,15,4,7,17,16,26,24,1,16,23,3,25,13,28,23,28,9,10,30,21,15,19]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-95','pairs',95,2,4,null,'[18,12,1,29,0,14,16,13,25,29,4,17,23,15,21,11,7,10,3,25,24,23,27,15,11,19,1,8,6,4,30,17,9,19,2,12,27,20,22,21,20,7,6,26,13,28,16,18,5,22,14,30,0,10,3,26,2,9,5,28,8,24]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-96','pairs',96,2,4,null,'[4,30,6,16,1,11,14,21,15,12,0,20,3,9,10,8,8,17,7,29,22,27,15,27,5,21,26,6,0,20,2,23,18,3,11,12,16,17,23,18,19,28,19,29,9,28,5,2,13,26,24,22,13,25,10,14,24,7,25,4,1,30]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-97','pairs',97,2,4,null,'[0,30,16,4,1,25,3,17,14,26,0,19,24,7,6,15,5,2,28,13,12,18,10,17,9,22,21,5,8,16,23,3,14,29,8,29,20,22,13,7,11,10,27,24,28,12,20,27,2,21,9,23,26,30,18,19,1,6,15,11,25,4]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-98','pairs',98,2,4,null,'[0,1,3,28,4,24,22,5,6,5,15,28,2,7,20,13,14,14,27,23,16,17,1,25,18,26,10,24,21,0,30,20,8,19,17,23,6,26,29,27,3,12,29,15,2,10,12,11,16,25,19,21,30,13,11,7,22,4,9,9,18,8]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-99','pairs',99,2,4,null,'[26,6,17,2,14,11,0,5,25,19,7,10,18,14,6,9,3,12,27,30,7,13,20,21,10,23,19,24,29,22,28,16,2,23,8,27,1,5,17,24,29,30,25,8,21,9,1,4,0,20,26,22,4,13,18,12,15,3,28,16,11,15]'::jsonb,null);
insert into private.puzzle_levels(id,game,ordinal,version,width,height,cells,paths) values('pairs-growing-100','pairs',100,2,4,null,'[20,25,12,5,1,3,17,5,2,9,9,11,3,8,6,14,13,10,19,21,7,28,27,30,30,28,7,23,11,10,22,4,21,15,0,29,15,23,29,16,6,27,24,2,18,24,16,26,13,25,14,20,17,12,26,0,8,1,18,22,4,19]'::jsonb,null);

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
 if jsonb_array_length(p_moves)>4096 or octet_length(p_moves::text)>24576 then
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

-- Trigger executes only after server replay has established completion.
create function private.reward_puzzle_completion() returns trigger
language plpgsql security definer set search_path='' as $$
declare l private.puzzle_levels; reward integer;
begin
 if not new.completed then return new; end if;
 select * into l from private.puzzle_levels where id=new.level_id;
 reward:=5+((case when l.game='pairs' then jsonb_array_length(l.cells)/2 else jsonb_array_length(l.cells) end)/10)*5;
 perform private.award_points(new.user_id,'puzzle_complete','puzzle',new.id,'puzzle:'||l.game||':'||l.ordinal::text,reward);
 return new;
end $$;
revoke all on function private.reward_puzzle_completion() from public,anon,authenticated;
create trigger reward_puzzle_completion after insert or update on private.puzzle_runs for each row execute function private.reward_puzzle_completion();
