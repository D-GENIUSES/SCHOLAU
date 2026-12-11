begin;
-- Shared public practice uses the same feedback. Strip it completely before an answer is checked.
do $$ declare definition text; begin
  definition:=pg_get_functiondef('private.shared_study_payload(text,uuid,integer)'::regprocedure);
  if position('''explanation'', k.explanation' in definition)=0 then raise exception 'Shared bank marker missing'; end if;
  definition:=replace(definition,'''explanation'', k.explanation',
    '''option_explanations'',private.practice_correction(v.id)->''option_explanations'',''note_references'',private.practice_correction(v.id)->''note_references'',''explanation'', k.explanation');
  definition:=replace(definition,'''explanation'', checkpoint.block->>''explanation''',
    '''option_explanations'',checkpoint.block->''option_explanations'',''note_references'',checkpoint.block->''note_references'',''explanation'', checkpoint.block->>''explanation''');
  execute definition;
  definition:=pg_get_functiondef('public.read_shared_study_link_v1(uuid,text)'::regprocedure);
  if position('array[''courseId'', ''correctId'', ''gapAnswers'', ''explanation'']' in definition)=0 then raise exception 'Shared reveal marker missing'; end if;
  definition:=replace(definition,'array[''courseId'', ''correctId'', ''gapAnswers'', ''explanation'']',
    'array[''courseId'', ''correctId'', ''gapAnswers'', ''explanation'', ''option_explanations'', ''note_references'']');
  definition:=replace(definition,'''explanation'', payload->>''explanation''',
    '''option_explanations'',payload->''option_explanations'',''note_references'',payload->''note_references'',''correct_option_id'',payload->''correctId'',''explanation'', payload->>''explanation''');
  execute definition;
end $$;
commit;
