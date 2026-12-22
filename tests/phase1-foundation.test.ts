import { describe, expect, it } from 'vitest';
import { APP_CONFIG, DEVELOPER_TEAM } from '@/lib/constants/app';
import {
  extractValidatedYouTubeId,
  isValidBangladeshPhone,
  normalizeBangladeshPhone,
} from '@/lib/validators';
import { formatBDT, toBengaliDigits } from '@/lib/utils';

describe('Phase 1 — Foundation, Branding Constants & Validators', () => {
  it('enforces immutable permanent developer team constants (Part 24)', () => {
    expect(DEVELOPER_TEAM).toHaveLength(2);
    expect(DEVELOPER_TEAM[0].name).toBe('Md Nazmul Islam');
    expect(DEVELOPER_TEAM[0].devNumber).toBe('02');
    expect(DEVELOPER_TEAM[0].isLeader).toBe(true);
    expect(DEVELOPER_TEAM[0].email).toBe('md.nazmul.islam4748@gmail.com');
    expect(DEVELOPER_TEAM[0].university).toBe('Daffodil International University');
    expect(DEVELOPER_TEAM[1].name).toBe('Md Rafiul Iadayen');
    expect(DEVELOPER_TEAM[1].devNumber).toBe('01');
    expect(DEVELOPER_TEAM[1].email).toBe('rafiulshawon310@gmail.com');
    expect(Object.isFrozen(DEVELOPER_TEAM)).toBe(true);
    expect(Object.isFrozen(DEVELOPER_TEAM[0])).toBe(true);
  });

  it('validates and normalizes Bangladesh mobile numbers (+8801XXXXXXXXX & 01XXXXXXXXX)', () => {
    expect(isValidBangladeshPhone('01712345678')).toBe(true);
    expect(isValidBangladeshPhone('+8801812345678')).toBe(true);
    expect(isValidBangladeshPhone('01112345678')).toBe(false); // 011 invalid operator
    expect(isValidBangladeshPhone('0171234567')).toBe(false); // too short
    expect(normalizeBangladeshPhone('01712345678')).toBe('+8801712345678');
    expect(normalizeBangladeshPhone('+8801912345678')).toBe('+8801912345678');
  });

  it('formats Bangladeshi Taka (BDT / ৳) accurately in English and Bengali', () => {
    expect(APP_CONFIG.currencySymbol).toBe('৳');
    expect(formatBDT(3200, 'en')).toBe('৳3,200');
    expect(formatBDT(3200, 'bn')).toBe('৳৩,২০০');
    expect(formatBDT(-300, 'bn')).toBe('-৳৩০০');
    expect(formatBDT(500, 'en', { showSign: true })).toBe('+৳500');
    expect(toBengaliDigits(20)).toBe('২০');
  });

  it('extracts and validates YouTube video IDs safely', () => {
    expect(extractValidatedYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ'
    );
    expect(extractValidatedYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractValidatedYouTubeId('https://evil.example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});
