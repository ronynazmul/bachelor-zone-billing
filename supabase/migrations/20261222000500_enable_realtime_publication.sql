ALTER PUBLICATION supabase_realtime ADD TABLE
  public.notifications,
  public.meal_records,
  public.meal_requests,
  public.market_expenses,
  public.deposits,
  public.utility_bills;
NOTIFY pgrst, 'reload schema';
