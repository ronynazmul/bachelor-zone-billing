import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

const ReviewDepositSchema = z.object({
  depositId: z.string().uuid(),
  action: z.enum(['confirmed', 'rejected']),
  newAmount: z.number().positive().optional(),
  reason: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ReviewDepositSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid deposit review payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('admin_review_deposit', {
    p_deposit_id: parsed.data.depositId,
    p_action: parsed.data.action,
    p_new_amount: parsed.data.newAmount ?? null,
    p_reason: parsed.data.reason ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
