import { NextResponse } from 'next/server';
import { z } from 'zod';
import { calculateUtilityAllocations } from '@/lib/finance/engine';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

// Part 12: Gas is strictly rejected from shared utility bills so it is never double-charged!
const CreateUtilityBillSchema = z.object({
  messId: z.string().uuid(),
  billingYear: z.number().int().min(2025).max(2100),
  billingMonth: z.number().int().min(1).max(12),
  category: z.enum(['electricity', 'wifi', 'maid_bua', 'other_shared']),
  title: z.string().min(2).max(120),
  totalAmount: z.number().nonnegative(),
  allocationMethod: z.enum(['equal_split', 'custom']).default('equal_split'),
  eligibleMemberIds: z.array(z.string().uuid()).min(1),
  customAllocations: z.record(z.string(), z.number().nonnegative()).optional(),
  overrideReason: z.string().max(240).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateUtilityBillSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json(
      { error: 'Invalid shared utility bill payload (Gas must be added under Market Expenses).' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: billRow, error: billErr } = await supabase
    .from('utility_bills')
    .insert({
      mess_id: parsed.data.messId,
      billing_year: parsed.data.billingYear,
      billing_month: parsed.data.billingMonth,
      category: parsed.data.category,
      title: parsed.data.title.trim(),
      total_amount: parsed.data.totalAmount,
      allocation_method: parsed.data.allocationMethod,
      due_date: parsed.data.dueDate ?? null,
      added_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select('id')
    .single();

  if (billErr || !billRow) {
    return NextResponse.json({ error: billErr?.message ?? 'Failed to create bill' }, { status: 400 });
  }

  const allocations = calculateUtilityAllocations({
    id: billRow.id,
    category: parsed.data.category,
    title: parsed.data.title,
    totalAmount: parsed.data.totalAmount,
    allocationMethod: parsed.data.allocationMethod,
    eligibleMemberIds: parsed.data.eligibleMemberIds,
    customAllocations: parsed.data.customAllocations,
  });

  const allocRows = parsed.data.eligibleMemberIds.map((memberId) => ({
    mess_id: parsed.data.messId,
    utility_bill_id: billRow.id,
    member_id: memberId,
    is_eligible: true,
    allocated_amount: allocations[memberId] ?? 0,
    is_custom_override: parsed.data.allocationMethod === 'custom',
    override_reason:
      parsed.data.allocationMethod === 'custom' ? (parsed.data.overrideReason ?? 'Admin custom allocation') : null,
  }));

  await supabase.from('utility_allocations').insert(allocRows);

  if (parsed.data.allocationMethod === 'custom') {
    await supabase.from('audit_logs').insert({
      mess_id: parsed.data.messId,
      actor_user_id: ctx.userId,
      event_category: 'utility_override',
      entity_name: 'utility_bills',
      entity_id: billRow.id,
      operation: 'CUSTOM_UTILITY_ALLOCATION',
      details: {
        title: parsed.data.title,
        totalAmount: parsed.data.totalAmount,
        allocations,
        reason: parsed.data.overrideReason,
      },
    });
  }

  // Notify eligible members
  const notifRows = parsed.data.eligibleMemberIds.map((memberId) => ({
    mess_id: parsed.data.messId,
    recipient_id: memberId,
    notification_type: 'new_shared_bill' as const,
    title_en: `New Shared Utility Bill: ${parsed.data.title}`,
    title_bn: `নতুন শেয়ার্ড বিল: ${parsed.data.title}`,
    body_en: `Your allocated share is ৳${allocations[memberId] ?? 0} (Total: ৳${parsed.data.totalAmount}).`,
    body_bn: `আপনার অংশ: ৳${allocations[memberId] ?? 0} (মোট বিল: ৳${parsed.data.totalAmount})।`,
    deep_link: '/billing',
  }));
  await supabase.from('notifications').insert(notifRows);

  return NextResponse.json({ ok: true, id: billRow.id });
}
