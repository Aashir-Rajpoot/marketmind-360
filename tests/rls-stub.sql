-- Stand-in for Supabase auth, for a throwaway local Postgres only.
create role anon; create role authenticated;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;
grant usage on schema auth to authenticated; grant usage on schema public to anon,authenticated;
insert into auth.users values('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b');
