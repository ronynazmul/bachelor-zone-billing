/**
 * Bangladesh Mobile Number & Input Validators (Part 06 & Part 27)
 * Accepts:
 *   +8801XXXXXXXXX (14 chars, valid operator prefix 3-9)
 *   01XXXXXXXXX    (11 chars, valid operator prefix 3-9)
 */

const BD_PHONE_REGEX = /^(?:\+8801[3-9]\d{8}|01[3-9]\d{8})$/;

export function isValidBangladeshPhone(input: string): boolean {
  const cleaned = input.trim().replace(/[\s-]/g, '');
  return BD_PHONE_REGEX.test(cleaned);
}

/**
 * Normalizes any valid Bangladesh phone number to E.164 (+8801XXXXXXXXX)
 * for consistent Supabase Auth & uniqueness checks.
 */
export function normalizeBangladeshPhone(input: string): string {
  const cleaned = input.trim().replace(/[\s-]/g, '');
  if (!BD_PHONE_REGEX.test(cleaned)) {
    throw new Error(
      'Invalid Bangladesh mobile number. Must match +8801XXXXXXXXX or 01XXXXXXXXX.'
    );
  }
  return cleaned.startsWith('+88') ? cleaned : `+88${cleaned}`;
}

/**
 * Validates and extracts a strict 11-character YouTube video ID from common YouTube URLs
 * for safe validated iframe embedding (Part 23).
 */
export function extractValidatedYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let candidate: string | null = null;

    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
        candidate = parsed.pathname.split('/')[2] ?? null;
      }
    }

    if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}
