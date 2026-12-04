-- Apply only after the new admin UI is verified on production.
begin;
update private.editorial_settings set enforce_review=true where id and not enforce_review;
insert into private.audit_log(action,entity_type,reason,safe_metadata)
select 'enable_editorial_review','editorial_settings','Admin editorial UI deployed and verified.',jsonb_build_object('enforce_review',true)
where not exists(select 1 from private.audit_log where action='enable_editorial_review');
commit;
select enforce_review from private.editorial_settings where id;
