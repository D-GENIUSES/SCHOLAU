-- Existing students are not interrupted; new accounts receive the quick tour.
alter table public.profiles add column product_tour_completed boolean not null default true;
alter table public.profiles alter column product_tour_completed set default false;

create function public.get_product_tour_v1() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('completed',p.product_tour_completed,'profile_ready',p.avatar_setup_completed)
 from public.profiles p where p.id=private.require_user();
$$;
create function public.complete_product_tour_v1() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform private.assert_client_supported();
 update public.profiles set product_tour_completed=true where id=private.require_user();
 return jsonb_build_object('completed',true);
end $$;
revoke all on function public.get_product_tour_v1(),public.complete_product_tour_v1() from public,anon,authenticated,service_role;
grant execute on function public.get_product_tour_v1(),public.complete_product_tour_v1() to authenticated;
