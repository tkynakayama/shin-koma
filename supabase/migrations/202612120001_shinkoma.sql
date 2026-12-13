begin;
create table public.sk_profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 rev integer not null default 0 check(rev>=0),
 settings jsonb check(jsonb_typeof(settings)='object'),
 created_at timestamptz not null default now()
);
create table public.sk_pieces(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references public.sk_profiles(id) on delete cascade,
 skill smallint not null check(skill between 0 and 17),
 acquired_at timestamptz not null default now(),
 source text not null check(source in ('starter','challenge','story')),
 unique(owner,skill)
);
create table public.sk_rooms(
 code text primary key check(code ~ '^[A-F0-9]{12}$'),
 rev int not null default 0 check(rev>=0),
 host uuid not null references public.sk_profiles(id),
 guest uuid references public.sk_profiles(id),
 created bigint not null, queue text,
 game jsonb not null check(jsonb_typeof(game)='object'),
 nonces jsonb not null default '[]' check(jsonb_typeof(nonces)='array'),
 check(host<>guest),check(guest is null or queue is null)
);
create index sk_queue on public.sk_rooms(queue,created) where queue is not null;
create index sk_host on public.sk_rooms(host);
create index sk_guest on public.sk_rooms(guest);
create table public.sk_blocks(
 owner uuid references public.sk_profiles(id),target uuid references public.sk_profiles(id),
 primary key(owner,target), check(owner<>target)
);
create table public.sk_reports(
 owner uuid references public.sk_profiles(id),target uuid not null references public.sk_profiles(id),
 code text references public.sk_rooms(code),reason text not null check(reason in ('stall','abuse','other')),
 created_at timestamptz default now(),primary key(owner,code),check(owner<>target)
);
alter table public.sk_blocks enable row level security;
alter table public.sk_reports enable row level security;
revoke all on public.sk_blocks,public.sk_reports from public,anon,authenticated;
grant select,insert on public.sk_blocks,public.sk_reports to service_role;
create table public.sk_ratings(
 owner uuid not null references public.sk_profiles(id),
 magic boolean not null,
 alias text not null default upper(left(gen_random_uuid()::text,8)),
 rating integer not null default 1500 check(rating>=0),
 played integer not null default 0 check(played>=0),
 primary key(owner,magic)
);
create index sk_rank on public.sk_ratings(magic,rating desc);
alter table public.sk_profiles enable row level security;
alter table public.sk_pieces enable row level security;
alter table public.sk_rooms enable row level security;
alter table public.sk_ratings enable row level security;
revoke all on public.sk_profiles, public.sk_pieces, public.sk_rooms, public.sk_ratings from public,anon,authenticated;
grant select on public.sk_profiles, public.sk_pieces, public.sk_rooms to authenticated;
grant select,insert,update,delete on public.sk_profiles,public.sk_pieces,public.sk_rooms,public.sk_ratings to service_role;
create policy sk_profile_read on public.sk_profiles for select to authenticated using (id=(select auth.uid()));
create policy sk_inventory_read on public.sk_pieces for select to authenticated using (owner=(select auth.uid()));
create policy sk_room_read on public.sk_rooms for select to authenticated using (host=(select auth.uid()) or guest=(select auth.uid()));
create function public.sk_bootstrap(uid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 insert into public.sk_profiles(id) values(uid) on conflict do nothing;
 insert into public.sk_pieces(owner,skill,source) select uid,k,'starter' from unnest(array[0,3,5,7,16]) as k on conflict(owner,skill) do nothing;
end;
$$;
revoke all on function public.sk_bootstrap(uuid) from public,anon,authenticated;
grant execute on function public.sk_bootstrap(uuid) to service_role;
-- Room update and rating settlement are one transaction, including concurrent matches.
create function public.sk_settle() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 m boolean := (new.game#>>'{base,magic}')::boolean;
 winner integer := (new.game#>>'{result,winner}')::integer;
 a int; b int; delta int;
begin
 if (new.game->>'ranked')::boolean is not true or new.guest is null
 or new.game->'result' is null or old.game->'result' is not null then return new; end if;
 insert into public.sk_ratings(owner,magic) values(least(new.host,new.guest),m),(greatest(new.host,new.guest),m) on conflict do nothing;
 perform 1 from public.sk_ratings where owner in(new.host,new.guest) and magic=m order by owner for update;
 select rating into a from public.sk_ratings where owner=new.host and magic=m;
 select rating into b from public.sk_ratings where owner=new.guest and magic=m;
 delta:=round(24*((case winner when 0 then 1.0 when 1 then 0.0 else 0.5 end)-1.0/(1.0+power(10.0,(b-a)/400.0))));
 update public.sk_ratings set rating=greatest(0,rating+(case when owner=new.host then delta else -delta end)), played=played+1 where magic=m and owner in(new.host,new.guest);
 return new;
end;
$$;
revoke all on function public.sk_settle() from public,anon,authenticated;
create trigger sk_on_finish after update of game on public.sk_rooms for each row execute function public.sk_settle();
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables) then
  alter publication supabase_realtime add table public.sk_rooms;
 end if;
end $$;
commit;
