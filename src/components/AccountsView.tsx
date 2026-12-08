import React, { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PlatformMark, formatCompactNumber } from './PlatformMark';
import {
  createSocialAccount,
  deleteSocialAccount,
  refreshSocialAccountHealth,
  updateSocialAccountGroup,
} from '../lib/netzService';
import { requestOAuthConnectUrl } from '../lib/apiClient';
import type {
  AccountGroup,
  AccountType,
  OAuthProviderInfo,
  SocialAccount,
} from '../types/netz';

interface AccountsViewProps {
  accounts: SocialAccount[];
  groups: AccountGroup[];
  providers: OAuthProviderInfo[];
  activeAccountId: string;
  connectModalOpen: boolean;
  onCloseConnectModal: () => void;
  onOpenConnectModal: () => void;
  onSwitchAccount: (accountId: string) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type AccountFilterTab = 'all' | 'healthy' | 'attention' | 'business' | 'profile';

const FILTER_TABS: Array<{ id: AccountFilterTab; label: string }> = [
  { id: 'all', label: 'All TikTok' },
  { id: 'healthy', label: 'Healthy' },
  { id: 'attention', label: 'Needs Attention' },
  { id: 'business', label: 'Business' },
  { id: 'profile', label: 'Creator' },
];

export function AccountsView({
  accounts,
  groups,
  providers,
  activeAccountId,
  connectModalOpen,
  onCloseConnectModal,
  onOpenConnectModal,
  onSwitchAccount,
  onToast,
}: AccountsViewProps) {
  const [filterTab, setFilterTab] = useState<AccountFilterTab>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Connect Modal State
  const [connectTab, setConnectTab] = useState<'oauth' | 'manual'>('oauth');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [oauthNotice, setOauthNotice] = useState<{
    message: string;
    callbackUrl: string;
    requiredEnvVars?: [string, string];
    developerPortal?: string;
  } | null>(null);
  const [launchingOAuth, setLaunchingOAuth] = useState(false);

  // Manual workspace registration fields
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('business');
  const [followersCount, setFollowersCount] = useState('12500');
  const [savingManual, setSavingManual] = useState(false);

  const tiktokProvider = providers[0];

  const groupMap = useMemo(() => {
    const map = new Map<string, AccountGroup>();
    groups.forEach((g) => map.set(g.id, g));
    return map;
  }, [groups]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (filterTab === 'healthy' && acc.healthStatus !== 'healthy') return false;
      if (filterTab === 'attention' && acc.healthStatus === 'healthy') return false;
      if (filterTab === 'business' && acc.accountType !== 'business') return false;
      if (filterTab === 'profile' && acc.accountType !== 'profile') return false;

      if (groupFilter !== 'all') {
        if (groupFilter === 'ungrouped' && acc.groupId !== '') return false;
        if (groupFilter !== 'ungrouped' && acc.groupId !== groupFilter) return false;
      }
      if (q) {
        const matches =
          acc.displayName.toLowerCase().includes(q) ||
          acc.handle.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [accounts, filterTab, groupFilter, search]);

  const handleLaunchTikTokOAuth = async () => {
    setLaunchingOAuth(true);
    setOauthNotice(null);
    try {
      const result = await requestOAuthConnectUrl(selectedGroupId);
      if (!result.configured || !result.url) {
        setOauthNotice({
          message: result.message || 'TikTok OAuth credentials are not configured yet.',
          callbackUrl: result.callbackUrl,
          requiredEnvVars: result.requiredEnvVars,
          developerPortal: result.developerPortal,
        });
        return;
      }

      const popup = window.open(result.url, 'netz_tiktok_oauth_popup', 'width=600,height=720');
      if (!popup) {
        onToast('Popup blocked by browser. Please allow popups to finish TikTok authorization.', 'error');
      } else {
        onToast('Opened TikTok OAuth 2.0 authorization window.', 'info');
        onCloseConnectModal();
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to launch TikTok OAuth flow.', 'error');
    } finally {
      setLaunchingOAuth(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !handle.trim()) {
      onToast('Enter both TikTok account name and @handle.', 'error');
      return;
    }
    setSavingManual(true);
    try {
      const parsedFollowers = Math.max(0, Number.parseInt(followersCount, 10) || 0);
      await createSocialAccount({
        platform: 'tiktok',
        accountType,
        displayName: displayName.trim(),
        handle: handle.trim(),
        groupId: selectedGroupId,
        connectionMode: 'workspace_sandbox',
        followersCount: parsedFollowers,
        views30d: Math.round(parsedFollowers * 5.4),
        likes30d: Math.round(parsedFollowers * 0.48),
        engagementRate: 5.2,
        publishingAuthorized: true,
      });
      setDisplayName('');
      setHandle('');
      onToast(`Added ${displayName.trim()} to TikTok workspace.`, 'success');
      onCloseConnectModal();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add TikTok account.', 'error');
    } finally {
      setSavingManual(false);
    }
  };

  const handleAssignGroup = async (account: SocialAccount, nextGroupId: string) => {
    setBusyId(account.id);
    try {
      await updateSocialAccountGroup(account.id, {
        displayName: account.displayName,
        handle: account.handle,
        groupId: nextGroupId,
        accountType: account.accountType,
      });
      onToast(`Updated group for ${account.handle}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Group update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefresh = async (account: SocialAccount) => {
    setBusyId(account.id);
    try {
      await refreshSocialAccountHealth(account);
      onToast(`Health & TikTok OAuth token verified for ${account.handle}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Health refresh failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (account: SocialAccount) => {
    setBusyId(account.id);
    try {
      await deleteSocialAccount(account);
      onToast(`Disconnected ${account.handle}.`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Disconnect failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const countForTab = (tab: AccountFilterTab) => {
    if (tab === 'all') return accounts.length;
    if (tab === 'healthy') return accounts.filter((a) => a.healthStatus === 'healthy').length;
    if (tab === 'attention') return accounts.filter((a) => a.healthStatus !== 'healthy').length;
    if (tab === 'business') return accounts.filter((a) => a.accountType === 'business').length;
    return accounts.filter((a) => a.accountType === 'profile').length;
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: TikTok Filter Tabs + Search + Group Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label} ({countForTab(tab.id)})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search TikTok @handle..."
              className="pl-9 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 w-56"
            />
          </div>

          <select
            aria-label="Filter by group"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          >
            <option value="all">All Groups</option>
            <option value="ungrouped">Ungrouped</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenConnectModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Connect TikTok
          </button>
        </div>
      </div>

      {/* Capacity Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
            {accounts.length} / 50+
          </span>
          <span>TikTok accounts connected</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-500 dark:text-slate-400">
            Scalable TikTok workspace with no hard account ceiling
          </span>
        </div>
        <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400 font-mono-num">
          <span>Healthy: {accounts.filter((a) => a.healthStatus === 'healthy').length}</span>
          <span>Expiring: {accounts.filter((a) => a.healthStatus === 'expiring').length}</span>
          <span>Errors: {accounts.filter((a) => a.healthStatus === 'error').length}</span>
        </div>
      </div>

      {/* High-Density TikTok Accounts Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredAccounts.length === 0 ? (
          <div className="py-14 text-center px-6">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No TikTok accounts match this view
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Authorize a TikTok account via OAuth 2.0 or adjust your filters.
            </p>
            <button
              type="button"
              onClick={onOpenConnectModal}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
            >
              <Plus className="w-3.5 h-3.5" />
              Connect TikTok Account
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-3 px-4">TikTok Account</th>
                  <th className="py-3 px-4">Group</th>
                  <th className="py-3 px-4">Connection &amp; Health</th>
                  <th className="py-3 px-4 text-right">Followers</th>
                  <th className="py-3 px-4 text-right">30d Views</th>
                  <th className="py-3 px-4 text-right">Eng. Rate</th>
                  <th className="py-3 px-4 text-right">Workspace Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredAccounts.map((acc) => {
                  const isActive = acc.id === activeAccountId;
                  const group = groupMap.get(acc.groupId);
                  return (
                    <tr
                      key={acc.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        isActive ? 'bg-sky-50/40 dark:bg-sky-950/20' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <PlatformMark size={22} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {acc.displayName}
                              </span>
                              {isActive && (
                                <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                              {acc.handle} · {acc.accountType === 'business' ? 'TikTok Business' : 'TikTok Creator'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <select
                          aria-label={`Assign group for ${acc.displayName}`}
                          value={acc.groupId}
                          disabled={busyId === acc.id}
                          onChange={(e) => handleAssignGroup(acc, e.target.value)}
                          className="text-xs bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-sky-500"
                        >
                          <option value="">Ungrouped</option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                        {group && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{group.category}</div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div
                          className={`text-xs font-medium ${
                            acc.healthStatus === 'healthy'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : acc.healthStatus === 'expiring'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {acc.healthStatus === 'healthy'
                            ? 'Healthy'
                            : acc.healthStatus === 'expiring'
                              ? 'Token Expiring'
                              : 'Auth Error'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {acc.connectionMode === 'oauth_live' ? 'TikTok OAuth Live' : 'Workspace Profile'} ·{' '}
                          {acc.publishingAuthorized ? 'Publish OK' : 'Re-auth Needed'}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right font-mono-num text-slate-900 dark:text-slate-100">
                        {formatCompactNumber(acc.followersCount)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300">
                        {formatCompactNumber(acc.views30d)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono-num text-slate-700 dark:text-slate-300">
                        {acc.engagementRate.toFixed(1)}%
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSwitchAccount(acc.id)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              isActive
                                ? 'border-sky-600 text-sky-600 dark:border-sky-400 dark:text-sky-400'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {isActive ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3 h-3" /> Active
                              </span>
                            ) : (
                              'Switch'
                            )}
                          </button>

                          <button
                            type="button"
                            title="Verify token & refresh health"
                            disabled={busyId === acc.id}
                            onClick={() => handleRefresh(acc)}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${busyId === acc.id ? 'animate-spin' : ''}`} />
                          </button>

                          <button
                            type="button"
                            title="Disconnect TikTok account"
                            disabled={busyId === acc.id}
                            onClick={() => handleRemove(acc)}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 hover:border-red-300 dark:hover:border-red-800 disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Connect TikTok Account Modal */}
      {connectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <PlatformMark size={24} />
                <div>
                  <h2
                    id="connect-modal-title"
                    className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Connect TikTok Account
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Authorize via official TikTok API v2 OAuth or add a workspace slot
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseConnectModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setConnectTab('oauth');
                  setOauthNotice(null);
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  connectTab === 'oauth'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Official TikTok OAuth 2.0
              </button>
              <button
                type="button"
                onClick={() => setConnectTab('manual')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  connectTab === 'manual'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Add Workspace Slot
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Assign to Account Group (Optional)
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="">Ungrouped</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.category})
                  </option>
                ))}
              </select>
            </div>

            {connectTab === 'oauth' ? (
              <div className="mt-5 space-y-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        TikTok API v2 (Display &amp; Content Posting)
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {tiktokProvider?.apiRestrictionNote ||
                          'Requires approved TikTok Content Posting API audit for direct public publishing; unaudited apps publish to creator inbox drafts.'}
                      </p>
                      <div className="text-[11px] font-mono-num mt-2">
                        {tiktokProvider?.configured ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            TIKTOK_CLIENT_KEY &amp; SECRET active
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            Requires TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Settings &gt; Secrets
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={launchingOAuth}
                    onClick={handleLaunchTikTokOAuth}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
                  >
                    {launchingOAuth ? 'Preparing TikTok OAuth...' : 'Authorize with TikTok OAuth'}
                  </button>
                </div>

                {oauthNotice && (
                  <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-xs space-y-2">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      TikTok OAuth Credentials Required
                    </p>
                    <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                      {oauthNotice.message}
                    </p>
                    <div className="pt-1">
                      <span className="text-amber-900 dark:text-amber-200 font-medium">
                        Callback URL to register:{' '}
                      </span>
                      <code className="font-mono-num text-[11px] break-all text-slate-900 dark:text-slate-100">
                        {oauthNotice.callbackUrl}
                      </code>
                    </div>
                    {oauthNotice.developerPortal && (
                      <a
                        href={oauthNotice.developerPortal}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        Open TikTok for Developers
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleManualAdd} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    TikTok Account Type
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="business">TikTok Business / Shop</option>
                    <option value="profile">TikTok Creator Profile</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Account Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Phnom Penh Tech Hub"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      TikTok @Handle
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder="@pptechhub"
                      className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Initial Followers
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={followersCount}
                      onChange={(e) => setFollowersCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-mono-num"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onCloseConnectModal}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingManual}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 disabled:opacity-50"
                  >
                    {savingManual ? 'Saving...' : 'Add TikTok Account'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
