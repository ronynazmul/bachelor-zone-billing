import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { MarketClient } from '@/features/market/MarketClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';
import { getLiveMessSnapshot } from '@/services/mess-data';
import type { ExpenseCategoryRow } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function MarketPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [snapshot, { data: categories }, { data: expenses }] = await Promise.all([
    getLiveMessSnapshot({ messId }),
    supabase
      .from('expense_categories')
      .select('*')
      .or(`mess_id.is.null,mess_id.eq.${messId}`)
      .order('display_order', { ascending: true }),
    supabase
      .from('market_expenses')
      .select('*, expense_categories(*), expense_attachments(storage_path)')
      .eq('mess_id', messId)
      .order('purchase_date', { ascending: false })
      .limit(100),
  ]);

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <MarketClient
        messId={messId}
        isMessAdmin={ctx.isMessAdmin}
        categories={(categories ?? []) as ExpenseCategoryRow[]}
        currentMealRate={snapshot?.financials.mealRate ?? 0}
        totalConsumedMeals={snapshot?.financials.totalMessConsumedMeals ?? 0}
        expenses={(expenses ?? []).map((e) => ({
          id: e.id,
          itemName: e.item_name,
          categoryId: e.category_id,
          categorySlug: e.expense_categories?.slug ?? 'other_groceries',
          categoryNameEn: e.expense_categories?.name_en ?? 'Groceries',
          categoryNameBn: e.expense_categories?.name_bn ?? 'বাজার',
          isGas: Boolean(e.expense_categories?.is_gas),
          quantity: Number(e.quantity),
          unit: e.unit,
          totalPrice: Number(e.total_price),
          purchaseDate: e.purchase_date,
          description: e.description,
          receiptPaths: (
            (e.expense_attachments as Array<{ storage_path: string }> | null) ?? []
          ).map((a) => a.storage_path),
        }))}
      />
    </AppShell>
  );
}
