-- ============================================================================
-- BACHELOR ZONE BILLING V5.0 — SYSTEM SEED DATA (Part 10 & Part 23)
-- Idempotent seed for standard Market Expense Categories (including Gas) and
-- Watch & Learn YouTube Tutorial Categories.
-- ============================================================================

INSERT INTO public.expense_categories (mess_id, slug, name_en, name_bn, is_gas, include_in_meal_pool, display_order, is_system)
VALUES
  (NULL, 'chicken',         'Chicken',         'মুরগি (Chicken)',      FALSE, TRUE, 10, TRUE),
  (NULL, 'fish',            'Fish',            'মাছ (Fish)',           FALSE, TRUE, 20, TRUE),
  (NULL, 'rice',            'Rice',            'চাল (Rice)',           FALSE, TRUE, 30, TRUE),
  (NULL, 'vegetables',      'Vegetables',      'শাকসবজি (Vegetables)', FALSE, TRUE, 40, TRUE),
  (NULL, 'oil',             'Oil',             'তেল (Oil)',            FALSE, TRUE, 50, TRUE),
  (NULL, 'spices',          'Spices',          'মসলা (Spices)',        FALSE, TRUE, 60, TRUE),
  (NULL, 'eggs',            'Eggs',            'ডিম (Eggs)',           FALSE, TRUE, 70, TRUE),
  (NULL, 'gas',             'Gas',             'গ্যাস (Gas)',          TRUE,  TRUE, 80, TRUE),
  (NULL, 'other_groceries', 'Other Groceries', 'অন্যান্য বাজার',       FALSE, TRUE, 90, TRUE)
ON CONFLICT (mess_id, slug) DO NOTHING;

INSERT INTO public.youtube_categories (slug, name_en, name_bn, display_order, is_active)
VALUES
  ('how-to-use',         'How to Use the App',     'অ্যাপ ব্যবহারের নিয়ম',    10, TRUE),
  ('registration-login', 'Registration and Login', 'রেজিস্ট্রেশন ও লগইন',     20, TRUE),
  ('meal-management',    'Meal Management',        'মিল ব্যবস্থাপনা',         30, TRUE),
  ('meal-on-off',        'Meal ON/OFF',            'মিল ON/OFF নিয়ম',        40, TRUE),
  ('payment-deposit',    'Payment and Deposit',    'জমা ও পেমেন্ট',           50, TRUE),
  ('monthly-billing',    'Monthly Billing',        'মাসিক বিল হিসাব',         60, TRUE),
  ('market-expenses',    'Market Expenses',        'বাজার ও খরচ হিসাব',       70, TRUE),
  ('custom-events',      'Custom Events',          'ইভেন্ট ও পিকনিক',         80, TRUE),
  ('wifi-access',        'Wi-Fi Access',           'ওয়াই-ফাই অ্যাক্সেস',      90, TRUE),
  ('other-tutorials',    'Other Tutorials',        'অন্যান্য টিউটোরিয়াল',    100, TRUE)
ON CONFLICT (slug) DO NOTHING;
