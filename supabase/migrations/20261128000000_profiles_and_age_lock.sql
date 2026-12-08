-- Mirror of the migrations already applied to club-dev (kept in the repo for the pipeline).
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  birth_date date not null,
  country text,
  interests text[] not null default '{}' check (cardinality(interests) <= 10),
  favorite_club text,
  avatar_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare dob date; name text;
begin
  begin
    dob := (new.raw_user_meta_data ->> 'birth_date')::date;
  exception when others then
    raise exception 'invalid_birth_date';
  end;
  if dob is null then raise exception 'birth_date_required'; end if;
  if dob > (current_date - interval '18 years')::date then raise exception 'must_be_18_or_older'; end if;
  name := trim(new.raw_user_meta_data ->> 'display_name');
  if name is null or char_length(name) < 2 or char_length(name) > 24 then raise exception 'invalid_display_name'; end if;
  insert into public.profiles (id, display_name, birth_date) values (new.id, name, dob);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
create policy "own profile: read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile: update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant select on public.profiles to authenticated;
grant update (display_name, country, interests, favorite_club, avatar_config) on public.profiles to authenticated;

-- Supabase's own RLS helper should not be callable through the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
