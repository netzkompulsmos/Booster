import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PLATFORM_LABELS, PlatformMark } from './PlatformMark';
import {
  createScheduledPost,
  deleteScheduledPost,
  updatePostStatus,
} from '../lib/netzService';
import { generateKhmerCaption } from '../lib/apiClient';
import type {
  MediaType,
  PostStatus,
  ScheduledPost,
  SocialAccount,
} from '../types/netz';

interface SchedulerViewProps {
  accounts: SocialAccount[];
  posts: ScheduledPost[];
  activeAccount: SocialAccount | null;
  prefillDraft?: { title?: string; caption?: string; khmerCaption?: string } | null;
  onClearPrefill?: () => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const STATUS_TABS: Array<{ id: PostStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All Jobs' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'published', label: 'Published' },
  { id: 'failed', label: 'Failed / Retry' },
  { id: 'draft', label: 'Drafts' },
];

export function SchedulerView({
  accounts,
  posts,
  activeAccount,
  prefillDraft,
  onClearPrefill,
  onToast,
}: SchedulerViewProps) {
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(
    activeAccount ? [activeAccount.id] : []
  );
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [khmerCaption, setKhmerCaption] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('video');
  const [mediaUrl, setMediaUrl] = useState('');
  const [scheduledFor, setScheduledFor] = useState(() =>
    new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [statusFilter, setStatusFilter] = useState<PostStatus | 'all'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);

  React.useEffect(() => {
    if (selectedAccountIds.length === 0 && activeAccount) {
      setSelectedAccountIds([activeAccount.id]);
    }
  }, [activeAccount, selectedAccountIds.length]);

  React.useEffect(() => {
    if (prefillDraft) {
      if (prefillDraft.title) setTitle(prefillDraft.title);
      if (prefillDraft.caption) setCaption(prefillDraft.caption);
      if (prefillDraft.khmerCaption) setKhmerCaption(prefillDraft.khmerCaption);
      onClearPrefill?.();
    }
  }, [prefillDraft, onClearPrefill]);

  const toggleAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerateInlineKhmer = async () => {
    const promptTopic = title.trim() || caption.trim();
    if (!promptTopic) {
      onToast('Enter a post title or short idea first to generate a Khmer caption.', 'error');
      return;
    }
    setGeneratingAi(true);
    try {
      const result = await generateKhmerCaption({
        topic: promptTopic,
        tone: 'engaging',
        bilingual: true,
        targetAudience: 'Cambodian TikTok followers',
      });
      setKhmerCaption(`${result.khmerCaption}\n\n${result.hashtags.join(' ')}`);
      if (!caption.trim()) {
        setCaption(result.englishTranslation);
      }
      onToast('Generated Khmer caption via Gemini AI.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI Khmer caption failed.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSchedule = async (mode: 'scheduled' | 'draft') => {
    if (!title.trim()) {
      onToast('Enter a post title.', 'error');
      return;
    }
    const targets = accounts.filter((a) => selectedAccountIds.includes(a.id));
    if (targets.length === 0) {
      onToast('Select at least one target account.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      for (const acc of targets) {
        await createScheduledPost({
          account: acc,
          title: title.trim(),
          caption: caption.trim(),
          khmerCaption: khmerCaption.trim(),
          mediaType,
          mediaUrl: mediaUrl.trim(),
          scheduledFor,
          status: mode,
        });
      }
      setTitle('');
      setCaption('');
      setKhmerCaption('');
      setMediaUrl('');
      onToast(
        `${mode === 'draft' ? 'Saved draft' : 'Scheduled post'} across ${targets.length} account${targets.length > 1 ? 's' : ''}.`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to schedule post.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = async (post: ScheduledPost) => {
    try {
      await updatePostStatus(post.id, 'scheduled', post.retryCount + 1, '');
      onToast(`Re-queued "${post.title}" (attempt ${post.retryCount + 1}).`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Retry failed.', 'error');
    }
  };

  const handleMarkPublished = async (post: ScheduledPost) => {
    try {
      await updatePostStatus(post.id, 'published', post.retryCount, '');
      onToast(`Marked "${post.title}" as published.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDelete = async (postId: string) => {
    try {
      await deleteScheduledPost(postId);
      onToast('Removed post from queue.', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const filteredPosts = useMemo(() => {
    if (statusFilter === 'all') return posts;
    return posts.filter((p) => p.status === statusFilter);
  }, [posts, statusFilter]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: TikTok Post Composer */}
      <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-fit">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            TikTok Post Composer
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Schedule to one or multiple authorized TikTok accounts with native Khmer captions
          </p>
        </div>

        <div className="mt-4 space-y-4">
          {/* Target Accounts Picker */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Accounts ({selectedAccountIds.length} selected)
              </label>
              {accounts.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedAccountIds(
                      selectedAccountIds.length === accounts.length
                        ? []
                        : accounts.map((a) => a.id)
                    )
                  }
                  className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  {selectedAccountIds.length === accounts.length ? 'Clear all' : 'Select all'}
                </button>
              )}
            </div>
            {accounts.length === 0 ? (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Connect at least one account in Accounts before scheduling posts.
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                {accounts.map((acc) => {
                  const checked = selectedAccountIds.includes(acc.id);
                  return (
                    <label
                      key={acc.id}
                      className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAccount(acc.id)}
                          className="rounded border-slate-300 text-sky-600"
                        />
                        <PlatformMark platform={acc.platform} size={16} />
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {acc.displayName}
                        </span>
                        <span className="font-mono-num text-slate-400 truncate">{acc.handle}</span>
                      </span>
                      <span
                        className={`text-[11px] shrink-0 ${
                          acc.publishingAuthorized
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {acc.publishingAuthorized ? 'Ready' : 'Auth req.'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Campaign / Video Title
            </label>
            <input
              type="text"
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Khmer New Year Promo Video"
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Khmer Caption (ភាសាខ្មែរ)
              </label>
              <button
                type="button"
                disabled={generatingAi}
                onClick={handleGenerateInlineKhmer}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {generatingAi ? 'Generating Khmer...' : 'AI Write Khmer Caption'}
              </button>
            </div>
            <textarea
              rows={4}
              maxLength={2200}
              value={khmerCaption}
              onChange={(e) => setKhmerCaption(e.target.value)}
              placeholder="សរសេរចំណងជើងជាភាសាខ្មែរ ឬចុចប៊ូតុង AI Write Khmer Caption..."
              className="w-full px-3 py-2 text-sm font-khmer rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              English / Companion Caption
            </label>
            <textarea
              rows={2}
              maxLength={2200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional bilingual copy or internal notes..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Media Format
              </label>
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value as MediaType)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="video">TikTok Video</option>
                <option value="carousel">Photo Carousel</option>
                <option value="image">Single Photo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Publish Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Asset Reference URL (Optional)
            </label>
            <input
              type="url"
              maxLength={500}
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="https://cdn.example.com/campaign-video.mp4"
              className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              disabled={submitting || accounts.length === 0}
              onClick={() => handleSchedule('scheduled')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Scheduling...' : 'Schedule Post'}
            </button>
            <button
              type="button"
              disabled={submitting || accounts.length === 0}
              onClick={() => handleSchedule('draft')}
              className="px-4 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              Save Draft
            </button>
          </div>
        </div>
      </div>

      {/* Right: Publishing Queue & Retry Manager */}
      <div className="xl:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusFilter(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {filteredPosts.length} jobs
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filteredPosts.length === 0 ? (
            <div className="py-14 text-center px-6">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No publishing jobs in this filter
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Use the TikTok Post Composer on the left to schedule videos and photo carousels across your connected TikTok accounts.
              </p>
            </div>
          ) : (
            filteredPosts.map((post) => (
              <div key={post.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <PlatformMark platform={post.platform} size={22} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {post.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono-num">{post.accountHandle}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{PLATFORM_LABELS[post.platform]}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{post.mediaType}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono-num">{post.scheduledFor.replace('T', ' ')}</span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      post.status === 'published'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : post.status === 'failed'
                          ? 'text-red-600 dark:text-red-400'
                          : post.status === 'draft'
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {post.status === 'published'
                      ? 'Published'
                      : post.status === 'failed'
                        ? `Failed (${post.retryCount} retries)`
                        : post.status === 'draft'
                          ? 'Draft'
                          : 'Scheduled'}
                  </span>
                </div>

                {post.khmerCaption && (
                  <p className="text-sm font-khmer text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/60 rounded-lg p-3">
                    {post.khmerCaption}
                  </p>
                )}

                {post.caption && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{post.caption}</p>
                )}

                {post.errorMessage && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    Error: {post.errorMessage}
                  </p>
                )}

                <div className="pt-1 flex items-center justify-end gap-2">
                  {post.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => handleRetry(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Retry Job
                    </button>
                  )}
                  {(post.status === 'scheduled' || post.status === 'draft') && (
                    <button
                      type="button"
                      onClick={() => handleMarkPublished(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Publish Now
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    aria-label="Delete scheduled post"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
