-- Penjaga aktif Supabase (keep-alive)
-- Jalankan SEKALI di Supabase Dashboard → SQL Editor.
-- Supabase free plan mem-pause project yang tidak aktif ±7 hari. Cron Vercel
-- (/api/keepalive, setiap hari) memanggil fungsi di bawah sehingga database
-- selalu menerima aktivitas baca/tulis.

create table if not exists public.keepalive (
  id          int primary key default 1 check (id = 1),
  last_ping   timestamptz not null default now(),
  last_source text,
  ping_count  bigint not null default 0
);

alter table public.keepalive enable row level security;

drop policy if exists "keepalive dibaca pengguna login" on public.keepalive;
create policy "keepalive dibaca pengguna login" on public.keepalive
  for select to authenticated using (true);

-- Hanya bisa mengubah satu baris timestamp; aman dipanggil dengan kunci publishable.
create or replace function public.keepalive_ping(p_source text default 'cron')
returns timestamptz
language sql
security definer
set search_path = public
as $$
  insert into public.keepalive (id, last_ping, last_source, ping_count)
  values (1, now(), left(coalesce(p_source, 'cron'), 20), 1)
  on conflict (id) do update
    set last_ping = excluded.last_ping,
        last_source = excluded.last_source,
        ping_count = public.keepalive.ping_count + 1
  returning last_ping;
$$;

revoke all on function public.keepalive_ping(text) from public;
grant execute on function public.keepalive_ping(text) to anon, authenticated;
