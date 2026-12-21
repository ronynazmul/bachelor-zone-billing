import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { checkRateLimit } from '@/lib/security/rate-limit';

const MembershipDecisionSchema = z.object({
  membershipId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  billingStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  initialMealStatus: z.enum(['ON', 'OFF']).default('ON'),
  roomOrSeat: z.string().max(40).optional(),
  rejectionReason: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin) {
    return NextResponse.json({ error: 'Forbidden: Mess Administrator required.' }, { status: 403 });
  }

  const rl = checkRateLimit(`admin-member:${ctx.userId}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = MembershipDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const joiningDate = parsed.data.joiningDate ?? today;
  const billingStartDate = parsed.data.billingStartDate ?? joiningDate;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('admin_decide_membership', {
    p_membership_id: parsed.data.membershipId,
    p_decision: parsed.data.decision,
    p_joining_date: joiningDate,
    p_billing_start_date: billingStartDate,
    p_initial_meal_status: parsed.data.initialMealStatus,
    p_room_or_seat: parsed.data.roomOrSeat ?? null,
    p_rejection_reason: parsed.data.rejectionReason ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
