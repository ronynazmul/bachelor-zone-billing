'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Flame, PlusCircle, Receipt, ShoppingBag } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { formatBDT } from '@/lib/utils';
import type { ExpenseCategoryRow } from '@/types/database';

export interface MarketExpenseViewItem {
  id: string;
  itemName: string;
  categoryId: string;
  categorySlug: string;
  categoryNameEn: string;
  categoryNameBn: string;
  isGas: boolean;
  quantity: number;
  unit: string;
  totalPrice: number;
  purchaseDate: string;
  description: string | null;
  receiptPaths: string[];
}

export interface MarketClientProps {
  messId: string;
  isMessAdmin: boolean;
  categories: ExpenseCategoryRow[];
  expenses: MarketExpenseViewItem[];
  currentMealRate: number;
  totalConsumedMeals: number;
}

export function MarketClient({
  messId,
  isMessAdmin,
  categories,
  expenses,
  currentMealRate,
  totalConsumedMeals,
}: MarketClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('kg');
  const [totalPrice, setTotalPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [signedReceiptUrl, setSignedReceiptUrl] = useState<string | null>(null);

  const totals = useMemo(() => {
    let marketOnly = 0;
    let gasOnly = 0;
    const byCategory: Record<string, { nameEn: string; nameBn: string; total: number }> = {};

    for (const exp of expenses) {
      if (exp.isGas) gasOnly += exp.totalPrice;
      else marketOnly += exp.totalPrice;

      if (!byCategory[exp.categorySlug]) {
        byCategory[exp.categorySlug] = {
          nameEn: exp.categoryNameEn,
          nameBn: exp.categoryNameBn,
          total: 0,
        };
      }
      byCategory[exp.categorySlug].total += exp.totalPrice;
    }

    return {
      marketOnly,
      gasOnly,
      mealPoolTotal: marketOnly + gasOnly,
      byCategory: Object.entries(byCategory).sort((a, b) => b[1].total - a[1].total),
    };
  }, [expenses]);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setBusy(true);
    setErr(null);

    try {
      let receiptStoragePath: string | undefined;
      let receiptFileName: string | undefined;
      let receiptMimeType: string | undefined;
      let receiptSizeBytes: number | undefined;

      if (receiptFile) {
        if (receiptFile.size > 10 * 1024 * 1024) {
          throw new Error('Receipt file must be 10 MB or smaller.');
        }
        const supabase = createSupabaseBrowserClient();
        const safeName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${messId}/${Date.now()}_${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from('mess-receipts')
          .upload(path, receiptFile, { upsert: false });
        if (uploadErr) throw uploadErr;

        receiptStoragePath = path;
        receiptFileName = safeName;
        receiptMimeType = receiptFile.type || 'image/jpeg';
        receiptSizeBytes = receiptFile.size;
      }

      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messId,
          categoryId,
          itemName,
          quantity: Number(quantity),
          unit,
          totalPrice: Number(totalPrice),
          purchaseDate,
          description,
          receiptStoragePath,
          receiptFileName,
          receiptMimeType,
          receiptSizeBytes,
        }),
      });

      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Failed to add expense');

      triggerSound('approved');
      setItemName('');
      setTotalPrice('');
      setDescription('');
      setReceiptFile(null);
      router.refresh();
    } catch (error) {
      triggerSound('error');
      setErr(error instanceof Error ? error.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleViewPrivateReceipt(storagePath: string) {
    triggerSound('click');
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.storage
      .from('mess-receipts')
      .createSignedUrl(storagePath, 120);
    if (data?.signedUrl) {
      setSignedReceiptUrl(data.signedUrl);
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Header Cards (Market + Gas = Total Meal Pool -> Meal Rate) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'বাজার খরচ (গ্যাস ব্যতীত)' : 'Market Groceries (Excl. Gas)'}
          </p>
          <p className="text-2xl font-extrabold text-sky-300 mt-2">
            {formatBDT(totals.marketOnly, lang)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            {lang === 'bn' ? 'গ্যাস খরচ (মিল পুলে যুক্ত)' : 'Gas Expenses (Included in Meal Pool)'}
          </p>
          <p className="text-2xl font-extrabold text-orange-300 mt-2">
            {formatBDT(totals.gasOnly, lang)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'মোট মিল খরচ (Market + Gas)' : 'Total Meal Expenses (Market + Gas)'}
          </p>
          <p className="text-2xl font-extrabold text-amber-300 mt-2">
            {formatBDT(totals.mealPoolTotal, lang)}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-emerald-500/30">
          <p className="text-xs text-slate-400">
            {lang === 'bn'
              ? `ইকুয়াল-স্প্লিট মিল রেট (${totalConsumedMeals} মিল)`
              : `Equal-Split Meal Rate (${totalConsumedMeals} meals)`}
          </p>
          <p className="text-2xl font-extrabold text-emerald-400 mt-2">
            {formatBDT(currentMealRate, lang)}
          </p>
        </div>
      </div>

      {/* Admin Add Market Expense Form with Receipt Photo Upload */}
      {isMessAdmin && (
        <form onSubmit={handleAddExpense} className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-sky-400" />
            <span>
              {lang === 'bn'
                ? 'নতুন বাজার বা গ্যাস খরচ যুক্ত করুন (রশিদ ছবি সহ)'
                : 'Record Market or Gas Purchase (with Private Receipt Photo)'}
            </span>
          </h2>

          {err && (
            <p className="text-xs p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200">
              {err}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {lang === 'bn' ? cat.name_bn : cat.name_en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'পণ্যের নাম' : 'Item Name'}
              </label>
              <input
                type="text"
                required
                placeholder={lang === 'bn' ? 'যেমন: ব্রয়লার মুরগি' : 'e.g., Broiler Chicken'}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'ক্রয়ের তারিখ' : 'Purchase Date'}
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'একক (Unit)' : 'Unit'}
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="kg">kg</option>
                <option value="litre">litre</option>
                <option value="pcs">pcs / হালি</option>
                <option value="cylinder">cylinder (সিলিন্ডার)</option>
                <option value="packet">packet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'মোট মূল্য (৳)' : 'Total Price (BDT ৳)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="1250"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {lang === 'bn' ? 'রশিদের ছবি (ঐচ্ছিক)' : 'Receipt Photo (Private Storage)'}
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-sky-300 cursor-pointer">
                <Camera className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {receiptFile ? receiptFile.name : lang === 'bn' ? 'ছবি নির্বাচন' : 'Attach Image'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder={lang === 'bn' ? 'বিবরণ (ঐচ্ছিক)' : 'Description / Market Note (Optional)'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
            >
              {busy
                ? '...'
                : lang === 'bn'
                  ? 'খরচ সংরক্ষণ করুন'
                  : 'Save Market Expense'}
            </button>
          </div>
        </form>
      )}

      {/* Category Breakdown Strip */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4">
          {lang === 'bn' ? 'ক্যাটাগরি অনুযায়ী মোট খরচ' : 'Category Expense Totals'}
        </h2>
        {totals.byCategory.length === 0 ? (
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'এই মাসে এখনও কোনো বাজার খরচ এন্ট্রি হয়নি।' : 'No market expenses recorded this month yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {totals.byCategory.map(([slug, info]) => (
              <div
                key={slug}
                className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800"
              >
                <p className="text-xs text-slate-400">
                  {lang === 'bn' ? info.nameBn : info.nameEn}
                </p>
                <p className="text-base font-extrabold text-white mt-1">
                  {formatBDT(info.total, lang)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Signed Receipt Modal Preview */}
      {signedReceiptUrl && (
        <div className="glass-card rounded-3xl p-5 border border-sky-400/40">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-sky-300">
              {lang === 'bn' ? 'প্রাইভেট স্টোরেজ রশিদ প্রিভিউ' : 'Verified Private Receipt Preview'}
            </span>
            <button
              type="button"
              onClick={() => setSignedReceiptUrl(null)}
              className="text-xs text-rose-300 hover:underline"
            >
              Close
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={signedReceiptUrl}
            alt="Expense Receipt"
            className="max-h-96 rounded-2xl border border-slate-800 mx-auto"
          />
        </div>
      )}

      {/* Full Expense Ledger */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-white mb-4 flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-sky-400" />
          <span>{lang === 'bn' ? 'সম্পূর্ণ বাজার ও খরচ ইতিহাস' : 'Complete Market & Gas Expense History'}</span>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Item</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">Qty</th>
                <th className="py-2.5 pr-4">Amount</th>
                <th className="py-2.5">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {expenses.map((exp) => (
                <tr key={exp.id} className="text-slate-200">
                  <td className="py-3 pr-4 whitespace-nowrap">{exp.purchaseDate}</td>
                  <td className="py-3 pr-4 font-semibold">
                    {exp.itemName}
                    {exp.description && (
                      <span className="block text-[11px] font-normal text-slate-400">
                        {exp.description}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        exp.isGas
                          ? 'bg-orange-500/20 text-orange-300'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {lang === 'bn' ? exp.categoryNameBn : exp.categoryNameEn}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    {exp.quantity} {exp.unit}
                  </td>
                  <td className="py-3 pr-4 font-bold text-emerald-300">
                    {formatBDT(exp.totalPrice, lang)}
                  </td>
                  <td className="py-3">
                    {exp.receiptPaths.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => handleViewPrivateReceipt(exp.receiptPaths[0])}
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline font-semibold"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        View
                      </button>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
