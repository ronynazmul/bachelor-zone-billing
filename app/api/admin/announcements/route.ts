import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

const AnnouncementSchema = z.object({
  messId: z.string().uuid(),
  titleEn: z.string().min(2).max(140),
  titleBn: z.string().min(2).max(140),
  bodyEn: z.string().min(2).max(1000),
  bodyBn: z.string().min(2).max(1000),
});

export async function POST(request: Request) {
  const ctx = await getServerMessContext();
  if (!ctx || !ctx.isMessAdmin || !ctx.membership) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = AnnouncementSchema.safeParse(body);
  if (!parsed.success || parsed.data.messId !== ctx.membership.mess_id) {
    return NextResponse.json({ error: 'Invalid announcement payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: members } = await supabase
    .from('mess_memberships')
    .select('user_id')
    .eq('mess_id', parsed.data.messId)
    .eq('approval_status', 'approved')
    .eq('membership_status', 'active');

  const rows = (members ?? []).map((m) => ({
    mess_id: parsed.data.messId,
    recipient_id: m.user_id,
    notification_type: 'admin_announcement' as const,
    title_en: parsed.data.titleEn,
    title_bn: parsed.data.titleBn,
    body_en: parsed.data.bodyEn,
    body_bn: parsed.data.bodyBn,
    deep_link: '/notifications',
  }));

  if (rows.length > 0) {
    const { error } = await supabase.from('notifications').insert(rows);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  return NextResponse.json({ ok: true, recipients: rows.length });
}
