-- ============================================================================
-- BACHELOR ZONE BILLING V5.0 — COMPLETE POSTGRESQL SCHEMA (PART 26)
-- Normalized relational schema supporting multi-mess isolation, precision BDT
-- decimal accounting, immutable financial snapshots, and 365-day retention.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 0. AUTOMATIC UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1:1 with auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT UNIQUE,
  phone TEXT UNIQUE CHECK (
    phone IS NULL OR phone ~ '^(\+8801[3-9][0-9]{8}|01[3-9][0-9]{8})$'
  ),
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'bn' CHECK (preferred_language IN ('bn', 'en')),
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  vibration_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL DEFAULT 'pending_approval'
    CHECK (account_status IN ('pending_approval', 'approved', 'rejected', 'suspended')),
  fcm_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. MESS GROUPS (Multi-mess architecture — Part 05)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mess_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT,
  logo_url TEXT,
  address TEXT,
  currency_code TEXT NOT NULL DEFAULT 'BDT',
  primary_admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  default_meal_status TEXT NOT NULL DEFAULT 'ON' CHECK (default_meal_status IN ('ON', 'OFF')),
  meal_billing_method TEXT NOT NULL DEFAULT 'equal_split'
    CHECK (meal_billing_method IN ('equal_split', 'fixed_rate', 'custom_weighted')),
  fixed_meal_rate NUMERIC(12, 2) CHECK (fixed_meal_rate IS NULL OR fixed_meal_rate >= 0),
  rounding_policy TEXT NOT NULL DEFAULT 'half_up_2dp'
    CHECK (rounding_policy IN ('half_up_2dp', 'round_nearest_taka', 'ceil_taka')),
  retention_days INTEGER NOT NULL DEFAULT 365 CHECK (retention_days >= 30),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. ADMIN ACCOUNTS (Part 07 — Fixed Admin User ID, secure server verification)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  admin_login_code TEXT NOT NULL UNIQUE CHECK (char_length(trim(admin_login_code)) >= 3),
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  contact_phone TEXT,
  contact_whatsapp TEXT,
  contact_email TEXT,
  appointed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, mess_id)
);

-- ----------------------------------------------------------------------------
-- 4. MESS MEMBERSHIPS (Part 06 — Approval, Joining Date & Billing Start Date)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mess_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  membership_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (membership_status IN ('pending', 'active', 'inactive', 'left')),
  joining_date DATE,
  billing_start_date DATE,
  initial_meal_status TEXT NOT NULL DEFAULT 'ON' CHECK (initial_meal_status IN ('ON', 'OFF')),
  default_lunch_status TEXT NOT NULL DEFAULT 'ON' CHECK (default_lunch_status IN ('ON', 'OFF')),
  default_dinner_status TEXT NOT NULL DEFAULT 'ON' CHECK (default_dinner_status IN ('ON', 'OFF')),
  room_or_seat TEXT,
  rejection_reason TEXT,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  left_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (mess_id, user_id),
  CHECK (billing_start_date IS NULL OR joining_date IS NULL OR billing_start_date >= joining_date)
);

-- ----------------------------------------------------------------------------
-- 5. ACCOUNTING PERIODS (Part 16 — Monthly periods, close/reopen, snapshots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_year INTEGER NOT NULL CHECK (period_year BETWEEN 2025 AND 2100),
  period_month INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_label TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'reopened')),
  meal_billing_method TEXT NOT NULL DEFAULT 'equal_split'
    CHECK (meal_billing_method IN ('equal_split', 'fixed_rate', 'custom_weighted')),
  calculated_meal_rate NUMERIC(12, 4) NOT NULL DEFAULT 0,
  total_market_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_gas_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_event_in_meal_pool NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_consumed_meals NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_utility_bills NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_deposits_confirmed NUMERIC(14, 2) NOT NULL DEFAULT 0,
  snapshot_json JSONB,
  closed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  closed_at TIMESTAMPTZ,
  reopened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reopened_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (mess_id, period_year, period_month),
  CHECK (end_date >= start_date)
);

-- ----------------------------------------------------------------------------
-- 6. MEAL RECORDS (Part 09 — Lunch & Dinner ON/OFF, Unique per member+date+type)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE SET NULL,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('lunch', 'dinner')),
  status TEXT NOT NULL DEFAULT 'ON' CHECK (status IN ('ON', 'OFF')),
  meal_count NUMERIC(4, 2) NOT NULL DEFAULT 1 CHECK (
    (status = 'ON' AND meal_count > 0) OR (status = 'OFF' AND meal_count = 0)
  ),
  source TEXT NOT NULL DEFAULT 'default_sheet'
    CHECK (source IN ('default_sheet', 'approved_request', 'admin_manual')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (mess_id, member_id, meal_date, meal_type)
);

-- ----------------------------------------------------------------------------
-- 7. MEAL REQUESTS (Part 09 — User Meal OFF / ON change requests & decisions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meal_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('lunch', 'dinner', 'both')),
  requested_status TEXT NOT NULL DEFAULT 'OFF' CHECK (requested_status IN ('OFF', 'ON')),
  reason TEXT,
  decision_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (decision_status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. EXPENSE CATEGORIES (Part 10 — Market + Gas categories)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  is_gas BOOLEAN NOT NULL DEFAULT FALSE,
  include_in_meal_pool BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 100,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE NULLS NOT DISTINCT (mess_id, slug)
);

-- ----------------------------------------------------------------------------
-- 9. MARKET EXPENSES (Part 10 & Part 11 — Market & Gas expenses)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.market_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE SET NULL,
  category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
  item_name TEXT NOT NULL CHECK (char_length(trim(item_name)) >= 1),
  quantity NUMERIC(12, 3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  unit_price NUMERIC(12, 2),
  total_price NUMERIC(14, 2) NOT NULL CHECK (total_price >= 0),
  purchase_date DATE NOT NULL,
  description TEXT,
  shopper_member_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. EXPENSE ATTACHMENTS (Part 10 — Private Supabase Storage receipts/photos)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  expense_id UUID NOT NULL REFERENCES public.market_expenses(id) ON DELETE CASCADE,
  storage_bucket TEXT NOT NULL DEFAULT 'mess-receipts',
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. UTILITY BILLS (Part 12 — Shared Utility Bills; Gas blocked from duplication)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.utility_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE SET NULL,
  billing_year INTEGER NOT NULL CHECK (billing_year BETWEEN 2025 AND 2100),
  billing_month INTEGER NOT NULL CHECK (billing_month BETWEEN 1 AND 12),
  category TEXT NOT NULL CHECK (category IN ('electricity', 'wifi', 'maid_bua', 'other_shared')),
  title TEXT NOT NULL,
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount >= 0),
  allocation_method TEXT NOT NULL DEFAULT 'equal_split'
    CHECK (allocation_method IN ('equal_split', 'custom')),
  due_date DATE,
  notes TEXT,
  added_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. UTILITY ALLOCATIONS (Part 12 — Per-member share & payment status)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.utility_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  utility_bill_id UUID NOT NULL REFERENCES public.utility_bills(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  allocated_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (allocated_amount >= 0),
  is_custom_override BOOLEAN NOT NULL DEFAULT FALSE,
  override_reason TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'settled_via_deposit', 'paid_direct', 'waived')),
  paid_at TIMESTAMPTZ,
  marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (utility_bill_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 13. DEPOSITS (Part 14 — Pending deposits excluded from balance until confirmed)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE SET NULL,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  deposit_date DATE NOT NULL,
  payment_method TEXT NOT NULL
    CHECK (payment_method IN ('cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'other')),
  transaction_reference TEXT,
  receipt_storage_path TEXT,
  notes TEXT,
  confirmation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (confirmation_status IN ('pending', 'confirmed', 'rejected')),
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  edit_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 14. PAYMENT CONFIRMATIONS (Part 14 — Immutable ledger of deposit confirmations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  deposit_id UUID NOT NULL REFERENCES public.deposits(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('confirmed', 'rejected', 'edited')),
  previous_amount NUMERIC(14, 2),
  confirmed_amount NUMERIC(14, 2) NOT NULL,
  reason TEXT,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  acted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 15. MONTHLY SETTLEMENTS (Part 13, 15, 16 — Member monthly snapshot & balance)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monthly_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID NOT NULL REFERENCES public.accounting_periods(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lunch_meals NUMERIC(10, 2) NOT NULL DEFAULT 0,
  dinner_meals NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_meals NUMERIC(10, 2) NOT NULL DEFAULT 0,
  meal_off_count INTEGER NOT NULL DEFAULT 0,
  applied_meal_rate NUMERIC(12, 4) NOT NULL DEFAULT 0,
  meal_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
  shared_utility_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
  custom_event_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
  other_approved_charges NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_payable NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_deposited NUMERIC(14, 2) NOT NULL DEFAULT 0,
  net_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  settlement_state TEXT NOT NULL DEFAULT 'open'
    CHECK (settlement_state IN ('open', 'refundable', 'outstanding', 'settled')),
  is_finalized BOOLEAN NOT NULL DEFAULT FALSE,
  calculation_breakdown JSONB,
  finalized_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (period_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 16. BAZAR SCHEDULES (Part 17 — Shopping duty assignments & reminders)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bazar_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  assigned_member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shopping_date DATE NOT NULL,
  responsibility_title TEXT NOT NULL DEFAULT 'Daily Bazar Duty',
  description TEXT,
  completion_status TEXT NOT NULL DEFAULT 'upcoming'
    CHECK (completion_status IN ('upcoming', 'in_progress', 'completed', 'missed', 'reassigned')),
  reminder_sent_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  assigned_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 17. COOKING SCHEDULES (Part 18 — Weekly Saturday–Friday + Date Overrides)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cooking_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  schedule_type TEXT NOT NULL DEFAULT 'weekly_recurring'
    CHECK (schedule_type IN ('weekly_recurring', 'date_override')),
  day_of_week TEXT CHECK (
    day_of_week IS NULL OR day_of_week IN (
      'saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'
    )
  ),
  override_date DATE,
  lunch_menu_en TEXT NOT NULL,
  lunch_menu_bn TEXT NOT NULL,
  dinner_menu_en TEXT NOT NULL,
  dinner_menu_bn TEXT NOT NULL,
  notes TEXT,
  notify_members BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (schedule_type = 'weekly_recurring' AND day_of_week IS NOT NULL AND override_date IS NULL)
    OR (schedule_type = 'date_override' AND override_date IS NOT NULL)
  ),
  UNIQUE (mess_id, schedule_type, day_of_week),
  UNIQUE (mess_id, override_date)
);

-- ----------------------------------------------------------------------------
-- 18. CUSTOM EVENTS (Part 19 — Method A: Separate vs Method B: Add to Meal Pool)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.custom_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  period_id UUID REFERENCES public.accounting_periods(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  event_date DATE NOT NULL,
  event_time TIME,
  total_cost NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  fixed_contribution NUMERIC(14, 2) CHECK (fixed_contribution IS NULL OR fixed_contribution >= 0),
  billing_method TEXT NOT NULL DEFAULT 'separate_event_billing'
    CHECK (billing_method IN ('separate_event_billing', 'add_to_meal_billing')),
  payment_deadline DATE,
  image_storage_path TEXT,
  status TEXT NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'completed', 'cancelled')),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 19. EVENT MEMBERS (Part 19 — Eligible participants & individual contribution)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.custom_events(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  required_contribution NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (required_contribution >= 0),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid', 'included_in_meal_pool', 'waived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 20. EVENT PAYMENTS (Part 19 — Confirmed separate event payments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.custom_events(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_paid NUMERIC(14, 2) NOT NULL CHECK (amount_paid > 0),
  payment_method TEXT NOT NULL DEFAULT 'cash',
  transaction_reference TEXT,
  confirmed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 21. WIFI NETWORKS (Part 20 — Protected Wi-Fi vault; password hidden from unapproved)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wifi_networks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  network_name TEXT NOT NULL CHECK (char_length(trim(network_name)) >= 1),
  wifi_password TEXT NOT NULL CHECK (char_length(wifi_password) >= 1),
  location TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 22. WIFI ACCESS REQUESTS (Part 20 — Request, Approve, Reject, Revoke)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wifi_access_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  network_id UUID NOT NULL REFERENCES public.wifi_networks(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  request_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (network_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 23. WHATSAPP SETTINGS (Part 21 — Official WhatsApp link & Admin Contact)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.whatsapp_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL UNIQUE REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  group_invite_url TEXT CHECK (
    group_invite_url IS NULL OR group_invite_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]+$'
  ),
  admin_display_name TEXT NOT NULL,
  admin_phone TEXT NOT NULL,
  admin_whatsapp_number TEXT,
  admin_email TEXT,
  community_notice_en TEXT,
  community_notice_bn TEXT,
  is_group_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 24. NOTIFICATIONS (Part 22 — 18 notification categories, read status, deep link)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL CHECK (notification_type IN (
    'account_approval',
    'account_rejection',
    'meal_off_request',
    'meal_off_approval',
    'meal_off_rejection',
    'deposit_confirmation',
    'deposit_rejection',
    'new_market_expense',
    'new_shared_bill',
    'outstanding_payment_reminder',
    'shopping_duty',
    'cooking_schedule',
    'custom_event',
    'event_payment_reminder',
    'wifi_approval',
    'wifi_rejection',
    'new_youtube_video',
    'admin_announcement',
    'retention_alert'
  )),
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_bn TEXT NOT NULL,
  deep_link TEXT NOT NULL DEFAULT '/dashboard',
  metadata JSONB,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  push_dispatched BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 25. NOTIFICATION PREFERENCES (Part 22 — Per-user toggleable channels)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  meal_updates BOOLEAN NOT NULL DEFAULT TRUE,
  expense_updates BOOLEAN NOT NULL DEFAULT TRUE,
  billing_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  schedule_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  event_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  tutorial_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  announcement_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 26. YOUTUBE CATEGORIES (Part 23 — Watch & Learn tutorial categories)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.youtube_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 27. YOUTUBE VIDEOS (Part 23 — Validated YouTube tutorials)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.youtube_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.youtube_categories(id) ON DELETE RESTRICT,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  description_en TEXT,
  description_bn TEXT,
  youtube_url TEXT NOT NULL,
  youtube_video_id TEXT NOT NULL CHECK (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  thumbnail_url TEXT NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 100,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 28. APP SETTINGS (Part 07, 25, 28 — Mess/App operational settings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID NOT NULL UNIQUE REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  meal_cutoff_lunch_time TIME NOT NULL DEFAULT '10:30:00',
  meal_cutoff_dinner_time TIME NOT NULL DEFAULT '17:30:00',
  auto_monthly_reminder_day INTEGER NOT NULL DEFAULT 1 CHECK (auto_monthly_reminder_day BETWEEN 1 AND 28),
  bazar_reminder_hours_before INTEGER NOT NULL DEFAULT 18 CHECK (bazar_reminder_hours_before BETWEEN 1 AND 72),
  retention_days INTEGER NOT NULL DEFAULT 365 CHECK (retention_days >= 30),
  allow_member_deposit_submission BOOLEAN NOT NULL DEFAULT TRUE,
  default_language TEXT NOT NULL DEFAULT 'bn' CHECK (default_language IN ('bn', 'en')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 29. ADMIN ACTION LOGS (Part 27 — Explicit accountability log of admin ops)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_action_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  admin_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action_type TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_record_id UUID,
  summary TEXT NOT NULL,
  previous_values JSONB,
  new_values JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 30. AUDIT LOGS (Part 11, 12, 26, 28 — System, financial & retention audit log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id UUID REFERENCES public.mess_groups(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_category TEXT NOT NULL CHECK (event_category IN (
    'auth', 'membership', 'meal_status', 'expense', 'utility_override',
    'deposit', 'period_close', 'period_reset', 'wifi_access', 'retention_cleanup', 'security'
  )),
  entity_name TEXT NOT NULL,
  entity_id UUID,
  operation TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_mess_memberships_mess_status ON public.mess_memberships (mess_id, approval_status, membership_status);
CREATE INDEX IF NOT EXISTS idx_mess_memberships_user ON public.mess_memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_meal_records_mess_date ON public.meal_records (mess_id, meal_date);
CREATE INDEX IF NOT EXISTS idx_meal_records_member_date ON public.meal_records (member_id, meal_date);
CREATE INDEX IF NOT EXISTS idx_meal_requests_mess_status ON public.meal_requests (mess_id, decision_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_expenses_mess_date ON public.market_expenses (mess_id, purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_utility_bills_mess_period ON public.utility_bills (mess_id, billing_year, billing_month);
CREATE INDEX IF NOT EXISTS idx_deposits_mess_status_date ON public.deposits (mess_id, confirmation_status, deposit_date DESC);
CREATE INDEX IF NOT EXISTS idx_deposits_member_status ON public.deposits (member_id, confirmation_status);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread ON public.notifications (recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bazar_schedules_mess_date ON public.bazar_schedules (mess_id, shopping_date);
CREATE INDEX IF NOT EXISTS idx_custom_events_mess_date ON public.custom_events (mess_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_mess_created ON public.audit_logs (mess_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- ATTACH UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'mess_groups', 'admin_accounts', 'mess_memberships',
    'accounting_periods', 'meal_records', 'meal_requests', 'market_expenses',
    'utility_bills', 'utility_allocations', 'deposits', 'monthly_settlements',
    'bazar_schedules', 'cooking_schedules', 'custom_events', 'event_members',
    'wifi_networks', 'wifi_access_requests', 'whatsapp_settings',
    'notification_preferences', 'youtube_videos', 'app_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();',
      t, t
    );
  END LOOP;
END;
$$;
