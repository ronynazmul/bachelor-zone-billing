import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { checkRateLimit } from '@/lib/security/rate-limit';

const CreateMealRequestSchema = z.object({
  messId: z.string().uuid(),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(['lunch', 'dinner', 'both']),
  requestedStatus: z.enum(['OFF', 'ON']).default('OFF'),
  reason: z.string().max(240).optional(),
});

const DecideMealRequestSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isApprovedMember || !ctx.membership) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const rl = checkRateLimit(`meal-req:${ctx.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateMealRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('meal_requests').insert({
    mess_id: parsed.data.messId,
    member_id: ctx.userId,
    meal_date: parsed.data.mealDate,
    meal_type: parsed.data.mealType,
    requested_status: parsed.data.requestedStatus,
    reason: parsed.data.reason ?? null,
    decision_status: 'pending',
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Notify Mess Primary Admin
  const adminId = ctx.membership.mess_groups?.primary_admin_id;
  if (adminId && adminId !== ctx.userId) {
    const memberName = ctx.profile?.full_name ?? 'A member';
    await supabase.from('notifications').insert({
      mess_id: parsed.data.messId,
      recipient_id: adminId,
      notification_type: 'meal_off_request',
      title_en: `Meal ${parsed.data.requestedStatus} Request`,
      title_bn: `নতুন Meal ${parsed.data.requestedStatus} রিকোয়েস্ট`,
      body_en: `${memberName} requested Meal ${parsed.data.requestedStatus} for ${parsed.data.mealDate} (${parsed.data.mealType}).`,
      body_bn: `${memberName} ${parsed.data.mealDate} তারিখের (${parsed.data.mealType}) জন্য Meal ${parsed.data.requestedStatus} রিকোয়েস্ট পাঠিয়েছেন।`,
      deep_link: '/admin',
    });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = DecideMealRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid decision payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: reqRow, error: fetchErr } = await supabase
    .from('meal_requests')
    .select('*')
    .eq('id', parsed.data.requestId)
    .eq('mess_id', ctx.membership.mess_id)
    .single();

  if (fetchErr || !reqRow) {
    return NextResponse.json({ error: 'Meal request not found' }, { status: 404 });
  }

  const { error: updateErr } = await supabase
    .from('meal_requests')
    .update({
      decision_status: parsed.data.decision,
      reviewed_by: ctx.userId,
      reviewed_at: new Date().toISOString(),
      review_note: parsed.data.reviewNote ?? null,
    })
    .eq('id', reqRow.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  if (parsed.data.decision === 'approved') {
    const types: Array<'lunch' | 'dinner'> =
      reqRow.meal_type === 'both' ? ['lunch', 'dinner'] : [reqRow.meal_type];

    const upserts = types.map((mt) => ({
      mess_id: reqRow.mess_id,
      member_id: reqRow.member_id,
      meal_date: reqRow.meal_date,
      meal_type: mt,
      status: reqRow.requested_status,
      meal_count: reqRow.requested_status === 'ON' ? 1 : 0,
      source: 'approved_request' as const,
      updated_by: ctx.userId,
    }));

    await supabase
      .from('meal_records')
      .upsert(upserts, { onConflict: 'mess_id,member_id,meal_date,meal_type' });
  }

  await supabase.from('notifications').insert({
    mess_id: reqRow.mess_id,
    recipient_id: reqRow.member_id,
    notification_type:
      parsed.data.decision === 'approved' ? 'meal_off_approval' : 'meal_off_rejection',
    title_en:
      parsed.data.decision === 'approved'
        ? `Meal ${reqRow.requested_status} Approved`
        : `Meal ${reqRow.requested_status} Request Rejected`,
    title_bn:
      parsed.data.decision === 'approved'
        ? `Meal ${reqRow.requested_status} রিকোয়েস্ট অনুমোদিত`
        : `Meal ${reqRow.requested_status} রিকোয়েস্ট বাতিল`,
    body_en: `Your request for ${reqRow.meal_date} (${reqRow.meal_type}) was ${parsed.data.decision}.`,
    body_bn: `আপনার ${reqRow.meal_date} তারিখের (${reqRow.meal_type}) Meal ${reqRow.requested_status} রিকোয়েস্ট ${
      parsed.data.decision === 'approved' ? 'অনুমোদিত হয়েছে' : 'বাতিল হয়েছে'
    }।`,
    deep_link: '/meals',
  });

  await supabase.from('audit_logs').insert({
    mess_id: reqRow.mess_id,
    actor_user_id: ctx.userId,
    event_category: 'meal_status',
    entity_name: 'meal_requests',
    entity_id: reqRow.id,
    operation: `MEAL_REQUEST_${parsed.data.decision.toUpperCase()}`,
    details: {
      memberId: reqRow.member_id,
      mealDate: reqRow.meal_date,
      mealType: reqRow.meal_type,
      requestedStatus: reqRow.requested_status,
    },
  });

  return NextResponse.json({ ok: true });
}
