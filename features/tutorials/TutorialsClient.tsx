'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, PlayCircle, PlusCircle, Search, Star, Trash2 } from 'lucide-react';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { extractValidatedYouTubeId } from '@/lib/validators';

export interface TutorialCategoryItem {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
}

export interface TutorialVideoItem {
  id: string;
  categoryId: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string | null;
  descriptionBn: string | null;
  youtubeUrl: string;
  youtubeVideoId: string;
  thumbnailUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
}

export interface TutorialsClientProps {
  messId: string;
  currentUserId: string;
  isMessAdmin: boolean;
  categories: TutorialCategoryItem[];
  videos: TutorialVideoItem[];
}

export function TutorialsClient({
  messId,
  currentUserId,
  isMessAdmin,
  categories,
  videos,
}: TutorialsClientProps) {
  const router = useRouter();
  const { lang, triggerSound } = useAppPreferences();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState<TutorialVideoItem | null>(
    videos.find((v) => v.isFeatured) ?? videos[0] ?? null
  );

  // Admin add video states
  const [catId, setCatId] = useState(categories[0]?.id ?? '');
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [descBn, setDescBn] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (!isMessAdmin && !v.isPublished) return false;
      if (selectedCategory !== 'all' && v.categoryId !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          v.titleEn.toLowerCase().includes(q) ||
          v.titleBn.toLowerCase().includes(q) ||
          (v.descriptionEn ?? '').toLowerCase().includes(q) ||
          (v.descriptionBn ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [videos, selectedCategory, searchQuery, isMessAdmin]);

  async function handleAddVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!isMessAdmin) return;
    setErr(null);

    const videoId = extractValidatedYouTubeId(youtubeUrl);
    if (!videoId) {
      triggerSound('error');
      setErr(
        lang === 'bn'
          ? 'সঠিক YouTube ভিডিও লিংক দিন (যেমন https://www.youtube.com/watch?v=...)'
          : 'Invalid YouTube URL. Please enter a valid YouTube watch or share link.'
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      const { error } = await supabase.from('youtube_videos').insert({
        mess_id: messId,
        category_id: catId,
        title_bn: titleBn || titleEn,
        title_en: titleEn || titleBn,
        description_bn: descBn || null,
        description_en: descBn || null,
        youtube_url: youtubeUrl.trim(),
        youtube_video_id: videoId,
        thumbnail_url: thumbnailUrl,
        is_featured: isFeatured,
        is_published: true,
        created_by: currentUserId,
      });

      if (error) throw error;

      // Notify active members about new tutorial video (Part 22)
      const { data: members } = await supabase
        .from('mess_memberships')
        .select('user_id')
        .eq('mess_id', messId)
        .eq('approval_status', 'approved')
        .eq('membership_status', 'active');

      if (members && members.length > 0) {
        await supabase.from('notifications').insert(
          members.map((m) => ({
            mess_id: messId,
            recipient_id: m.user_id,
            notification_type: 'new_youtube_video' as const,
            title_en: `New Watch & Learn Video: ${titleEn || titleBn}`,
            title_bn: `নতুন টিউটোরিয়াল ভিডিও: ${titleBn || titleEn}`,
            body_en: 'Open Watch & Learn to view the new guide.',
            body_bn: 'নতুন গাইড ভিডিওটি দেখতে Watch & Learn খুলুন।',
            deep_link: '/tutorials',
          }))
        );
      }

      triggerSound('approved');
      setTitleBn('');
      setTitleEn('');
      setYoutubeUrl('');
      setDescBn('');
      router.refresh();
    } catch (error) {
      triggerSound('error');
      setErr(error instanceof Error ? error.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteVideo(id: string) {
    if (!isMessAdmin) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.from('youtube_videos').delete().eq('id', id);
    triggerSound('meal_off');
    if (activeVideo?.id === id) setActiveVideo(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-rose-400" />
            <span>
              Watch &amp; Learn •{' '}
              {lang === 'bn' ? 'অ্যাপ ব্যবহারের ভিডিও টিউটোরিয়াল' : 'Official App Video Tutorials'}
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn'
              ? 'রেজিস্ট্রেশন, মিল ON/OFF, বাজার খরচ, জমা ও মাসিক বিলিং শেখার গাইড।'
              : 'Step-by-step tutorials covering Registration, Meal ON/OFF, Deposits, and Monthly Billing.'}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'ভিডিও খুঁজুন...' : 'Search tutorials...'}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900/90 border border-slate-700 text-xs text-white"
          />
        </div>
      </div>

      {/* Category Filter Pills (All 10 Part 23 Categories) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
            selectedCategory === 'all'
              ? 'bg-sky-500 text-slate-950 font-bold'
              : 'bg-slate-900/80 text-slate-300 border border-slate-800'
          }`}
        >
          {lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Tutorials'}
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              selectedCategory === c.id
                ? 'bg-sky-500 text-slate-950 font-bold'
                : 'bg-slate-900/80 text-slate-300 border border-slate-800'
            }`}
          >
            {lang === 'bn' ? c.nameBn : c.nameEn}
          </button>
        ))}
      </div>

      {/* Validated YouTube Privacy-Enhanced Player */}
      {activeVideo && /^[A-Za-z0-9_-]{11}$/.test(activeVideo.youtubeVideoId) && (
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black">
            <iframe
              title={lang === 'bn' ? activeVideo.titleBn : activeVideo.titleEn}
              src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeVideoId}?rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {lang === 'bn' ? activeVideo.titleBn : activeVideo.titleEn}
              </h2>
              {(activeVideo.descriptionBn || activeVideo.descriptionEn) && (
                <p className="text-xs text-slate-300 mt-1">
                  {lang === 'bn' ? activeVideo.descriptionBn : activeVideo.descriptionEn}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Add Tutorial Video Form */}
      {isMessAdmin && (
        <form onSubmit={handleAddVideo} className="glass-card rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-rose-400" />
            <span>{lang === 'bn' ? 'নতুন YouTube টিউটোরিয়াল যুক্ত করুন' : 'Add YouTube Tutorial Video'}</span>
          </h2>
          {err && (
            <p className="text-xs p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200">
              {err}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="ভিডিও শিরোনাম (বাংলা)"
              value={titleBn}
              onChange={(e) => setTitleBn(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Video Title (English)"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <input
              type="url"
              required
              placeholder="https://www.youtube.com/watch?v=..."
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Description"
              value={descBn}
              onChange={(e) => setDescBn(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-amber-300">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Featured Video
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white btn-glossy"
          >
            {busy ? '...' : lang === 'bn' ? 'ভিডিও পাবলিশ করুন' : 'Publish Tutorial Video'}
          </button>
        </form>
      )}

      {/* Video Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredVideos.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-xs text-slate-400">
            {lang === 'bn'
              ? 'এই ক্যাটাগরিতে এখনও কোনো টিউটোরিয়াল ভিডিও যুক্ত হয়নি।'
              : 'No tutorial videos published in this category yet.'}
          </div>
        ) : (
          filteredVideos.map((vid) => (
            <div
              key={vid.id}
              className="glass-card glass-card-3d rounded-3xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => {
                  triggerSound('click');
                  setActiveVideo(vid);
                }}
                className="relative aspect-video w-full bg-slate-950 text-left group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={vid.thumbnailUrl}
                  alt={vid.titleEn}
                  className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30">
                  <PlayCircle className="w-12 h-12 text-white drop-shadow-lg" />
                </div>
                {vid.isFeatured && (
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950">
                    <Star className="w-3 h-3" /> Featured
                  </span>
                )}
              </button>
              <div className="p-4 flex-1 flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'bn' ? vid.titleBn : vid.titleEn}
                  </h3>
                  {vid.descriptionBn && (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{vid.descriptionBn}</p>
                  )}
                </div>
                {isMessAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(vid.id)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                    title="Delete video"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
