-- ============================================================================
-- Admin login fix: create (or repair) the /admin account in Supabase Auth.
--
-- Why "Invalid login credentials": the admin page signs in with Supabase Auth.
-- schema.sql creates tables only, never users, so in the current Supabase
-- project there is no auth user for admin@raiandassociates.com.pk (or it has a
-- different password). Supabase gives the same "Invalid login credentials"
-- answer for both cases.
--
-- How to run: Supabase Dashboard > SQL Editor > New query > paste this file.
--   1. Replace CHANGE_ME_TO_A_STRONG_PASSWORD below with the password you want.
--   2. Run it. It is safe to run again: an existing user keeps its id and only
--      gets the new password, a confirmed email and any ban lifted.
--   3. Clear the password from the editor afterwards (do not save the query).
-- Then sign in at https://raiandassociates.com.pk/admin with that password.
-- ============================================================================

-- Step 0 (optional): see whether the user exists and why it might be refused.
-- select id, email, email_confirmed_at, banned_until, last_sign_in_at
-- from auth.users where lower(email) = 'admin@raiandassociates.com.pk';

do $$
declare
  v_email    text := 'admin@raiandassociates.com.pk';
  v_password text := 'CHANGE_ME_TO_A_STRONG_PASSWORD';
  v_uid      uuid;
begin
  if v_password = 'CHANGE_ME_TO_A_STRONG_PASSWORD' or length(v_password) < 8 then
    raise exception 'Set v_password to a real password (8+ characters) before running.';
  end if;

  select id into v_uid from auth.users where lower(email) = lower(v_email) limit 1;

  if v_uid is null then
    v_uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      lower(v_email), extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_uid, v_uid::text, 'email',
      jsonb_build_object('sub', v_uid::text, 'email', lower(v_email), 'email_verified', true),
      now(), now(), now()
    );

    raise notice 'Created admin user % (%).', v_email, v_uid;
  else
    update auth.users
       set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           banned_until       = null,
           updated_at         = now()
     where id = v_uid;

    -- Make sure the email identity exists (sign-in needs it).
    if not exists (select 1 from auth.identities where user_id = v_uid and provider = 'email') then
      insert into auth.identities (
        id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), v_uid, v_uid::text, 'email',
        jsonb_build_object('sub', v_uid::text, 'email', lower(v_email), 'email_verified', true),
        now(), now(), now()
      );
    end if;

    raise notice 'Reset password for existing admin user % (%).', v_email, v_uid;
  end if;
end $$;
