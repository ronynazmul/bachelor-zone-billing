import React from 'react';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { TutorialsClient } from '@/features/tutorials/TutorialsClient';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerMessContext } from '@/services/auth-context';

export const dynamic = 'force-dynamic';

export default async function TutorialsPage() {
  const ctx = await getServerMessContext();
  if (!ctx) redirect('/login');
  if (!ctx.membership || !ctx.isApprovedMember) redirect('/dashboard');

  const messId = ctx.membership.mess_id;
  const messName = ctx.membership.mess_groups?.name ?? 'Bachelor Zone Mess';
  const supabase = await createSupabaseServerClient();

  const [{ data: categories }, { data: videos }] = await Promise.all([
    supabase
      .from('youtube_categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    supabase
      .from('youtube_videos')
      .select('*')
      .or(`mess_id.is.null,mess_id.eq.${messId}`)
      .order('is_featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('published_at', { ascending: false }),
  ]);

  return (
    <AppShell
      userFullName={ctx.profile?.full_name ?? 'Member'}
      messName={messName}
      isMessAdmin={ctx.isMessAdmin}
    >
      <TutorialsClient
        messId={messId}
        currentUserId={ctx.userId}
        isMessAdmin={ctx.isMessAdmin}
        categories={(categories ?? []).map((c) => ({
          id: c.id,
          slug: c.slug,
          nameEn: c.name_en,
          nameBn: c.name_bn,
        }))}
        videos={(videos ?? []).map((v) => ({
          id: v.id,
          categoryId: v.category_id,
          titleEn: v.title_en,
          titleBn: v.title_bn,
          descriptionEn: v.description_en,
          descriptionBn: v.description_bn,
          youtubeUrl: v.youtube_url,
          youtubeVideoId: v.youtube_video_id,
          thumbnailUrl: v.thumbnail_url,
          isFeatured: v.is_featured,
          isPublished: v.is_published,
          displayOrder: v.display_order,
        }))}
      />
    </AppShell>
  );
}
