-- ============================================================================
-- BACHELOR ZONE BILLING V5.0 — ROW LEVEL SECURITY, STORAGE & AUTH TRIGGERS
-- Enforces strict multi-mess isolation, server/DB admin verification,
-- private financial boundaries, and protected Wi-Fi vault credentials.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. AUTOMATIC PROFILE & PREFERENCES CREATION ON SUPABASE AUTH SIGNUP
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_phone TEXT;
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
    id,
    full_name,
    email,
    phone,
    avatar_url,
    account_status
  )
  VALUES (
    NEW.id,
    v_full_name,
    NEW.email,
    v_phone,
    NEW.raw_user_meta_data ->> 'avatar_url',
    'pending_approval'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 2. AUTHORIZATION HELPER FUNCTIONS (SECURITY DEFINER, STABLE, NON-RECURSIVE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_mess_admin(p_mess_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_accounts aa
    WHERE aa.mess_id = p_mess_id
      AND aa.user_id = auth.uid()
      AND aa.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_mess_member(p_mess_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.mess_memberships mm
    WHERE mm.mess_id = p_mess_id
      AND mm.user_id = auth.uid()
      AND mm.approval_status = 'approved'
      AND mm.membership_status = 'active'
  ) OR public.is_mess_admin(p_mess_id);
$$;

CREATE OR REPLACE FUNCTION public.shares_approved_mess_with(p_other_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.mess_memberships m1
    JOIN public.mess_memberships m2 ON m1.mess_id = m2.mess_id
    WHERE m1.user_id = auth.uid()
      AND m2.user_id = p_other_user_id
      AND (
        (m1.approval_status = 'approved' AND m1.membership_status = 'active')
        OR public.is_mess_admin(m1.mess_id)
      )
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY ON ALL 30 TABLES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'mess_groups', 'admin_accounts', 'mess_memberships',
    'accounting_periods', 'meal_records', 'meal_requests', 'expense_categories',
    'market_expenses', 'expense_attachments', 'utility_bills', 'utility_allocations',
    'deposits', 'payment_confirmations', 'monthly_settlements', 'bazar_schedules',
    'cooking_schedules', 'custom_events', 'event_members', 'event_payments',
    'wifi_networks', 'wifi_access_requests', 'whatsapp_settings', 'notifications',
    'notification_preferences', 'youtube_categories', 'youtube_videos',
    'app_settings', 'admin_action_logs', 'audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES
-- ----------------------------------------------------------------------------

-- PROFILES: User reads/updates safe own fields; fellow approved mess members & mess admin can read profile basics
CREATE POLICY profiles_select_policy ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.shares_approved_mess_with(id));

CREATE POLICY profiles_update_own_safe ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Prevent privilege escalation: user cannot self-approve account_status via direct client update
    AND account_status = (SELECT p.account_status FROM public.profiles p WHERE p.id = auth.uid())
  );

-- MESS GROUPS: Authenticated users can list active mess groups during registration join request; only mess admin updates
CREATE POLICY mess_groups_select ON public.mess_groups
  FOR SELECT TO authenticated
  USING (is_active = TRUE OR public.is_mess_admin(id));

CREATE POLICY mess_groups_admin_update ON public.mess_groups
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin(id))
  WITH CHECK (public.is_mess_admin(id));

-- ADMIN ACCOUNTS: Members of a mess can see admin contact card; only primary mess admin can update
CREATE POLICY admin_accounts_select ON public.admin_accounts
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_approved_mess_member(mess_id));

CREATE POLICY admin_accounts_update ON public.admin_accounts
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND is_active = TRUE)
  WITH CHECK (user_id = auth.uid() AND is_active = TRUE);

-- MESS MEMBERSHIPS: User sees own pending/approved membership; approved members see mess roster; admin manages all
CREATE POLICY memberships_select ON public.mess_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_approved_mess_member(mess_id)
  );

CREATE POLICY memberships_insert_request ON public.mess_memberships
  FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = auth.uid() AND role = 'member' AND approval_status = 'pending' AND membership_status = 'pending')
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY memberships_admin_update ON public.mess_memberships
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY memberships_admin_delete ON public.mess_memberships
  FOR DELETE TO authenticated
  USING (public.is_mess_admin(mess_id));

-- ACCOUNTING PERIODS: Approved members read; Admin manages
CREATE POLICY accounting_periods_select ON public.accounting_periods
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY accounting_periods_admin_all ON public.accounting_periods
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- MEAL RECORDS: Approved members view mess meal sheet; ONLY Admin writes official meal_records
CREATE POLICY meal_records_select ON public.meal_records
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY meal_records_admin_all ON public.meal_records
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- MEAL REQUESTS: Approved member submits & views own requests; Admin views & decides all in mess
CREATE POLICY meal_requests_select ON public.meal_requests
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY meal_requests_member_insert ON public.meal_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    member_id = auth.uid()
    AND public.is_approved_mess_member(mess_id)
    AND decision_status = 'pending'
  );

CREATE POLICY meal_requests_admin_update ON public.meal_requests
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- EXPENSE CATEGORIES: Readable by authenticated users (system categories have mess_id IS NULL); Admin manages custom
CREATE POLICY expense_categories_select ON public.expense_categories
  FOR SELECT TO authenticated
  USING (mess_id IS NULL OR public.is_approved_mess_member(mess_id));

CREATE POLICY expense_categories_admin_all ON public.expense_categories
  FOR ALL TO authenticated
  USING (mess_id IS NOT NULL AND public.is_mess_admin(mess_id))
  WITH CHECK (mess_id IS NOT NULL AND public.is_mess_admin(mess_id));

-- MARKET EXPENSES & ATTACHMENTS: Approved members view transparency ledger; ONLY Admin writes
CREATE POLICY market_expenses_select ON public.market_expenses
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY market_expenses_admin_all ON public.market_expenses
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY expense_attachments_select ON public.expense_attachments
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY expense_attachments_admin_all ON public.expense_attachments
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- UTILITY BILLS & ALLOCATIONS: Approved members view shared bills & own/shared allocations; ONLY Admin writes
CREATE POLICY utility_bills_select ON public.utility_bills
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY utility_bills_admin_all ON public.utility_bills
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY utility_allocations_select ON public.utility_allocations
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY utility_allocations_admin_all ON public.utility_allocations
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- DEPOSITS & PAYMENT CONFIRMATIONS: Strictly private per member + Mess Admin (Part 27: prevent member-to-member private financial leak)
CREATE POLICY deposits_select ON public.deposits
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY deposits_member_submit ON public.deposits
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      member_id = auth.uid()
      AND submitted_by = auth.uid()
      AND confirmation_status = 'pending'
      AND confirmed_by IS NULL
      AND public.is_approved_mess_member(mess_id)
    )
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY deposits_admin_manage ON public.deposits
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY payment_confirmations_select ON public.payment_confirmations
  FOR SELECT TO authenticated
  USING (
    public.is_mess_admin(mess_id)
    OR EXISTS (
      SELECT 1 FROM public.deposits d
      WHERE d.id = deposit_id AND d.member_id = auth.uid()
    )
  );

CREATE POLICY payment_confirmations_admin_insert ON public.payment_confirmations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_mess_admin(mess_id));

-- MONTHLY SETTLEMENTS: Private per member; Admin sees all in mess
CREATE POLICY monthly_settlements_select ON public.monthly_settlements
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY monthly_settlements_admin_all ON public.monthly_settlements
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- BAZAR & COOKING SCHEDULES: Approved members view; Admin manages
CREATE POLICY bazar_schedules_select ON public.bazar_schedules
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY bazar_schedules_admin_all ON public.bazar_schedules
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY cooking_schedules_select ON public.cooking_schedules
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY cooking_schedules_admin_all ON public.cooking_schedules
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- CUSTOM EVENTS, EVENT MEMBERS & EVENT PAYMENTS
CREATE POLICY custom_events_select ON public.custom_events
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY custom_events_admin_all ON public.custom_events
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY event_members_select ON public.event_members
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY event_members_admin_all ON public.event_members
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY event_payments_select ON public.event_payments
  FOR SELECT TO authenticated
  USING (
    (member_id = auth.uid() AND public.is_approved_mess_member(mess_id))
    OR public.is_mess_admin(mess_id)
  );

CREATE POLICY event_payments_admin_all ON public.event_payments
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- WI-FI SECURITY (Part 20 & Part 27):
-- Direct SELECT on wifi_networks is ONLY granted to Mess Admin OR members with an 'approved' wifi_access_requests row!
-- For listing available networks (without password) so unapproved members can request access, we provide a secure RPC below.
CREATE POLICY wifi_networks_select_authorized_only ON public.wifi_networks
  FOR SELECT TO authenticated
  USING (
    public.is_mess_admin(mess_id)
    OR (
      is_active = TRUE
      AND public.is_approved_mess_member(mess_id)
      AND EXISTS (
        SELECT 1 FROM public.wifi_access_requests war
        WHERE war.network_id = public.wifi_networks.id
          AND war.member_id = auth.uid()
          AND war.status = 'approved'
      )
    )
  );

CREATE POLICY wifi_networks_admin_all ON public.wifi_networks
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

CREATE POLICY wifi_access_requests_select ON public.wifi_access_requests
  FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR public.is_mess_admin(mess_id));

CREATE POLICY wifi_access_requests_member_insert ON public.wifi_access_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    member_id = auth.uid()
    AND status = 'pending'
    AND public.is_approved_mess_member(mess_id)
  );

CREATE POLICY wifi_access_requests_admin_update ON public.wifi_access_requests
  FOR UPDATE TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- Safe Wi-Fi Directory RPC: returns network list for approved mess members while MASKING wifi_password unless approved
CREATE OR REPLACE FUNCTION public.get_mess_wifi_directory(p_mess_id UUID)
RETURNS TABLE (
  id UUID,
  network_name TEXT,
  location TEXT,
  description TEXT,
  is_active BOOLEAN,
  access_status TEXT,
  wifi_password TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    wn.id,
    wn.network_name,
    wn.location,
    wn.description,
    wn.is_active,
    COALESCE(war.status, CASE WHEN public.is_mess_admin(p_mess_id) THEN 'approved' ELSE 'not_requested' END) AS access_status,
    CASE
      WHEN public.is_mess_admin(p_mess_id) OR war.status = 'approved' THEN wn.wifi_password
      ELSE NULL
    END AS wifi_password
  FROM public.wifi_networks wn
  LEFT JOIN public.wifi_access_requests war
    ON war.network_id = wn.id AND war.member_id = auth.uid()
  WHERE wn.mess_id = p_mess_id
    AND public.is_approved_mess_member(p_mess_id)
    AND (wn.is_active = TRUE OR public.is_mess_admin(p_mess_id))
  ORDER BY wn.created_at ASC;
$$;

-- WHATSAPP SETTINGS: Approved members read; Admin manages
CREATE POLICY whatsapp_settings_select ON public.whatsapp_settings
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY whatsapp_settings_admin_all ON public.whatsapp_settings
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- NOTIFICATIONS & PREFERENCES: Strictly private to recipient
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());

CREATE POLICY notifications_update_read_own ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

CREATE POLICY notifications_admin_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (mess_id IS NOT NULL AND public.is_mess_admin(mess_id));

CREATE POLICY notification_preferences_own ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- YOUTUBE CATEGORIES & VIDEOS: Published videos visible to authenticated users; Admin manages
CREATE POLICY youtube_categories_select ON public.youtube_categories
  FOR SELECT TO authenticated
  USING (is_active = TRUE);

CREATE POLICY youtube_videos_select ON public.youtube_videos
  FOR SELECT TO authenticated
  USING (
    (is_published = TRUE AND (mess_id IS NULL OR public.is_approved_mess_member(mess_id)))
    OR (mess_id IS NOT NULL AND public.is_mess_admin(mess_id))
  );

CREATE POLICY youtube_videos_admin_all ON public.youtube_videos
  FOR ALL TO authenticated
  USING (mess_id IS NOT NULL AND public.is_mess_admin(mess_id))
  WITH CHECK (mess_id IS NOT NULL AND public.is_mess_admin(mess_id));

-- APP SETTINGS: Approved members read operational cutoffs; Admin manages
CREATE POLICY app_settings_select ON public.app_settings
  FOR SELECT TO authenticated
  USING (public.is_approved_mess_member(mess_id));

CREATE POLICY app_settings_admin_all ON public.app_settings
  FOR ALL TO authenticated
  USING (public.is_mess_admin(mess_id))
  WITH CHECK (public.is_mess_admin(mess_id));

-- ADMIN ACTION LOGS & AUDIT LOGS: Read-only to Mess Admin
CREATE POLICY admin_action_logs_select ON public.admin_action_logs
  FOR SELECT TO authenticated
  USING (mess_id IS NOT NULL AND public.is_mess_admin(mess_id));

CREATE POLICY admin_action_logs_insert ON public.admin_action_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    admin_user_id = auth.uid()
    AND mess_id IS NOT NULL
    AND public.is_mess_admin(mess_id)
  );

CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (mess_id IS NOT NULL AND public.is_mess_admin(mess_id));

-- ----------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKETS & PRIVATE STORAGE POLICIES (Part 10, 14, 19, 27)
-- Path convention for all mess files: <mess_id>/<folder>/<filename>
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('mess-receipts', 'mess-receipts', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('deposit-slips', 'deposit-slips', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('event-banners', 'event-banners', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Receipt storage policies (approved mess members can view receipts of their mess; only mess admin uploads/deletes)
CREATE POLICY storage_mess_receipts_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'mess-receipts'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_approved_mess_member(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY storage_mess_receipts_admin_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'mess-receipts'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_mess_admin(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY storage_mess_receipts_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'mess-receipts'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_mess_admin(((storage.foldername(name))[1])::UUID)
  );

-- Deposit slips: path <mess_id>/<user_id>/<filename> — only owner or mess admin can read/upload
CREATE POLICY storage_deposit_slips_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'deposit-slips'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND (
      public.is_mess_admin(((storage.foldername(name))[1])::UUID)
      OR ((storage.foldername(name))[2] = auth.uid()::TEXT)
    )
  );

CREATE POLICY storage_deposit_slips_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'deposit-slips'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_approved_mess_member(((storage.foldername(name))[1])::UUID)
    AND (
      public.is_mess_admin(((storage.foldername(name))[1])::UUID)
      OR ((storage.foldername(name))[2] = auth.uid()::TEXT)
    )
  );

-- Event banners: approved mess members read; mess admin uploads
CREATE POLICY storage_event_banners_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'event-banners'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_approved_mess_member(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY storage_event_banners_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'event-banners'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_mess_admin(((storage.foldername(name))[1])::UUID)
  );

-- Avatars: path <user_id>/<filename>
CREATE POLICY storage_avatars_select ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'avatars');

CREATE POLICY storage_avatars_own_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
