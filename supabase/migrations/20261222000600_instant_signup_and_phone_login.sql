-- Instant signup auto-confirmation, crash-proof phone profile trigger, and BD mobile login lookup RPC
CREATE OR REPLACE FUNCTION public.auto_confirm_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_confirm_auth_user ON auth.users;
CREATE TRIGGER trg_auto_confirm_auth_user
  BEFORE INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_confirm_auth_user();

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_key;
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles (phone);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_phone TEXT;
  v_req_mess UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, NEW.phone, 'Mess Resident'), '@', 1)
  );
  v_phone := COALESCE(
    NULLIF(TRIM(NEW.phone), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '')
  );

  INSERT INTO public.profiles (
    id, full_name, email, phone, avatar_url, account_status
  )
  VALUES (
    NEW.id, v_full_name, NEW.email, v_phone,
    NEW.raw_user_meta_data ->> 'avatar_url', 'pending_approval'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  BEGIN
    IF NULLIF(TRIM(NEW.raw_user_meta_data ->> 'requested_mess_id'), '') IS NOT NULL THEN
      v_req_mess := (NEW.raw_user_meta_data ->> 'requested_mess_id')::UUID;
      INSERT INTO public.mess_memberships (
        mess_id, user_id, role, approval_status, membership_status
      )
      VALUES (
        v_req_mess, NEW.id, 'member', 'pending', 'pending'
      )
      ON CONFLICT (mess_id, user_id) DO NOTHING;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_login_email_by_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT;
  v_norm TEXT;
  v_short TEXT;
  v_email TEXT;
BEGIN
  v_clean := regexp_replace(TRIM(COALESCE(p_phone, '')), '[\s-]+', '', 'g');
  IF v_clean LIKE '+8801%' THEN
    v_norm := v_clean;
    v_short := substring(v_clean FROM 4);
  ELSIF v_clean LIKE '01%' THEN
    v_norm := '+88' || v_clean;
    v_short := v_clean;
  ELSE
    RETURN NULL;
  END IF;

  SELECT p.email INTO v_email
  FROM public.profiles p
  WHERE (p.phone = v_norm OR p.phone = v_short)
    AND p.email IS NOT NULL
  ORDER BY p.created_at DESC
  LIMIT 1;

  RETURN v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_login_email_by_phone(TEXT) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
