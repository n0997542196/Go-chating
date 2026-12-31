-- 018: людина сама вибирає мову програми (новий працівник при першому вході, потім у ⚙️)
create or replace function public.set_my_lang(l text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set lang = l where id = auth.uid() and l in ('uk', 'ta', 'hi', 'en', 'ml');
$$;
revoke all on function public.set_my_lang(text) from public;
grant execute on function public.set_my_lang(text) to authenticated;
