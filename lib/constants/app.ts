export const APP_CONFIG = {
  name: 'Bachelor Zone Billing',
  taglineEn: 'Smart Mess Management & Billing System',
  taglineBn: 'স্মার্ট মেস ব্যবস্থাপনা ও বিলিং সিস্টেম',
  version: '5.0.0',
  currencyCode: 'BDT',
  currencySymbol: '৳',
  defaultLocale: 'bn' as 'bn' | 'en',
  retentionDays: 365,
  defaultCalendarYear: 2027,
  copyright: '© 2026–2027 Bachelor Zone Billing Development Team. All rights reserved.',
} as const;

/**
 * PART 24 — PERMANENT SOURCE-CONTROLLED DEVELOPER CONSTANTS
 * Immutable application constants. No database table, admin UI, or API route may modify these records.
 */
export interface DeveloperConstantProfile {
  readonly id: 'dev-02' | 'dev-01';
  readonly devNumber: '02' | '01';
  readonly isLeader: boolean;
  readonly order: 1 | 2;
  readonly name: string;
  readonly roleEn: string;
  readonly roleBn: string;
  readonly university: string;
  readonly universityBn: string;
  readonly department: string;
  readonly departmentBn: string;
  readonly email: string;
  readonly photoPath: string;
  readonly bioEn: string;
  readonly bioBn: string;
}

export const DEVELOPER_TEAM: readonly DeveloperConstantProfile[] = Object.freeze([
  Object.freeze({
    id: 'dev-02',
    devNumber: '02',
    isLeader: true,
    order: 1,
    name: 'Md Nazmul Islam',
    roleEn: 'Team Leader, Lead System Architect & Full-Stack Security Engineer',
    roleBn: 'টিম লিডার, লিড সিস্টেম আর্কিটেক্ট ও ফুল-স্ট্যাক সিকিউরিটি ইঞ্জিনিয়ার',
    university: 'Daffodil International University',
    universityBn: 'ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি',
    department: 'Computer Science and Engineering',
    departmentBn: 'কম্পিউটার সায়েন্স অ্যান্ড ইঞ্জিনিয়ারিং (CSE)',
    email: 'md.nazmul.islam4748@gmail.com',
    photoPath: '/developers/developer-02-nazmul.jpg',
    bioEn:
      'Team Leader and Lead Architect of Bachelor Zone Billing, leading system architecture, real-time Supabase synchronization, Android mobile engineering, and precision mess accounting.',
    bioBn:
      'Bachelor Zone Billing-এর টিম লিডার ও লিড আর্কিটেক্ট — সিস্টেম আর্কিটেকচার, রিয়েল-টাইম সুপাবেস সিঙ্ক্রোনাইজেশন, অ্যান্ড্রয়েড অ্যাপ্লিকেশন ও নির্ভুল মেস হিসাবরক্ষণ নেতৃত্বে নিবেদিত।',
  }),
  Object.freeze({
    id: 'dev-01',
    devNumber: '01',
    isLeader: false,
    order: 2,
    name: 'Md Rafiul Iadayen',
    roleEn: 'Co-Developer & Full-Stack Software Engineer',
    roleBn: 'কো-ডেভেলপার ও ফুল-স্ট্যাক সফটওয়্যার ইঞ্জিনিয়ার',
    university: 'Daffodil International University',
    universityBn: 'ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি',
    department: 'Computer Science and Engineering',
    departmentBn: 'কম্পিউটার সায়েন্স অ্যান্ড ইঞ্জিনিয়ারিং (CSE)',
    email: 'rafiulshawon310@gmail.com',
    photoPath: '/developers/developer-01-rafiul.jpg',
    bioEn:
      'Co-creator of Bachelor Zone Billing, engineered for transparent, automated, and secure financial management in student and bachelor shared residences across Bangladesh.',
    bioBn:
      'বাংলাদেশের শিক্ষার্থী ও ব্যাচেলর মেসের স্বচ্ছ, স্বয়ংক্রিয় ও নিরাপদ আর্থিক ব্যবস্থাপনার লক্ষ্যে নির্মিত Bachelor Zone Billing-এর সহ-নির্মাতা।',
  }),
]);
