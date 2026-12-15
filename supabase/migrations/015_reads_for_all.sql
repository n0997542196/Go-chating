-- 015: «👁 скільки переглянули» бачать усі учасники чату (не тільки адміністрація), і оновлюється наживо
drop policy if exists reads_admin on public.message_reads;
create policy reads_admin on public.message_reads for select to authenticated
  using (
    public.is_admin() or user_id = auth.uid()
    or exists (select 1 from public.messages m where m.id = message_id and public.is_member(m.chat_id))
  );

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reads') then
    alter publication supabase_realtime add table public.message_reads;
  end if;
end $$;

select count(*) as reads_total from public.message_reads;
