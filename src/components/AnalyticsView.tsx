import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { PlatformMark, formatCompactNumber } from './PlatformMark';
import type { AccountGroup, SocialAccount } from '../types/netz';

interface AnalyticsViewProps {
  accounts: SocialAccount[];
  groups: AccountGroup[];
}

export function AnalyticsView({ accounts, groups }: AnalyticsViewProps) {
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const scopedAccounts = useMemo(() => {
    if (groupFilter === 'all') return accounts;
    return accounts.filter((a) => a.groupId === groupFilter);
  }, [accounts, groupFilter]);

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) {
      map.set(g.id, g.name);
    }
    return map;
  }, [groups]);

  const sortedAccounts = useMemo(() => {
    return [...scopedAccounts].sort((a, b) => b.views30d - a.views30d);
  }, [scopedAccounts]);

  const topAccountsChart = useMemo(() => {
    return sortedAccounts.slice(0, 8).map((acc) => ({
      label: acc.handle.length > 16 ? `${acc.handle.slice(0, 15)}…` : acc.handle,
      viewsK: Math.round(acc.views30d / 1000),
      followers: acc.followersCount,
    }));
  }, [sortedAccounts]);

  const groupEngagementChart = useMemo(() => {
    const rows = groups.map((g) => {
      const list = scopedAccounts.filter((a) => a.groupId === g.id);
      const avgEngagement =
        list.length > 0
          ? Number((list.reduce((s, a) => s + a.engagementRate, 0) / list.length).toFixed(2))
          : 0;
      return {
        label: g.name.length > 16 ? `${g.name.slice(0, 15)}…` : g.name,
        avgEngagement,
        accounts: list.length,
      };
    });
    const ungrouped = scopedAccounts.filter((a) => !a.groupId || !groupNameMap.has(a.groupId));
    if (ungrouped.length > 0) {
      rows.push({
        label: 'Ungrouped',
        avgEngagement: Number(
          (ungrouped.reduce((s, a) => s + a.engagementRate, 0) / ungrouped.length).toFixed(2)
        ),
        accounts: ungrouped.length,
      });
    }
    return rows.filter((r) => r.accounts > 0);
  }, [groups, scopedAccounts, groupNameMap]);

  const totalFollowers = scopedAccounts.reduce((s, a) => s + a.followersCount, 0);
  const totalViews = scopedAccounts.reduce((s, a) => s + a.views30d, 0);
  const totalLikes = scopedAccounts.reduce((s, a) => s + a.likes30d, 0);
  const avgEng =
    scopedAccounts.length > 0
      ? scopedAccounts.reduce((s, a) => s + a.engagementRate, 0) / scopedAccounts.length
      : 0;

  const handleExportCsv = () => {
    const headers = [
      'Account Name',
      'Handle',
      'Account Type',
      'Group',
      'Followers',
      '30d Views',
      '30d Likes',
      'Engagement %',
      'Health',
    ];
    const rows = sortedAccounts.map((a) => [
      `"${a.displayName.replace(/"/g, '""')}"`,
      a.handle,
      a.accountType === 'business' ? 'TikTok Business' : 'TikTok Creator',
      `"${(groupNameMap.get(a.groupId) || 'Ungrouped').replace(/"/g, '""')}"`,
      a.followersCount,
      a.views30d,
      a.likes30d,
      a.engagementRate,
      a.healthStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'netz_tiktok_analytics_report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Scope by Group
          </label>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Account Groups ({accounts.length})</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={sortedAccounts.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </button>
      </div>

      {/* Aggregate KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Followers</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
            {formatCompactNumber(totalFollowers)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">30-Day Video Views</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
            {formatCompactNumber(totalViews)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">30-Day Likes</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
            {formatCompactNumber(totalLikes)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Engagement</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
            {avgEng.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* Side-by-Side TikTok Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            30-Day Views by Top TikTok Accounts (Thousands)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Top-performing connected TikTok profiles ranked by video reach
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topAccountsChart} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="viewsK" name="Views (K)" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Average Engagement Rate by Account Group (%)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Side-by-side TikTok engagement efficiency across business groups
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupEngagementChart} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="avgEngagement" name="Engagement %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Account Performance Leaderboard */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              TikTok Account Performance Comparison
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by 30-day video views (metrics depend on authorized TikTok API v2 scopes)
            </p>
          </div>
        </div>

        {sortedAccounts.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            Connect TikTok accounts to inspect performance analytics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-3 px-5">Account</th>
                  <th className="py-3 px-4 text-right">Followers</th>
                  <th className="py-3 px-4 text-right">30d Views</th>
                  <th className="py-3 px-4 text-right">30d Likes</th>
                  <th className="py-3 px-5 text-right">Engagement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {sortedAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2.5">
                        <PlatformMark platform={acc.platform} size={18} />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {acc.displayName}
                          </div>
                          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                            {acc.handle}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100">
                      {acc.followersCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300">
                      {acc.views30d.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300">
                      {acc.likes30d.toLocaleString()}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num font-medium text-emerald-600 dark:text-emerald-400">
                      {acc.engagementRate.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
