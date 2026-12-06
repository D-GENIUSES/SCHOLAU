-- Display names are readable names, separate from unique public handles.
create function private.email_display_name(p_email text) returns text
language sql immutable set search_path='' as $$
  select case when length(name) >= 2 then left(initcap(name),60) else 'Learner' end
  from (select btrim(regexp_replace(
    regexp_replace(split_part(split_part(coalesce(p_email,''),'@',1),'+',1), '[[:digit:]]', '', 'g'),
    '[^[:alpha:]]+', ' ', 'g')) as name) cleaned
$$;
revoke all on function private.email_display_name(text) from public,anon,authenticated;

create function private.registration_display_name(metadata jsonb, p_email text) returns text
language sql immutable set search_path='' as $$
  select coalesce((
    select left(btrim(value),60)
    from (values (1,metadata->>'display_name'),(2,metadata->>'full_name'),
      (3,metadata->>'name')) names(priority,value)
    where length(btrim(value))>=2 and value !~ '[@<>]'
      and btrim(value) !~* '^(students?|user|learner)([ _-][a-f0-9]+)?$'
    order by priority limit 1
  ), private.email_display_name(p_email))
$$;
revoke all on function private.registration_display_name(jsonb,text) from public,anon,authenticated;

-- Preserve verified-email gating, managed provisioning, roles and lecturer validation.
do $$ declare definition text;
begin
  select pg_get_functiondef('private.handle_new_user()'::regprocedure) into definition;
  if strpos(definition,'private.registration_display_name(new.raw_user_meta_data)')=0 then
    raise exception 'Unexpected registration name resolver';
  end if;
  execute replace(definition,'private.registration_display_name(new.raw_user_meta_data)',
    'private.registration_display_name(new.raw_user_meta_data,new.email)');
end $$;

-- Only replace generic/generated placeholders; preserve all other profile edits.
update public.profiles p
set display_name=private.registration_display_name(u.raw_user_meta_data,u.email)
from auth.users u
where u.id=p.id
  and btrim(p.display_name) ~* '^(students?|user|learner)([ _-][a-f0-9]+)?$'
  and p.display_name is distinct from private.registration_display_name(u.raw_user_meta_data,u.email);
