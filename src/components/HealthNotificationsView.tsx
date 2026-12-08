import React, { useState } from 'react';
import { Bell, CheckCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { PlatformMark } from './PlatformMark';
import {
  markAllNotificationsRead,
  markNotificationRead,
  refreshSocialAccountHealth,
} from '../lib/netzService';
import type { NotificationItem, SocialAccount } from '../types/netz';

interface HealthNotificationsViewProps {
  accounts: SocialAccount[];
  notifications: NotificationItem[];
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

function daysUntil(isoDate: string): number {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 0;
  return Math.ceil((ts - Date.now()) / (1000 * 60 * 60 * 24));
}

export function HealthNotificationsView({
  accounts,
  notifications,
  onToast,
}: HealthNotificationsViewProps) {
  const [tab, setTab] = useState<'health' | 'notifications'>('health');
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

  const handleRefreshHealth = async (acc: SocialAccount) => {
    setRefreshingId(acc.id);
    try {
      await refreshSocialAccountHealth(acc);
      onToast(`Token health renewed and verified for ${acc.handle}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Health check failed.', 'error');
    } finally {
      setRefreshingId(null);
    }
  };

  const handleToggleRead = async (n: NotificationItem) => {
    try {
      await markNotificationRead(n.id, !n.read);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(unreadIds);
      onToast('Marked all notifications as read.', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to mark all read.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('health')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'health'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Account Health ({accounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'notifications'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Notifications ({unreadIds.length} unread)
          </button>
        </div>

        {tab === 'notifications' && unreadIds.length > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </button>
        )}
      </div>

      {tab === 'health' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {accounts.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              No connected TikTok accounts to monitor yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                    <th className="py-3 px-5">Account</th>
                    <th className="py-3 px-4">Health State</th>
                    <th className="py-3 px-4">Token Expiry</th>
                    <th className="py-3 px-4">API Quota</th>
                    <th className="py-3 px-4">Diagnostic</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {accounts.map((acc) => {
                    const daysLeft = daysUntil(acc.tokenExpiresAt);
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2.5">
                            <PlatformMark size={20} />
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {acc.displayName}
                              </div>
                              <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                                {acc.handle} · {acc.accountType === 'business' ? 'TikTok Business' : 'TikTok Creator'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              acc.healthStatus === 'healthy'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : acc.healthStatus === 'expiring'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {acc.healthStatus === 'healthy'
                              ? 'Nominal'
                              : acc.healthStatus === 'expiring'
                                ? 'Expiring Soon'
                                : 'Token Error'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-slate-700 dark:text-slate-300">
                          {daysLeft <= 0 ? (
                            <span className="text-red-600 dark:text-red-400">Expired</span>
                          ) : (
                            `${daysLeft}d remaining`
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="w-28">
                            <div className="flex justify-between text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mb-1">
                              <span>{acc.apiQuotaUsed}%</span>
                            </div>
                            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  acc.apiQuotaUsed >= 80
                                    ? 'bg-red-500'
                                    : acc.apiQuotaUsed >= 60
                                      ? 'bg-amber-500'
                                      : 'bg-sky-500'
                                }`}
                                style={{ width: `${Math.min(100, acc.apiQuotaUsed)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                          {acc.lastError || `Encrypted vault key ${acc.tokenFingerprint.slice(0, 14)}`}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            disabled={refreshingId === acc.id}
                            onClick={() => handleRefreshHealth(acc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${refreshingId === acc.id ? 'animate-spin' : ''}`} />
                            Verify Token
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              No operational notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${
                  !n.read ? 'bg-sky-50/40 dark:bg-sky-950/15' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold uppercase tracking-wide text-[11px] ${
                        n.severity === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : n.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {n.severity}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {n.type.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {n.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {n.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleRead(n)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {n.read ? 'Mark Unread' : 'Mark Read'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
