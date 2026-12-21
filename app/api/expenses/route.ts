import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

const CreateExpenseSchema = z.object({
  messId: z.string().uuid(),
  categoryId: z.string().uuid(),
  itemName: z.string().min(1).max(120),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(24),
  totalPrice: z.number().nonnegative(),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().max(400).optional(),
  receiptStoragePath: z.string().max(300).optional(),
  receiptFileName: z.string().max(140).optional(),
  receiptMimeType: z.string().max(80).optional(),
  receiptSizeBytes: z.number().int().positive().max(10_485_760).optional(),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json({ error: 'Forbidden: Mess Admin required.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = CreateExpenseSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json({ error: 'Invalid expense payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const unitPrice = Number((parsed.data.totalPrice / parsed.data.quantity).toFixed(2));

  const { data: expenseRow, error } = await supabase
    .from('market_expenses')
    .insert({
      mess_id: parsed.data.messId,
      category_id: parsed.data.categoryId,
      item_name: parsed.data.itemName.trim(),
      quantity: parsed.data.quantity,
      unit: parsed.data.unit.trim(),
      unit_price: unitPrice,
      total_price: parsed.data.totalPrice,
      purchase_date: parsed.data.purchaseDate,
      description: parsed.data.description ?? null,
      added_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select('id')
    .single();

  if (error || !expenseRow) {
    return NextResponse.json({ error: error?.message ?? 'Failed to add expense' }, { status: 400 });
  }

  if (
    parsed.data.receiptStoragePath &&
    parsed.data.receiptFileName &&
    parsed.data.receiptMimeType &&
    parsed.data.receiptSizeBytes
  ) {
    await supabase.from('expense_attachments').insert({
      mess_id: parsed.data.messId,
      expense_id: expenseRow.id,
      storage_bucket: 'mess-receipts',
      storage_path: parsed.data.receiptStoragePath,
      file_name: parsed.data.receiptFileName,
      mime_type: parsed.data.receiptMimeType,
      file_size_bytes: parsed.data.receiptSizeBytes,
      uploaded_by: ctx.userId,
    });
  }

  // Notify all active mess members about new market expense (Part 22)
  const { data: members } = await supabase
    .from('mess_memberships')
    .select('user_id')
    .eq('mess_id', parsed.data.messId)
    .eq('approval_status', 'approved')
    .eq('membership_status', 'active');

  const notifRows = (members ?? []).map((m) => ({
    mess_id: parsed.data.messId,
    recipient_id: m.user_id,
    notification_type: 'new_market_expense' as const,
    title_en: 'New Market Expense Recorded',
    title_bn: 'নতুন বাজার খরচ যুক্ত হয়েছে',
    body_en: `${parsed.data.itemName} (${parsed.data.quantity} ${parsed.data.unit}) — ৳${parsed.data.totalPrice} on ${parsed.data.purchaseDate}.`,
    body_bn: `${parsed.data.purchaseDate} তারিখে ${parsed.data.itemName} (${parsed.data.quantity} ${parsed.data.unit}) বাবদ ৳${parsed.data.totalPrice} যুক্ত হয়েছে।`,
    deep_link: '/market',
  }));

  if (notifRows.length > 0) {
    await supabase.from('notifications').insert(notifRows);
  }

  await supabase.from('admin_action_logs').insert({
    mess_id: parsed.data.messId,
    admin_user_id: ctx.userId,
    action_type: 'ADD_MARKET_EXPENSE',
    target_table: 'market_expenses',
    target_record_id: expenseRow.id,
    summary: `Added expense ${parsed.data.itemName} (৳${parsed.data.totalPrice})`,
  });

  return NextResponse.json({ ok: true, id: expenseRow.id });
}
