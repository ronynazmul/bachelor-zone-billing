import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Decimal from 'decimal.js';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

/**
 * Formats Bangladeshi Taka (BDT / ৳) with consistent 2-decimal precision
 * in either Bengali ('bn') or English ('en').
 */
export function formatBDT(
  amount: number | string | Decimal,
  locale: 'bn' | 'en' = 'en',
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number; showSign?: boolean }
): string {
  const dec = new Decimal(amount || 0);
  const isNegative = dec.isNegative();
  const absVal = dec.abs();

  const minFrac = options?.minimumFractionDigits ?? (absVal.mod(1).isZero() ? 0 : 2);
  const maxFrac = options?.maximumFractionDigits ?? 2;

  const formattedNumber = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(absVal.toNumber());

  const localizedDigits = locale === 'bn' ? toBengaliDigits(formattedNumber) : formattedNumber;
  const sign = isNegative ? '-' : options?.showSign && dec.greaterThan(0) ? '+' : '';

  return `${sign}৳${localizedDigits}`;
}
