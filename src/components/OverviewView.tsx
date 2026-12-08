import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  Layers,
  MessageSquare,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PlatformMark, formatCompactNumber } from './PlatformMark';
import type {
  AccountGroup,
  CommentItem,
  NavSection,
  NotificationItem,
  ScheduledPost,
  SocialAccount,
} from '../types/netz';

interface OverviewViewProps {
  accounts: SocialAccount[];
  groups: AccountGroup[];
  posts: ScheduledPost[];
  comments: CommentItem[];
  notifications: NotificationItem[];
  activeAccount: SocialAccount | null;
  seeding: boolean;
  canSeed: boolean;
  onSeedSample: () => void;
  onNavigate: (section: NavSection) => void;
  onSwitchAccount: (accountId: string) => void;
  onOpenConnect: () => void;
}

export function OverviewView({
  accounts,
  groups,
  posts,
  comments,
  notifications,
  activeAccount,
  seeding,
  canSeed,
  onSeedSample,
  onNavigate,
  onSwitchAccount,
  onOpenConnect,
}: OverviewViewProps) {
  const totalFollowers = accounts.reduce((acc, a) => acc + a.followersCount, 0);
  const totalViews30d = accounts.reduce((acc, a) => acc + a.views30d, 0);
  const healthyCount = accounts.filter((a) => a.healthStatus === 'healthy').length;
  const attentionCount = accounts.filter(
    (a) => a.healthStatus === 'expiring' || a.healthStatus === 'error'
  ).length;
  const scheduledCount = posts.filter((p) => p.status === 'scheduled' || p.status === 'queued').length;
  const openCommentsCount = comments.filter((c) => c.status === 'open').length;
  const unreadNotifs = notifications.filter((n) => !n.read);

  const upcomingPosts = posts
    .filter((p) => p.status === 'scheduled' || p.status === 'failed' || p.status === 'queued')
    .slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Empty Onboarding Banner */}
      {accounts.length === 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
              TikTok Multi-Account Architecture · 50+ Accounts Ready
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 text-balance">
              Connect and manage your entire TikTok fleet from one workspace
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Authorize TikTok accounts through official TikTok API v2 OAuth with AES-256-GCM server token encryption, or load a starter 8-account TikTok workspace to explore grouping, video scheduling, analytics, and AI Khmer captions immediately.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenConnect}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Connect TikTok Account
              </button>
              {canSeed && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onSeedSample}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4" />
                  {seeding ? 'Loading Sample Fleet...' : 'Load Sample TikTok Fleet (8 Accounts)'}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            TikTok Accounts
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
              {accounts.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              50+ capacity
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              {healthyCount} healthy
            </span>
            <span aria-hidden="true">·</span>
            <span>{groups.length} groups</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Combined TikTok Reach
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
              {formatCompactNumber(totalFollowers)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {formatCompactNumber(totalViews30d)} views / 30d
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>TikTok Business &amp; Creator</span>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              Compare
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Video Publishing Queue
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
              {scheduledCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {posts.filter((p) => p.status === 'published').length} published
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{posts.filter((p) => p.status === 'failed').length} retry needed</span>
            <button
              type="button"
              onClick={() => onNavigate('scheduler')}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              Open scheduler
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Comments &amp; Token Health
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
              {openCommentsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              open comments
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs">
            <span
              className={
                attentionCount > 0
                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                  : 'text-emerald-600 dark:text-emerald-400 font-medium'
              }
            >
              {attentionCount > 0 ? `${attentionCount} token alert${attentionCount > 1 ? 's' : ''}` : 'All tokens nominal'}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-500 dark:text-slate-400">{unreadNotifs.length} unread</span>
          </div>
        </div>
      </section>

      {/* TikTok Business & Niche Group Portfolios */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              TikTok Account Groups
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Organized by business, TikTok Shop brand, or creator niche
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('groups')}
            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Manage groups
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {groups.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Create business or niche groups to organize your TikTok accounts.</span>
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="text-sky-600 dark:text-sky-400 font-medium hover:underline"
            >
              Create group
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((group) => {
              const members = accounts.filter((a) => a.groupId === group.id);
              const followers = members.reduce((s, a) => s + a.followersCount, 0);
              const issues = members.filter((a) => a.healthStatus !== 'healthy').length;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => onNavigate('accounts')}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: group.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {group.name}
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      {members.length} {members.length === 1 ? 'acct' : 'accts'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {group.category}
                  </div>
                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
                      {formatCompactNumber(followers)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">TikTok followers</span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between">
                    <span>
                      {issues > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          {issues} needs attention
                        </span>
                      ) : members.length > 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          All tokens healthy
                        </span>
                      ) : (
                        <span className="text-slate-400">No accounts assigned</span>
                      )}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Two-Column Operations Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Active TikTok Publishing Queue
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Upcoming scheduled videos, photo carousels, and retry jobs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scheduler')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Schedule Post
            </button>
          </div>

          {upcomingPosts.length === 0 ? (
            <div className="py-10 text-center">
              <CalendarClock className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                No scheduled TikTok posts in queue
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Draft a video or carousel with AI Khmer captions and assign it to one or more TikTok accounts.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingPosts.map((post) => (
                <div key={post.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformMark size={20} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {post.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        <span className="font-mono-num">{post.accountHandle}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{post.mediaType}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono-num">{post.scheduledFor.replace('T', ' ')}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        post.status === 'failed'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {post.status === 'failed' ? 'Retry Required' : 'Scheduled'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Quick Workspace Actions
            </h3>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('khmer_ai')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  Generate TikTok Khmer Caption
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('comments')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Reply to TikTok Comments ({openCommentsCount})
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('health')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Check TikTok OAuth Health ({attentionCount})
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Alerts
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('health')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                View all
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                No operational alerts yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.slice(0, 3).map((n) => (
                  <div key={n.id} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {n.title}
                      </p>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          n.severity === 'critical'
                            ? 'text-red-600 dark:text-red-400'
                            : n.severity === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {n.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Active Account Quick Switcher Strip */}
      {activeAccount && accounts.length > 1 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <PlatformMark size={22} />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Active TikTok Context</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeAccount.displayName}{' '}
                  <span className="font-mono-num font-normal text-slate-500 dark:text-slate-400">
                    {activeAccount.handle}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto">
              {accounts.slice(0, 5).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSwitchAccount(acc.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    acc.id === activeAccount.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {acc.handle}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
