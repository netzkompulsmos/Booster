import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  CalendarClock,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { auth, db, googleAuthProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  createSocialAccount,
  ensureUserProfile,
  seedSampleWorkspace,
  setActiveAccount,
} from './lib/netzService';
import { fetchOAuthProviders } from './lib/apiClient';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlatformMark } from './components/PlatformMark';
import { OverviewView } from './components/OverviewView';
import { AccountsView } from './components/AccountsView';
import { GroupsView } from './components/GroupsView';
import { SchedulerView } from './components/SchedulerView';
import { KhmerStudioView } from './components/KhmerStudioView';
import { AnalyticsView } from './components/AnalyticsView';
import { CommentsView } from './components/CommentsView';
import { HealthNotificationsView } from './components/HealthNotificationsView';
import { SecurityArchitectureView } from './components/SecurityArchitectureView';
import type {
  AccountGroup,
  AccountType,
  AuditLog,
  CommentItem,
  NavSection,
  NotificationItem,
  OAuthProvidersResponse,
  ScheduledPost,
  SocialAccount,
  UserProfile,
} from './types/netz';

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', icon: Users },
  { id: 'groups', label: 'Groups', icon: FolderKanban },
  { id: 'scheduler', label: 'Scheduler', icon: CalendarClock },
  { id: 'khmer_ai', label: 'AI Khmer Studio', icon: Sparkles },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'comments', label: 'Comments', icon: MessageSquare },
  { id: 'health', label: 'Health & Alerts', icon: Activity },
  { id: 'security', label: 'Security & API', icon: Shield },
];

function NetzWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [section, setSection] = useState<NavSection>('overview');
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Domain Collections
  const [groups, setGroups] = useState<AccountGroup[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [oauthInfo, setOauthInfo] = useState<OAuthProvidersResponse | null>(null);

  const [seeding, setSeeding] = useState(false);
  const [schedulerPrefill, setSchedulerPrefill] = useState<{
    title?: string;
    caption?: string;
    khmerCaption?: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const p = await ensureUserProfile(nextUser);
          setProfile(p);
          const providerData = await fetchOAuthProviders();
          setOauthInfo(providerData);
        } catch (err) {
          console.error('Initialization error:', err);
        }
      } else {
        setProfile(null);
        setGroups([]);
        setAccounts([]);
        setPosts([]);
        setComments([]);
        setNotifications([]);
        setAuditLogs([]);
        setOauthInfo(null);
      }
    });
    return unsub;
  }, []);

  // Scoped Firestore listeners (strictly gated on authReady & uid, bounded with limit(100))
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubGroups = onSnapshot(
      query(collection(db, 'groups'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setGroups(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccountGroup, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'groups')
    );

    const unsubAccounts = onSnapshot(
      query(collection(db, 'socialAccounts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setAccounts(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SocialAccount, 'id'>) }))
            .filter((item) => item.platform === 'tiktok')
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'socialAccounts')
    );

    const unsubPosts = onSnapshot(
      query(collection(db, 'scheduledPosts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setPosts(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduledPost, 'id'>) }))
            .filter((item) => item.platform === 'tiktok')
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'scheduledPosts')
    );

    const unsubComments = onSnapshot(
      query(collection(db, 'comments'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setComments(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) }))
            .filter((item) => item.platform === 'tiktok')
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'comments')
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('ownerId', '==', uid), limit(60)),
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const unsubAudit = onSnapshot(
      query(collection(db, 'auditLogs'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setAuditLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubGroups();
      unsubAccounts();
      unsubPosts();
      unsubComments();
      unsubNotifs();
      unsubAudit();
    };
  }, [authReady, uid]);

  // Listen for OAuth popup postMessage completion
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'NETZ_OAUTH_ERROR') {
        showToast(event.data.error || 'OAuth authorization failed.', 'error');
        return;
      }
      if (event.data?.type === 'NETZ_OAUTH_SUCCESS' && event.data.account) {
        const acc = event.data.account as {
          accountType: string;
          displayName: string;
          handle: string;
          externalId: string;
          groupId: string;
          tokenFingerprint: string;
          tokenExpiresAt: string;
          followersCount: number;
        };
        const normalizedType: AccountType = acc.accountType === 'business' ? 'business' : 'profile';
        try {
          const newId = await createSocialAccount({
            platform: 'tiktok',
            accountType: normalizedType,
            displayName: acc.displayName,
            handle: acc.handle,
            externalId: acc.externalId,
            groupId: acc.groupId,
            connectionMode: 'oauth_live',
            healthStatus: 'healthy',
            tokenFingerprint: acc.tokenFingerprint,
            tokenExpiresAt: acc.tokenExpiresAt,
            followersCount: acc.followersCount,
            publishingAuthorized: true,
          });
          if (uid) {
            await setActiveAccount(uid, newId);
            setProfile((prev) => (prev ? { ...prev, activeAccountId: newId } : prev));
          }
          const refreshedProviders = await fetchOAuthProviders();
          setOauthInfo(refreshedProviders);
          showToast(`Authorized TikTok account ${acc.displayName} (${acc.handle}) via official OAuth.`, 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to save connected TikTok account.', 'error');
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [uid]);

  const activeAccount = useMemo(() => {
    if (accounts.length === 0) return null;
    return accounts.find((a) => a.id === profile?.activeAccountId) || accounts[0];
  }, [accounts, profile?.activeAccountId]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled or failed.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSwitchAccount = async (accountId: string) => {
    if (!uid) return;
    setProfile((prev) => (prev ? { ...prev, activeAccountId: accountId } : prev));
    try {
      await setActiveAccount(uid, accountId);
      const target = accounts.find((a) => a.id === accountId);
      if (target) {
        showToast(`Switched active workspace to ${target.displayName} (${target.handle}).`, 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Switch failed.', 'error');
    }
  };

  const handleSeedSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleWorkspace(user);
      setProfile((prev) => (prev ? { ...prev, seededSample: true } : prev));
      showToast('Loaded 8 TikTok accounts, 3 groups, scheduled posts, and inbox comments.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to seed sample workspace.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading NETZ Social Manager...</div>
      </div>
    );
  }

  // Sign-In Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between">
        <header className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            NETZ SOCIAL MANAGER
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">
            Dedicated TikTok Multi-Account Platform
          </span>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-white text-slate-950 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {signingIn ? 'Signing in...' : 'Sign In with Google'}
          </button>
        </header>

        <main className="max-w-6xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-medium text-sky-400">
              TikTok Command Workspace · Scalable 50+ Account Capacity
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] text-balance">
              Manage every TikTok brand account from one secure dashboard
            </h1>
            <p className="text-base text-slate-400 max-w-xl leading-relaxed">
              Organize 50+ TikTok Business and Creator profiles into business groups, schedule videos and carousels with AI Khmer captions, monitor TikTok OAuth token health, and reply from a centralized comment inbox.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleSignIn}
                className="px-5 py-3 text-sm font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {signingIn ? 'Connecting Google Account...' : 'Launch NETZ Dashboard'}
              </button>
              <span className="text-xs text-slate-400">
                Official TikTok OAuth 2.0 · AES-256-GCM Token Vault · Immutable Audit Trail
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="text-xs font-semibold text-slate-300">Included Modules</div>
            <div className="divide-y divide-slate-800 text-sm">
              {[
                ['TikTok Account Manager & Switching', '50+ scalable Business & Creator profiles'],
                ['Business & Niche Groups', 'Organize client portfolios cleanly'],
                ['TikTok Scheduler & Retry Queue', 'Multi-account publishing with AI Khmer captions'],
                ['Analytics & Comment Inbox', 'Side-by-side TikTok metrics and AI Khmer replies'],
                ['OAuth Health & Security', 'Token expiry alerts, encrypted vault, SQL export'],
              ].map(([title, desc]) => (
                <div key={title} className="py-3 first:pt-0 last:pb-0">
                  <div className="font-medium text-white">{title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{desc}</div>
                </div>
              ))}
            </div>
          </div>
        </main>

        <footer className="max-w-6xl w-full mx-auto px-6 py-6 border-t border-slate-900 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
          <span>NETZ Social Manager · TikTok Edition</span>
          <span>Official TikTok API v2 workflows only · Bulk follow and engagement-farming bots disabled</span>
        </footer>
      </div>
    );
  }

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === section) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Obsidian Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0B1120] text-slate-200 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center border-b border-slate-800/80">
          <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            NETZ SOCIAL MANAGER
          </span>
        </div>

        {/* Active Account Switcher Dropdown inside Sidebar */}
        <div className="p-4 border-b border-slate-800/80">
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Active TikTok Account
            </label>
            {accounts.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSection('accounts');
                  setConnectModalOpen(true);
                }}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-left"
              >
                + Connect First TikTok
              </button>
            ) : (
              <select
                aria-label="Switch active TikTok account"
                value={activeAccount?.id || ''}
                onChange={(e) => handleSwitchAccount(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg bg-slate-900 border border-slate-700 text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.handle} ({acc.displayName})
                  </option>
                ))}
              </select>
            )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'health' && unreadCount > 0 && (
                  <span className="font-mono-num text-[11px] text-amber-400">{unreadCount}</span>
                )}
                {item.id === 'accounts' && accounts.length > 0 && (
                  <span className="font-mono-num text-[11px] text-slate-500">{accounts.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Operator Footer */}
        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-medium text-white truncate">
                {profile?.displayName || user.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#0B1120] text-slate-200 flex flex-col h-full border-r border-slate-800">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="text-sm font-bold text-white">NETZ SOCIAL MANAGER</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium ${
                      section === item.id
                        ? 'bg-sky-500/15 text-sky-300'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="text-xs text-slate-300 inline-flex items-center gap-1.5"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {darkMode ? 'Light' : 'Dark'}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs text-slate-400 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss menu backdrop"
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="h-16 px-4 sm:px-8 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNavMeta.label}
              </h1>
            </div>
            {activeAccount && (
              <div className="hidden md:flex items-center gap-2 pl-4 ml-2 border-l border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 truncate">
                <PlatformMark platform={activeAccount.platform} size={16} />
                <span className="font-mono-num truncate">{activeAccount.handle}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {section === 'accounts' ? (
              <button
                type="button"
                onClick={() => setConnectModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Connect Account
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('scheduler')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Schedule Post
              </button>
            )}
          </div>
        </header>

        {/* Active Module Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              accounts={accounts}
              groups={groups}
              posts={posts}
              comments={comments}
              notifications={notifications}
              activeAccount={activeAccount}
              seeding={seeding}
              canSeed={!profile?.seededSample}
              onSeedSample={handleSeedSample}
              onNavigate={handleNavigate}
              onSwitchAccount={handleSwitchAccount}
              onOpenConnect={() => {
                setSection('accounts');
                setConnectModalOpen(true);
              }}
            />
          )}

          {section === 'accounts' && (
            <AccountsView
              accounts={accounts}
              groups={groups}
              providers={oauthInfo?.providers || []}
              activeAccountId={activeAccount?.id || ''}
              connectModalOpen={connectModalOpen}
              onCloseConnectModal={() => setConnectModalOpen(false)}
              onOpenConnectModal={() => setConnectModalOpen(true)}
              onSwitchAccount={handleSwitchAccount}
              onToast={showToast}
            />
          )}

          {section === 'groups' && (
            <GroupsView groups={groups} accounts={accounts} onToast={showToast} />
          )}

          {section === 'scheduler' && (
            <SchedulerView
              accounts={accounts}
              posts={posts}
              activeAccount={activeAccount}
              prefillDraft={schedulerPrefill}
              onClearPrefill={() => setSchedulerPrefill(null)}
              onToast={showToast}
            />
          )}

          {section === 'khmer_ai' && (
            <KhmerStudioView
              onSendToScheduler={(draft) => {
                setSchedulerPrefill(draft);
                setSection('scheduler');
                showToast('Loaded Khmer caption draft into Post Scheduler.', 'info');
              }}
              onToast={showToast}
            />
          )}

          {section === 'analytics' && <AnalyticsView accounts={accounts} groups={groups} />}

          {section === 'comments' && (
            <CommentsView
              comments={comments}
              activeAccount={activeAccount}
              onToast={showToast}
            />
          )}

          {section === 'health' && (
            <HealthNotificationsView
              accounts={accounts}
              notifications={notifications}
              onToast={showToast}
            />
          )}

          {section === 'security' && (
            <SecurityArchitectureView
              oauthInfo={oauthInfo}
              auditLogs={auditLogs}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg text-xs font-medium shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-red-950 text-red-100 border-red-800'
              : toast.tone === 'success'
                ? 'bg-emerald-950 text-emerald-100 border-emerald-800'
                : 'bg-slate-900 text-slate-100 border-slate-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NetzWorkspace />
    </ErrorBoundary>
  );
}
