import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { isValidBangladeshPhone, normalizeBangladeshPhone } from '@/lib/validators';

const BootstrapSchema = z.object({
  messName: z.string().min(2).max(80),
  messSlug: z
    .string()
    .min(2)
    .max(48)
    .regex(/^[a-z0-9-]+$/i),
  adminLoginCode: z.string().min(3).max(32),
  contactPhone: z.string(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit(`bootstrap:${user.id}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Try again shortly.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = BootstrapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input fields', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!isValidBangladeshPhone(parsed.data.contactPhone)) {
    return NextResponse.json(
      { error: 'Invalid Bangladesh mobile number (+8801XXXXXXXXX or 01XXXXXXXXX).' },
      { status: 400 }
    );
  }

  const normalizedPhone = normalizeBangladeshPhone(parsed.data.contactPhone);

  const { data: messId, error } = await supabase.rpc('bootstrap_primary_admin_mess', {
    p_mess_name: parsed.data.messName.trim(),
    p_mess_slug: parsed.data.messSlug.trim().toLowerCase(),
    p_admin_login_code: parsed.data.adminLoginCode.trim(),
    p_contact_phone: normalizedPhone,
    p_contact_email: parsed.data.contactEmail || user.email || '',
    p_joining_date: parsed.data.joiningDate,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, messId });
}
