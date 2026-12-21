import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { checkRateLimit } from '@/lib/security/rate-limit';

const ToggleMealSchema = z.object({
  messId: z.string().uuid(),
  memberId: z.string().uuid(),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['lunch', 'dinner']),
  status: z.enum(['ON', 'OFF']),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json(
      { error: 'Forbidden: Only Mess Admin can directly modify official meal records.' },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`meal-toggle:${ctx.userId}`, 90, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ToggleMealSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json({ error: 'Invalid meal update payload' }, { status: 400 });
  }

  const { messId, memberId, mealDate, mealType, status } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from('meal_records').upsert(
    {
      mess_id: messId,
      member_id: memberId,
      meal_date: mealDate,
      meal_type: mealType,
      status,
      meal_count: status === 'ON' ? 1 : 0,
      source: 'admin_manual',
      updated_by: ctx.userId,
    },
    { onConflict: 'mess_id,member_id,meal_date,meal_type' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from('audit_logs').insert({
    mess_id: messId,
    actor_user_id: ctx.userId,
    event_category: 'meal_status',
    entity_name: 'meal_records',
    operation: `ADMIN_SET_MEAL_${status}`,
    details: { memberId, mealDate, mealType, status },
  });

  return NextResponse.json({ ok: true });
}
