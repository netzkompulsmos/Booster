import React, { useMemo, useState } from 'react';
import { EyeOff, RotateCcw, Send, Sparkles } from 'lucide-react';
import { PlatformMark } from './PlatformMark';
import { replyToComment, toggleHideComment } from '../lib/netzService';
import { generateKhmerReply } from '../lib/apiClient';
import type { CommentItem, CommentStatus, SocialAccount } from '../types/netz';

interface CommentsViewProps {
  comments: CommentItem[];
  activeAccount: SocialAccount | null;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CommentsView({ comments, activeAccount, onToast }: CommentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<CommentStatus | 'all'>('open');
  const [onlyActiveAccount, setOnlyActiveAccount] = useState(false);
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return comments.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (onlyActiveAccount && activeAccount && c.accountId !== activeAccount.id) return false;
      return true;
    });
  }, [comments, statusFilter, onlyActiveAccount, activeAccount]);

  const handleAiReply = async (comment: CommentItem) => {
    setAiLoadingId(comment.id);
    try {
      const res = await generateKhmerReply({
        commentBody: comment.body,
        authorName: comment.authorName,
        postTitle: comment.postTitle,
      });
      setDraftReplies((prev) => ({ ...prev, [comment.id]: res.khmerReply }));
      onToast('Drafted Khmer reply with Gemini AI.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to draft AI reply.', 'error');
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleSendReply = async (comment: CommentItem) => {
    const text = (draftReplies[comment.id] || '').trim();
    if (!text) {
      onToast('Enter a reply before sending.', 'error');
      return;
    }
    setSendingId(comment.id);
    try {
      await replyToComment(comment.id, text);
      setDraftReplies((prev) => {
        const next = { ...prev };
        delete next[comment.id];
        return next;
      });
      onToast(`Sent reply to ${comment.authorName}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reply failed.', 'error');
    } finally {
      setSendingId(null);
    }
  };

  const handleToggleHide = async (comment: CommentItem) => {
    try {
      const next = comment.status === 'hidden' ? 'open' : 'hidden';
      await toggleHideComment(comment.id, next);
      onToast(next === 'hidden' ? 'Comment hidden from inbox.' : 'Comment reopened.', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {(['open', 'replied', 'hidden', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {st} ({st === 'all' ? comments.length : comments.filter((c) => c.status === st).length})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeAccount && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyActiveAccount}
                onChange={(e) => setOnlyActiveAccount(e.target.checked)}
                className="rounded border-slate-300 text-sky-600"
              />
              Only active ({activeAccount.handle})
            </label>
          )}
        </div>
      </div>

      {/* Inbox List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="py-14 text-center px-6">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No comments in this inbox view
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Audience comments from connected TikTok videos appear here for centralized replies.
            </p>
          </div>
        ) : (
          filtered.map((c) => (
            <div key={c.id} className="p-6 space-y-3.5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <PlatformMark size={22} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.authorName}
                      </span>
                      <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        {c.authorHandle}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        TikTok ({c.accountHandle})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Post: {c.postTitle}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 capitalize ${
                    c.status === 'replied'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : c.status === 'hidden'
                        ? 'text-slate-400'
                        : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {c.status}
                </span>
              </div>

              <p className="text-sm font-khmer text-slate-800 dark:text-slate-200 leading-relaxed">
                {c.body}
              </p>

              {c.replyText && (
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Sent Reply · {c.repliedAt ? c.repliedAt.slice(0, 16).replace('T', ' ') : ''}
                  </div>
                  <p className="text-sm font-khmer text-slate-800 dark:text-slate-200">
                    {c.replyText}
                  </p>
                </div>
              )}

              {c.status !== 'hidden' && (
                <div className="pt-1 space-y-2">
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={draftReplies[c.id] ?? ''}
                    onChange={(e) =>
                      setDraftReplies((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                    placeholder="Write a reply in Khmer or English..."
                    className="w-full px-3 py-2 text-sm font-khmer rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={aiLoadingId === c.id}
                        onClick={() => handleAiReply(c)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiLoadingId === c.id ? 'Drafting...' : 'AI Khmer Reply'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleHide(c)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={sendingId === c.id}
                      onClick={() => handleSendReply(c)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingId === c.id ? 'Sending...' : 'Send Reply'}
                    </button>
                  </div>
                </div>
              )}

              {c.status === 'hidden' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleToggleHide(c)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reopen Comment
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
