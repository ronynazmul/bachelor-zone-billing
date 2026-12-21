/**
 * Strict Domain & Database Types for Bachelor Zone Billing V5.0
 */

export type LanguageCode = 'bn' | 'en';
export type MealStatus = 'ON' | 'OFF';
export type MealType = 'lunch' | 'dinner';
export type AccountStatus = 'pending_approval' | 'approved' | 'rejected' | 'suspended';
export type MembershipRole = 'admin' | 'member';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type MembershipStatus = 'pending' | 'active' | 'inactive' | 'left';
export type MealBillingMethod = 'equal_split' | 'fixed_rate' | 'custom_weighted';
export type RoundingPolicy = 'half_up_2dp' | 'round_nearest_taka' | 'ceil_taka';
export type UtilityCategory = 'electricity' | 'wifi' | 'maid_bua' | 'other_shared';
export type AllocationMethod = 'equal_split' | 'custom';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank_transfer' | 'other';
export type ConfirmationStatus = 'pending' | 'confirmed' | 'rejected';
export type AccountingPeriodStatus = 'open' | 'closed' | 'reopened';
export type EventBillingMethod = 'separate_event_billing' | 'add_to_meal_billing';
export type DayOfWeek =
  | 'saturday'
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday';

export type NotificationType =
  | 'account_approval'
  | 'account_rejection'
  | 'meal_off_request'
  | 'meal_off_approval'
  | 'meal_off_rejection'
  | 'deposit_confirmation'
  | 'deposit_rejection'
  | 'new_market_expense'
  | 'new_shared_bill'
  | 'outstanding_payment_reminder'
  | 'shopping_duty'
  | 'cooking_schedule'
  | 'custom_event'
  | 'event_payment_reminder'
  | 'wifi_approval'
  | 'wifi_rejection'
  | 'new_youtube_video'
  | 'admin_announcement'
  | 'retention_alert';

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: LanguageCode;
  sound_enabled: boolean;
  vibration_enabled: boolean;
  reduced_motion: boolean;
  account_status: AccountStatus;
  fcm_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessGroupRow {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  logo_url: string | null;
  address: string | null;
  currency_code: string;
  primary_admin_id: string | null;
  default_meal_status: MealStatus;
  meal_billing_method: MealBillingMethod;
  fixed_meal_rate: number | null;
  rounding_policy: RoundingPolicy;
  retention_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessMembershipRow {
  id: string;
  mess_id: string;
  user_id: string;
  role: MembershipRole;
  approval_status: ApprovalStatus;
  membership_status: MembershipStatus;
  joining_date: string | null;
  billing_start_date: string | null;
  initial_meal_status: MealStatus;
  default_lunch_status: MealStatus;
  default_dinner_status: MealStatus;
  room_or_seat: string | null;
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  left_date: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Pick<ProfileRow, 'id' | 'full_name' | 'email' | 'phone' | 'avatar_url'>;
}

export interface MealRecordRow {
  id: string;
  mess_id: string;
  period_id: string | null;
  member_id: string;
  meal_date: string;
  meal_type: MealType;
  status: MealStatus;
  meal_count: number;
  source: 'default_sheet' | 'approved_request' | 'admin_manual';
  updated_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MealRequestRow {
  id: string;
  mess_id: string;
  member_id: string;
  meal_date: string;
  meal_type: 'lunch' | 'dinner' | 'both';
  requested_status: MealStatus;
  reason: string | null;
  decision_status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCategoryRow {
  id: string;
  mess_id: string | null;
  slug: string;
  name_en: string;
  name_bn: string;
  is_gas: boolean;
  include_in_meal_pool: boolean;
  display_order: number;
  is_system: boolean;
}

export interface MarketExpenseRow {
  id: string;
  mess_id: string;
  period_id: string | null;
  category_id: string;
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number | null;
  total_price: number;
  purchase_date: string;
  description: string | null;
  shopper_member_id: string | null;
  added_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  expense_categories?: ExpenseCategoryRow;
}

export interface UtilityBillRow {
  id: string;
  mess_id: string;
  period_id: string | null;
  billing_year: number;
  billing_month: number;
  category: UtilityCategory;
  title: string;
  total_amount: number;
  allocation_method: AllocationMethod;
  due_date: string | null;
  notes: string | null;
  added_by: string;
  created_at: string;
  updated_at: string;
}

export interface UtilityAllocationRow {
  id: string;
  mess_id: string;
  utility_bill_id: string;
  member_id: string;
  is_eligible: boolean;
  allocated_amount: number;
  is_custom_override: boolean;
  override_reason: string | null;
  payment_status: 'unpaid' | 'settled_via_deposit' | 'paid_direct' | 'waived';
  paid_at: string | null;
}

export interface DepositRow {
  id: string;
  mess_id: string;
  period_id: string | null;
  member_id: string;
  amount: number;
  deposit_date: string;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  receipt_storage_path: string | null;
  notes: string | null;
  confirmation_status: ConfirmationStatus;
  submitted_by: string;
  confirmed_by: string | null;
  confirmed_at: string | null;
  edit_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomEventRow {
  id: string;
  mess_id: string;
  period_id: string | null;
  title: string;
  description: string | null;
  event_date: string;
  event_time: string | null;
  total_cost: number;
  fixed_contribution: number | null;
  billing_method: EventBillingMethod;
  payment_deadline: string | null;
  image_storage_path: string | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  created_by: string;
  created_at: string;
}

export interface EventMemberRow {
  id: string;
  mess_id: string;
  event_id: string;
  member_id: string;
  is_eligible: boolean;
  required_contribution: number;
  payment_status: 'unpaid' | 'paid' | 'included_in_meal_pool' | 'waived';
}

export interface BazarScheduleRow {
  id: string;
  mess_id: string;
  assigned_member_id: string;
  shopping_date: string;
  responsibility_title: string;
  description: string | null;
  completion_status: 'upcoming' | 'in_progress' | 'completed' | 'missed' | 'reassigned';
  created_at: string;
}

export interface CookingScheduleRow {
  id: string;
  mess_id: string;
  schedule_type: 'weekly_recurring' | 'date_override';
  day_of_week: DayOfWeek | null;
  override_date: string | null;
  lunch_menu_en: string;
  lunch_menu_bn: string;
  dinner_menu_en: string;
  dinner_menu_bn: string;
  notes: string | null;
}

export interface WifiDirectoryItem {
  id: string;
  network_name: string;
  location: string | null;
  description: string | null;
  is_active: boolean;
  access_status: 'not_requested' | 'pending' | 'approved' | 'rejected' | 'revoked';
  wifi_password: string | null;
}

export interface NotificationRow {
  id: string;
  mess_id: string | null;
  recipient_id: string;
  notification_type: NotificationType;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  deep_link: string;
  is_read: boolean;
  created_at: string;
}

export interface YouTubeVideoRow {
  id: string;
  mess_id: string | null;
  category_id: string;
  title_en: string;
  title_bn: string;
  description_en: string | null;
  description_bn: string | null;
  youtube_url: string;
  youtube_video_id: string;
  thumbnail_url: string;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  published_at: string;
}
