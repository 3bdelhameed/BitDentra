-- ══════════════════════════════════════════════════════════════════
--  BitDentra — Security step 4: manage logins from the website
--  إنشاء حساب الدخول / تغيير كلمة السر / حذف الحساب — من صفحة المستخدمين
--  بدل ما تفتح Supabase → Authentication كل مرة.
--
--  الأمان: الدوال دي بتشتغل بس لو اللي بيناديها "مدير" نشط (bd_is_admin()).
--  كلمة السر بتتحفظ مشفّرة (bcrypt) في Supabase Auth بس — مش في clinic_users.
--  تشغيل الملف أكتر من مرة آمن.
-- ══════════════════════════════════════════════════════════════════

-- helpers (same as step 01 — repeated here so this file also works on its own;
-- creating them changes NO permissions on any table)
create or replace function public.bd_username()
returns text language sql stable
as $$ select lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1)) $$;

create or replace function public.bd_is_staff()
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.clinic_users u
    where lower(u.username) = public.bd_username() and u.is_active is true)
$$;

create or replace function public.bd_is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.clinic_users u
    where lower(u.username) = public.bd_username() and u.is_active is true and u.role = 'admin')
$$;
revoke all on function public.bd_is_staff() from public, anon;
revoke all on function public.bd_is_admin() from public, anon;
grant execute on function public.bd_is_staff() to authenticated;
grant execute on function public.bd_is_admin() to authenticated;
grant execute on function public.bd_username() to authenticated;

-- helper: username → login email (same rule as the website)
create or replace function public.bd_login_email(p_username text)
returns text language sql immutable set search_path = '' as $$
  select lower(trim(coalesce(p_username, ''))) || '@bitdentra.local';
$$;

-- ── create the login, or change its password / username ─────────────
--  p_password      : new password (leave null to keep the current one)
--  p_old_username  : the username before editing (when it was renamed)
--  returns: 'created' | 'updated' | 'renamed' | 'unchanged' | 'no_login'
create or replace function public.bd_admin_sync_login(
  p_username text, p_password text default null, p_old_username text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email   text := public.bd_login_email(p_username);
  v_old     text := public.bd_login_email(coalesce(nullif(trim(p_old_username), ''), p_username));
  v_uid     uuid;
  v_result  text := 'unchanged';
begin
  if not public.bd_is_admin() then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  if coalesce(trim(p_username), '') = '' or p_username !~ '^[A-Za-z0-9._-]+$' then
    raise exception 'BAD_USERNAME' using errcode = '22023';
  end if;
  if p_password is not null and length(p_password) < 6 then
    raise exception 'PASSWORD_TOO_SHORT' using errcode = '22023';
  end if;

  select id into v_uid from auth.users where lower(email) = v_old limit 1;
  if v_uid is null and v_old <> v_email then
    select id into v_uid from auth.users where lower(email) = v_email limit 1;
  end if;

  if v_uid is null then
    if p_password is null then
      return 'no_login';
    end if;
    v_uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_email, extensions.crypt(p_password, extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
      now(), now(), '', '', '', '');
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_uid, v_uid::text, 'email',
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
      now(), now(), now());
    return 'created';
  end if;

  -- renamed in the website → move the login to the new email
  if exists (select 1 from auth.users where id = v_uid and lower(email) <> v_email) then
    if exists (select 1 from auth.users where lower(email) = v_email and id <> v_uid) then
      raise exception 'USERNAME_TAKEN' using errcode = '23505';
    end if;
    update auth.users set email = v_email, updated_at = now() where id = v_uid;
    update auth.identities
       set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
     where user_id = v_uid and provider = 'email';
    v_result := 'renamed';
  end if;

  if p_password is not null then
    update auth.users
       set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           updated_at = now()
     where id = v_uid;
    if v_result = 'unchanged' then v_result := 'updated'; end if;
  end if;
  return v_result;
end;
$$;

-- ── delete the login when the user is deleted from the website ─────
create or replace function public.bd_admin_delete_login(p_username text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid;
begin
  if not public.bd_is_admin() then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  -- never let an admin delete their own login by mistake
  if lower(trim(p_username)) = public.bd_username() then
    raise exception 'CANNOT_DELETE_SELF' using errcode = '42501';
  end if;
  select id into v_uid from auth.users where lower(email) = public.bd_login_email(p_username) limit 1;
  if v_uid is null then return false; end if;
  delete from auth.users where id = v_uid;   -- identities / sessions are removed with it
  return true;
end;
$$;

-- ── which website users have a login account (for the users page) ───
create or replace function public.bd_logins_status()
returns table (username text, has_login boolean, last_sign_in_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select u.username::text,
         (a.id is not null) as has_login,
         a.last_sign_in_at
    from public.clinic_users u
    left join auth.users a on lower(a.email) = public.bd_login_email(u.username)
   where public.bd_is_staff();
$$;

revoke all on function public.bd_admin_sync_login(text, text, text) from public, anon;
revoke all on function public.bd_admin_delete_login(text)            from public, anon;
revoke all on function public.bd_logins_status()                     from public, anon;
grant execute on function public.bd_admin_sync_login(text, text, text) to authenticated;
grant execute on function public.bd_admin_delete_login(text)            to authenticated;
grant execute on function public.bd_logins_status()                     to authenticated;
grant execute on function public.bd_login_email(text)                   to authenticated;

-- ── check: every website user and whether it has a login ────────────
select u.username, u.role, u.is_active,
       (a.id is not null)  as has_login,
       a.last_sign_in_at
  from public.clinic_users u
  left join auth.users a on lower(a.email) = public.bd_login_email(u.username)
 order by u.role, u.username;
