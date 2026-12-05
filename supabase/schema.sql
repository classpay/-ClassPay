-- REFERENCIA. Tu base de datos ya existe: compara estas columnas con las tuyas.
-- Si algún nombre difiere, dímelo y adapto el código (o ejecuta esto en un proyecto limpio).
create table if not exists profiles (id uuid primary key references auth.users on delete cascade, email text, full_name text, avatar_url text);
create table if not exists classes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  google_course_id text not null, name text not null, section text, created_at timestamptz default now(),
  unique (user_id, google_course_id));
create table if not exists students (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  class_id uuid not null references classes on delete cascade, google_user_id text not null, full_name text not null, position int not null,
  unique (class_id, google_user_id));
create table if not exists payment_lists (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  class_id uuid not null references classes on delete cascade, title text not null, due_date date not null, price numeric(10,2) not null,
  transport text not null check (transport in ('bus','walking')), activity_date date not null, activity_time time not null, created_at timestamptz default now());
create table if not exists payment_entries (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
  list_id uuid not null references payment_lists on delete cascade, student_id uuid not null references students on delete cascade,
  status text not null default 'pending' check (status in ('pending','paid','unpaid')), notes text not null default '', updated_at timestamptz default now(),
  unique (list_id, student_id));

do $$ declare t text; begin
  foreach t in array array['profiles','classes','students','payment_lists','payment_entries'] loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;
create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own rows" on classes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on students for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on payment_lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on payment_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Realtime (necesario para actualizar sin recargar)
alter publication supabase_realtime add table classes, students, payment_lists, payment_entries;
