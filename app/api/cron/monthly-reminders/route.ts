import { NextResponse } from 'next/server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

/**
 * Scheduled 1st-of-Month Unpaid Bill Reminder Job (Part 22)
 * Triggered by Vercel Cron (`0 3 1 * *` -> 09:00 AM Bangladesh Time on Day 1 of every month).
 * Reminds ONLY members with an outstanding unpaid balance (never spams already settled/paid members).
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized cron request' }, { status: 401 });
  }

  const supabase = createSupabaseServiceRoleClient();

  const { data: unpaidSettlements, error } = await supabase
    .from('monthly_settlements')
    .select('id, mess_id, member_id, net_balance, total_payable, total_deposited')
    .lt('net_balance', 0);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const notifications = (unpaidSettlements ?? []).map((row) => {
    const due = Math.abs(Number(row.net_balance)).toFixed(2);
    return {
      mess_id: row.mess_id,
      recipient_id: row.member_id,
      notification_type: 'outstanding_payment_reminder' as const,
      title_en: 'Monthly Unpaid Bill Reminder',
      title_bn: 'মাসিক বকেয়া বিল পরিশোধের রিমাইন্ডার',
      body_en: `You have an outstanding mess balance of ৳${due}. Please submit your payment deposit.`,
      body_bn: `আপনার বকেয়া মেস বিল ৳${due}। অনুগ্রহ করে দ্রুত জমা প্রদান করে কনফার্ম করুন।`,
      deep_link: '/billing',
    };
  });

  if (notifications.length > 0) {
    await supabase.from('notifications').insert(notifications);
  }

  return NextResponse.json({
    ok: true,
    remindedMembers: notifications.length,
  });
}
