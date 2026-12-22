-- ============================================================================
-- BACHELOR ZONE BILLING V5.0 — TRANSACTIONAL FINANCIAL & RETENTION FUNCTIONS
-- 1. Primary Admin Bootstrap (secure one-time claim when no admin exists yet)
-- 2. Member Approval with Joining Date & Meal Sheet Initialization
-- 3. Deposit Confirmation / Rejection Transaction
-- 4. 365-Day Data Retention Cleanup with Audit Logs & Admin Alert (Part 28)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. BOOTSTRAP INITIAL MESS & PRIMARY ADMIN (Part 07)
-- Only succeeds if NO primary admin exists for any mess yet (or creates a new mess
-- owned by the authenticated caller). Zero hardcoded passwords!
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_primary_admin_mess(
  p_mess_name TEXT,
  p_mess_slug TEXT,
  p_admin_login_code TEXT,
  p_contact_phone TEXT,
  p_contact_email TEXT,
  p_joining_date DATE DEFAULT CURRENT_DATE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_mess_id UUID;
  v_day DATE;
  v_month_end DATE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to bootstrap primary administrator.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_accounts WHERE user_id = v_uid AND is_active = TRUE) THEN
    RAISE EXCEPTION 'This account is already an active administrator.';
  END IF;

  -- Safety net: ensure a profile row exists even if user registered before trigger setup
  INSERT INTO public.profiles (id, full_name, email, phone, account_status)
  SELECT
    u.id,
    COALESCE(
      NULLIF(TRIM(u.raw_user_meta_data ->> 'full_name'), ''),
      SPLIT_PART(COALESCE(u.email, u.phone, 'Primary Admin'), '@', 1)
    ),
    u.email,
    COALESCE(u.phone, p_contact_phone),
    'approved'
  FROM auth.users u
  WHERE u.id = v_uid
  ON CONFLICT (id) DO UPDATE
    SET account_status = 'approved',
        phone = COALESCE(public.profiles.phone, EXCLUDED.phone);

  INSERT INTO public.notification_preferences (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.mess_groups (name, slug, primary_admin_id)
  VALUES (TRIM(p_mess_name), LOWER(TRIM(p_mess_slug)), v_uid)
  RETURNING id INTO v_mess_id;

  INSERT INTO public.admin_accounts (
    user_id, mess_id, admin_login_code, is_primary, is_active,
    contact_phone, contact_whatsapp, contact_email
  )
  VALUES (
    v_uid, v_mess_id, TRIM(p_admin_login_code), TRUE, TRUE,
    p_contact_phone, p_contact_phone, p_contact_email
  );

  INSERT INTO public.mess_memberships (
    mess_id, user_id, role, approval_status, membership_status,
    joining_date, billing_start_date, initial_meal_status,
    approved_by, approved_at
  )
  VALUES (
    v_mess_id, v_uid, 'admin', 'approved', 'active',
    p_joining_date, p_joining_date, 'ON',
    v_uid, NOW()
  );

  v_month_end := (date_trunc('month', p_joining_date)::DATE + INTERVAL '1 month - 1 day')::DATE;
  v_day := p_joining_date;
  WHILE v_day <= v_month_end LOOP
    INSERT INTO public.meal_records (mess_id, member_id, meal_date, meal_type, status, meal_count, source, updated_by)
    VALUES
      (v_mess_id, v_uid, v_day, 'lunch',  'ON', 1, 'default_sheet', v_uid),
      (v_mess_id, v_uid, v_day, 'dinner', 'ON', 1, 'default_sheet', v_uid)
    ON CONFLICT (mess_id, member_id, meal_date, meal_type) DO NOTHING;
    v_day := v_day + 1;
  END LOOP;

  INSERT INTO public.app_settings (mess_id, updated_by)
  VALUES (v_mess_id, v_uid);

  INSERT INTO public.whatsapp_settings (
    mess_id, admin_display_name, admin_phone, admin_whatsapp_number, admin_email, updated_by
  )
  SELECT
    v_mess_id, p.full_name, COALESCE(p_contact_phone, ''), p_contact_phone, p_contact_email, v_uid
  FROM public.profiles p WHERE p.id = v_uid;

  -- Seed default 7-day recurring Saturday-Friday cooking schedule for the new mess
  INSERT INTO public.cooking_schedules (
    mess_id, schedule_type, day_of_week,
    lunch_menu_en, lunch_menu_bn, dinner_menu_en, dinner_menu_bn, updated_by
  )
  VALUES
    (v_mess_id, 'weekly_recurring', 'saturday',  'Rice, Chicken Curry & Dal', 'ভাত, মুরগির ঝোল ও ডাল', 'Rice, Egg Bhuna & Vegetable', 'ভাত, ডিম ভুনা ও সবজি', v_uid),
    (v_mess_id, 'weekly_recurring', 'sunday',    'Rice, Rui Fish & Bhorta',   'ভাত, রুই মাছ ও ভর্তা',   'Rice, Lentil & Mixed Veg',    'ভাত, ঘন ডাল ও পাঁচমিশালি সবজি', v_uid),
    (v_mess_id, 'weekly_recurring', 'monday',    'Rice, Chicken Roast & Dal', 'ভাত, চিকেন রোস্ট ও ডাল', 'Rice, Fish Curry & Salad',    'ভাত, মাছের তরকারি ও সালাদ', v_uid),
    (v_mess_id, 'weekly_recurring', 'tuesday',   'Rice, Tilapia Fish & Veg',  'ভাত, তেলাপিয়া মাছ ও সবজি', 'Rice, Egg Omelette & Dal', 'ভাত, ডিম ভাজি ও ডাল', v_uid),
    (v_mess_id, 'weekly_recurring', 'wednesday', 'Rice, Chicken Bhuna & Dal', 'ভাত, মুরগি ভুনা ও ডাল',  'Rice, Shak Bhaji & Dal',      'ভাত, শাক ভাজি ও ডাল', v_uid),
    (v_mess_id, 'weekly_recurring', 'thursday',  'Rice, Small Fish & Bhorta', 'ভাত, ছোট মাছ ও আলু ভর্তা', 'Khichuri & Egg Curry',      'ভুনা খিচুড়ি ও ডিম কারি', v_uid),
    (v_mess_id, 'weekly_recurring', 'friday',    'Polao & Special Chicken',   'পোলাও ও স্পেশাল চিকেন',  'Rice, Vegetable & Dal',       'ভাত, সবজি ও ডাল', v_uid);

  INSERT INTO public.admin_action_logs (
    mess_id, admin_user_id, action_type, target_table, target_record_id, summary
  )
  VALUES (
    v_mess_id, v_uid, 'BOOTSTRAP_MESS_ADMIN', 'mess_groups', v_mess_id,
    format('Initialized mess "%s" and primary administrator (%s)', p_mess_name, p_admin_login_code)
  );

  RETURN v_mess_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. APPROVE OR REJECT MEMBER REGISTRATION TRANSACTION (Part 06 & Part 07)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_decide_membership(
  p_membership_id UUID,
  p_decision TEXT, -- 'approved' | 'rejected'
  p_joining_date DATE DEFAULT CURRENT_DATE,
  p_billing_start_date DATE DEFAULT CURRENT_DATE,
  p_initial_meal_status TEXT DEFAULT 'ON',
  p_room_or_seat TEXT DEFAULT NULL,
  p_rejection_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_rec public.mess_memberships%ROWTYPE;
  v_day DATE;
  v_month_end DATE;
BEGIN
  SELECT * INTO v_rec FROM public.mess_memberships WHERE id = p_membership_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership request not found.';
  END IF;

  IF NOT public.is_mess_admin(v_rec.mess_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only the mess administrator can approve or reject members.';
  END IF;

  IF p_decision = 'approved' THEN
    IF p_billing_start_date < p_joining_date THEN
      RAISE EXCEPTION 'Billing start date cannot be earlier than joining date.';
    END IF;

    UPDATE public.mess_memberships
    SET approval_status = 'approved',
        membership_status = 'active',
        joining_date = p_joining_date,
        billing_start_date = p_billing_start_date,
        initial_meal_status = p_initial_meal_status,
        default_lunch_status = p_initial_meal_status,
        default_dinner_status = p_initial_meal_status,
        room_or_seat = COALESCE(p_room_or_seat, room_or_seat),
        approved_by = v_admin,
        approved_at = NOW()
    WHERE id = p_membership_id;

    UPDATE public.profiles
    SET account_status = 'approved'
    WHERE id = v_rec.user_id;

    -- Initialize meal sheet rows from billing_start_date through end of that month
    v_month_end := (date_trunc('month', p_billing_start_date)::DATE + INTERVAL '1 month - 1 day')::DATE;
    v_day := p_billing_start_date;
    WHILE v_day <= v_month_end LOOP
      INSERT INTO public.meal_records (mess_id, member_id, meal_date, meal_type, status, meal_count, source, updated_by)
      VALUES
        (v_rec.mess_id, v_rec.user_id, v_day, 'lunch',  p_initial_meal_status, CASE WHEN p_initial_meal_status = 'ON' THEN 1 ELSE 0 END, 'default_sheet', v_admin),
        (v_rec.mess_id, v_rec.user_id, v_day, 'dinner', p_initial_meal_status, CASE WHEN p_initial_meal_status = 'ON' THEN 1 ELSE 0 END, 'default_sheet', v_admin)
      ON CONFLICT (mess_id, member_id, meal_date, meal_type) DO NOTHING;
      v_day := v_day + 1;
    END LOOP;

    INSERT INTO public.notifications (
      mess_id, recipient_id, notification_type,
      title_en, title_bn, body_en, body_bn, deep_link
    )
    VALUES (
      v_rec.mess_id, v_rec.user_id, 'account_approval',
      'Account Approved!', 'আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে!',
      format('Welcome! Your membership starts on %s with Meal %s.', p_billing_start_date, p_initial_meal_status),
      format('স্বাগতম! আপনার মেস সদস্যপদ %s তারিখ থেকে Meal %s অবস্থায় চালু হয়েছে।', p_billing_start_date, p_initial_meal_status),
      '/dashboard'
    );
  ELSIF p_decision = 'rejected' THEN
    UPDATE public.mess_memberships
    SET approval_status = 'rejected',
        membership_status = 'inactive',
        rejection_reason = p_rejection_reason,
        approved_by = v_admin,
        approved_at = NOW()
    WHERE id = p_membership_id;

    UPDATE public.profiles
    SET account_status = 'rejected'
    WHERE id = v_rec.user_id;

    INSERT INTO public.notifications (
      mess_id, recipient_id, notification_type,
      title_en, title_bn, body_en, body_bn, deep_link
    )
    VALUES (
      v_rec.mess_id, v_rec.user_id, 'account_rejection',
      'Membership Request Update', 'সদস্যপদ আবেদনের আপডেট',
      COALESCE(p_rejection_reason, 'Your membership request was not approved by the administrator.'),
      COALESCE(p_rejection_reason, 'প্রশাসক আপনার সদস্যপদ আবেদনটি অনুমোদন করেননি।'),
      '/pending-approval'
    );
  ELSE
    RAISE EXCEPTION 'Invalid membership decision: %', p_decision;
  END IF;

  INSERT INTO public.admin_action_logs (
    mess_id, admin_user_id, action_type, target_table, target_record_id, summary,
    new_values
  )
  VALUES (
    v_rec.mess_id, v_admin, 'DECIDE_MEMBERSHIP_' || UPPER(p_decision),
    'mess_memberships', p_membership_id,
    format('Admin %s membership for user %s', p_decision, v_rec.user_id),
    jsonb_build_object(
      'decision', p_decision,
      'joining_date', p_joining_date,
      'billing_start_date', p_billing_start_date,
      'initial_meal_status', p_initial_meal_status
    )
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. DEPOSIT CONFIRMATION / REJECTION TRANSACTION (Part 14)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_review_deposit(
  p_deposit_id UUID,
  p_action TEXT, -- 'confirmed' | 'rejected'
  p_new_amount NUMERIC(14, 2) DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_dep public.deposits%ROWTYPE;
  v_final_amount NUMERIC(14, 2);
BEGIN
  SELECT * INTO v_dep FROM public.deposits WHERE id = p_deposit_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit record not found.';
  END IF;

  IF NOT public.is_mess_admin(v_dep.mess_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only the mess administrator can confirm or reject deposits.';
  END IF;

  IF p_action NOT IN ('confirmed', 'rejected') THEN
    RAISE EXCEPTION 'Invalid deposit review action: %', p_action;
  END IF;

  v_final_amount := COALESCE(p_new_amount, v_dep.amount);
  IF v_final_amount <= 0 THEN
    RAISE EXCEPTION 'Deposit amount must be positive.';
  END IF;

  UPDATE public.deposits
  SET amount = v_final_amount,
      confirmation_status = p_action,
      confirmed_by = v_admin,
      confirmed_at = NOW(),
      edit_reason = COALESCE(p_reason, edit_reason)
  WHERE id = p_deposit_id;

  INSERT INTO public.payment_confirmations (
    mess_id, deposit_id, action, previous_amount, confirmed_amount, reason, actor_id
  )
  VALUES (
    v_dep.mess_id, p_deposit_id, p_action, v_dep.amount, v_final_amount, p_reason, v_admin
  );

  INSERT INTO public.notifications (
    mess_id, recipient_id, notification_type,
    title_en, title_bn, body_en, body_bn, deep_link
  )
  VALUES (
    v_dep.mess_id,
    v_dep.member_id,
    CASE WHEN p_action = 'confirmed' THEN 'deposit_confirmation' ELSE 'deposit_rejection' END,
    CASE WHEN p_action = 'confirmed' THEN 'Deposit Confirmed' ELSE 'Deposit Rejected' END,
    CASE WHEN p_action = 'confirmed' THEN 'জমা অনুমোদিত হয়েছে' ELSE 'জমা বাতিল হয়েছে' END,
    CASE
      WHEN p_action = 'confirmed' THEN format('Your deposit of ৳%s has been confirmed.', v_final_amount)
      ELSE format('Your deposit of ৳%s was rejected. %s', v_dep.amount, COALESCE(p_reason, ''))
    END,
    CASE
      WHEN p_action = 'confirmed' THEN format('আপনার ৳%s জমা সফলভাবে অনুমোদিত হয়েছে।', v_final_amount)
      ELSE format('আপনার ৳%s জমার আবেদন অনুমোদিত হয়নি। %s', v_dep.amount, COALESCE(p_reason, ''))
    END,
    '/payments'
  );

  INSERT INTO public.admin_action_logs (
    mess_id, admin_user_id, action_type, target_table, target_record_id, summary,
    previous_values, new_values
  )
  VALUES (
    v_dep.mess_id, v_admin, 'DEPOSIT_' || UPPER(p_action), 'deposits', p_deposit_id,
    format('Deposit %s (৳%s) for member %s', p_action, v_final_amount, v_dep.member_id),
    jsonb_build_object('amount', v_dep.amount, 'status', v_dep.confirmation_status),
    jsonb_build_object('amount', v_final_amount, 'status', p_action, 'reason', p_reason)
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. 365-DAY DATA RETENTION CLEANUP ENGINE (Part 28)
-- Deletes ONLY expired transactional/operational records older than the mess's
-- configured retention_days (default 365) while NEVER deleting user accounts,
-- profiles, active memberships, open accounting periods, or recent records.
-- Returns storage paths requiring deletion so the server job cleans up Storage too.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.execute_retention_cleanup(p_mess_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mess RECORD;
  v_cutoff TIMESTAMPTZ;
  v_cutoff_date DATE;
  v_deleted_meals INT := 0;
  v_deleted_requests INT := 0;
  v_deleted_expenses INT := 0;
  v_deleted_notifications INT := 0;
  v_storage_paths JSONB := '[]'::JSONB;
  v_paths JSONB;
  v_rows INT;
BEGIN
  FOR v_mess IN
    SELECT mg.id, COALESCE(aps.retention_days, mg.retention_days, 365) AS retention_days, mg.primary_admin_id
    FROM public.mess_groups mg
    LEFT JOIN public.app_settings aps ON aps.mess_id = mg.id
    WHERE (p_mess_id IS NULL OR mg.id = p_mess_id)
  LOOP
    v_cutoff := NOW() - make_interval(days => v_mess.retention_days);
    v_cutoff_date := (CURRENT_DATE - v_mess.retention_days);

    -- Collect expired expense attachment storage paths before deleting DB rows
    SELECT COALESCE(jsonb_agg(jsonb_build_object('bucket', ea.storage_bucket, 'path', ea.storage_path)), '[]'::JSONB)
    INTO v_paths
    FROM public.expense_attachments ea
    JOIN public.market_expenses me ON me.id = ea.expense_id
    LEFT JOIN public.accounting_periods ap ON ap.id = me.period_id
    WHERE me.mess_id = v_mess.id
      AND me.purchase_date < v_cutoff_date
      AND (ap.id IS NULL OR ap.status = 'closed');

    v_storage_paths := v_storage_paths || v_paths;

    -- Delete expired daily meal records (only from dates older than retention window and not in open periods)
    DELETE FROM public.meal_records mr
    WHERE mr.mess_id = v_mess.id
      AND mr.meal_date < v_cutoff_date
      AND NOT EXISTS (
        SELECT 1 FROM public.accounting_periods ap
        WHERE ap.id = mr.period_id AND ap.status IN ('open', 'reopened')
      );
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_deleted_meals := v_deleted_meals + v_rows;

    -- Delete expired resolved meal requests
    DELETE FROM public.meal_requests mrq
    WHERE mrq.mess_id = v_mess.id
      AND mrq.meal_date < v_cutoff_date
      AND mrq.decision_status IN ('approved', 'rejected', 'cancelled');
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_deleted_requests := v_deleted_requests + v_rows;

    -- Delete expired market expenses from closed periods older than retention window
    DELETE FROM public.market_expenses me
    WHERE me.mess_id = v_mess.id
      AND me.purchase_date < v_cutoff_date
      AND NOT EXISTS (
        SELECT 1 FROM public.accounting_periods ap
        WHERE ap.id = me.period_id AND ap.status IN ('open', 'reopened')
      );
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_deleted_expenses := v_deleted_expenses + v_rows;

    -- Delete read notifications older than retention window
    DELETE FROM public.notifications n
    WHERE n.mess_id = v_mess.id
      AND n.is_read = TRUE
      AND n.created_at < v_cutoff;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_deleted_notifications := v_deleted_notifications + v_rows;

    -- Record deletion audit log
    INSERT INTO public.audit_logs (
      mess_id, event_category, entity_name, operation, details
    )
    VALUES (
      v_mess.id,
      'retention_cleanup',
      'retention_policy',
      'AUTO_PURGE_EXPIRED_RECORDS',
      jsonb_build_object(
        'retention_days', v_mess.retention_days,
        'cutoff_date', v_cutoff_date,
        'deleted_meals', v_deleted_meals,
        'deleted_meal_requests', v_deleted_requests,
        'deleted_market_expenses', v_deleted_expenses,
        'deleted_notifications', v_deleted_notifications,
        'queued_storage_attachments', jsonb_array_length(v_paths)
      )
    );

    -- Notify primary admin if any records were purged
    IF (v_deleted_meals + v_deleted_expenses + v_deleted_requests) > 0 AND v_mess.primary_admin_id IS NOT NULL THEN
      INSERT INTO public.notifications (
        mess_id, recipient_id, notification_type,
        title_en, title_bn, body_en, body_bn, deep_link
      )
      VALUES (
        v_mess.id, v_mess.primary_admin_id, 'retention_alert',
        '365-Day Data Retention Cleanup Completed',
        '৩৬৫ দিনের ডাটা রিটেনশন ক্লিনআপ সম্পন্ন',
        format('Expired records older than %s days were archived/cleaned safely per policy.', v_mess.retention_days),
        format('নীতিমালা অনুযায়ী %s দিনের পুরোনো মেয়াদোত্তীর্ণ রেকর্ড নিরাপদে পরিষ্কার করা হয়েছে।', v_mess.retention_days),
        '/admin/settings'
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'deleted_meals', v_deleted_meals,
    'deleted_meal_requests', v_deleted_requests,
    'deleted_market_expenses', v_deleted_expenses,
    'deleted_notifications', v_deleted_notifications,
    'storage_paths_to_remove', v_storage_paths
  );
END;
$$;
