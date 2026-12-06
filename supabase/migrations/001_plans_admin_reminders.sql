-- =====================================================================
-- ClassPay · Migración 001: planes, panel de administración y avisos
-- No borra ni modifica datos existentes. Se puede ejecutar más de una vez.
-- Ejecutar en Supabase → SQL Editor.
-- =====================================================================

-- ---------- 1. PLANES ----------
create table if not exists public.user_plans (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  plan       text not null default 'standard' check (plan in ('standard','premium')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.user_plans enable row level security;
drop policy if exists "Users read own plan" on public.user_plans;
create policy "Users read own plan" on public.user_plans for select to authenticated using (user_id = auth.uid());
revoke all on public.user_plans from anon, authenticated;
grant select on public.user_plans to authenticated;      -- solo lectura de su propio plan (RLS)
grant all on public.user_plans to service_role;

-- Todos los usuarios actuales pasan a Standard
insert into public.user_plans (user_id) select id from auth.users on conflict do nothing;

-- Los usuarios nuevos nacen en Standard
create or replace function public.handle_new_user_plan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_plans (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_plan on auth.users;
create trigger on_auth_user_created_plan after insert on auth.users
  for each row execute function public.handle_new_user_plan();

-- ---------- 2. PANEL DE ADMINISTRACIÓN (validación en servidor) ----------
create table if not exists public.admin_config   (id int primary key default 1 check (id = 1), code_hash text not null, updated_at timestamptz not null default now());
create table if not exists public.admin_attempts (user_id uuid primary key, failed int not null default 0, locked_until timestamptz);
create table if not exists public.admin_sessions (user_id uuid primary key, expires_at timestamptz not null);
alter table public.admin_config   enable row level security;
alter table public.admin_attempts enable row level security;
alter table public.admin_sessions enable row level security;
revoke all on public.admin_config, public.admin_attempts, public.admin_sessions from anon, authenticated;

-- ¿La sesión actual es la cuenta administradora? (se consulta auth.users, no solo el token)
create or replace function public.is_admin_email() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users
                 where id = auth.uid() and lower(email) = 'mgmotero@gmail.com' and email_confirmed_at is not null)
$$;

-- Fija el código (solo se hace desde el SQL Editor; el navegador NO puede ejecutarla)
create or replace function public.admin_set_access_code(p_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_code !~ '^[0-9]{6}$' then raise exception 'El código debe tener 6 dígitos'; end if;
  insert into public.admin_config (id, code_hash) values (1, crypt(p_code, gen_salt('bf')))
  on conflict (id) do update set code_hash = excluded.code_hash, updated_at = now();
end $$;

-- Valida el código: máx. 5 fallos → bloqueo de 15 min; éxito → sesión de 30 min
create or replace function public.admin_verify_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); att public.admin_attempts%rowtype; h text; n int;
begin
  if uid is null or not public.is_admin_email() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  insert into public.admin_attempts (user_id) values (uid) on conflict do nothing;
  select * into att from public.admin_attempts where user_id = uid for update;
  if att.locked_until is not null and att.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'locked', 'retry_after', ceil(extract(epoch from att.locked_until - now()))::int);
  end if;
  select code_hash into h from public.admin_config where id = 1;
  if h is null then return jsonb_build_object('ok', false, 'error', 'not_configured'); end if;

  if p_code ~ '^[0-9]{6}$' and crypt(p_code, h) = h then
    update public.admin_attempts set failed = 0, locked_until = null where user_id = uid;
    insert into public.admin_sessions (user_id, expires_at) values (uid, now() + interval '30 minutes')
      on conflict (user_id) do update set expires_at = excluded.expires_at;
    return jsonb_build_object('ok', true);
  end if;

  update public.admin_attempts set failed = failed + 1 where user_id = uid returning failed into n;
  if n >= 5 then
    update public.admin_attempts set failed = 0, locked_until = now() + interval '15 minutes' where user_id = uid;
    return jsonb_build_object('ok', false, 'error', 'locked', 'retry_after', 900);
  end if;
  return jsonb_build_object('ok', false, 'error', 'invalid', 'remaining', 5 - n);
end $$;

create or replace function public.admin_has_session() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin_email()
     and exists (select 1 from public.admin_sessions where user_id = auth.uid() and expires_at > now())
$$;

create or replace function public.admin_end_session() returns void
language sql security definer set search_path = public as $$
  delete from public.admin_sessions where user_id = auth.uid()
$$;

create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, avatar_url text, created_at timestamptz,
               last_sign_in_at timestamptz, plan text, classes_count bigint, lists_count bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.admin_has_session() then raise exception 'no_session' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text,
           coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
           u.raw_user_meta_data->>'avatar_url',
           u.created_at, u.last_sign_in_at, coalesce(p.plan, 'standard'),
           (select count(*) from public.classes c where c.user_id = u.id),
           (select count(*) from public.payment_lists l where l.user_id = u.id)
    from auth.users u left join public.user_plans p on p.user_id = u.id
    order by u.created_at desc;
end $$;

create or replace function public.admin_set_plan(p_user uuid, p_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_has_session() then raise exception 'no_session' using errcode = '42501'; end if;
  if p_plan not in ('standard','premium') then raise exception 'plan_invalid'; end if;
  insert into public.user_plans (user_id, plan, updated_at, updated_by) values (p_user, p_plan, now(), auth.uid())
  on conflict (user_id) do update set plan = excluded.plan, updated_at = now(), updated_by = auth.uid();
end $$;

-- Permisos de ejecución: nada para anon; solo usuarios con sesión (y cada función vuelve a comprobar que eres el admin)
revoke all on function public.admin_set_access_code(text) from public, anon, authenticated;
revoke all on function public.is_admin_email(), public.admin_verify_code(text), public.admin_has_session(),
                       public.admin_end_session(), public.admin_list_users(), public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_verify_code(text), public.admin_has_session(), public.admin_end_session(),
                          public.admin_list_users(), public.admin_set_plan(uuid, text) to authenticated;

-- ---------- 3. AVISOS DE VENCIMIENTO (solo Premium) ----------
-- Un registro por (lista, fecha límite): evita duplicados y, si cambia la fecha límite, se recalcula solo.
create table if not exists public.payment_reminders_sent (
  id              uuid primary key default gen_random_uuid(),
  payment_list_id uuid not null references public.payment_lists(id) on delete cascade,
  due_date        date not null,
  recipient       text,
  sent_at         timestamptz not null default now(),
  unique (payment_list_id, due_date)
);
alter table public.payment_reminders_sent enable row level security;
revoke all on public.payment_reminders_sent from anon, authenticated;
grant all on public.payment_reminders_sent to service_role;
grant usage on schema public to service_role;

-- Avisos que toca enviar HOY (hora de España): fecha límite = hoy + 3 días, profesor Premium,
-- alumnos activos que NO han pagado (pendiente o "no pagado"), y que aún no se haya enviado.
create or replace function public.due_reminders_for_today()
returns table (list_id uuid, title text, due_date date, activity_date date, class_name text,
               teacher_email text, teacher_name text, pending_names text[])
language sql stable security definer set search_path = public as $$
  select l.id, l.title, l.due_date, l.activity_date, c.name,
         u.email::text,
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
         array_agg(s.full_name order by s.roster_position)
  from public.payment_lists l
  join auth.users u              on u.id = l.user_id
  join public.classes c          on c.id = l.class_id
  join public.payment_entries e  on e.payment_list_id = l.id and e.status <> 'paid'
  join public.students s         on s.id = e.student_id and s.is_active
  where l.due_date = ((now() at time zone 'Europe/Madrid')::date + 3)
    and coalesce((select p.plan from public.user_plans p where p.user_id = l.user_id), 'standard') = 'premium'
    and not exists (select 1 from public.payment_reminders_sent r where r.payment_list_id = l.id and r.due_date = l.due_date)
  group by l.id, c.id, u.id
$$;
revoke all on function public.due_reminders_for_today() from public, anon, authenticated;
grant execute on function public.due_reminders_for_today() to service_role;
