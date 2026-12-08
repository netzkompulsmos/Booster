import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import { PlatformMark } from './PlatformMark';
import { downloadArchitectureBlueprint, downloadMysqlSchema } from '../lib/apiClient';
import type { AuditLog, OAuthProvidersResponse } from '../types/netz';

interface SecurityArchitectureViewProps {
  oauthInfo: OAuthProvidersResponse | null;
  auditLogs: AuditLog[];
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const COMPLIANCE_MATRIX = [
  { feature: 'Add & manage 50+ TikTok accounts', status: 'Authorized', detail: 'Scalable Firestore & exportable MySQL schema with no hard cap' },
  { feature: 'Group accounts by business or niche', status: 'Authorized', detail: 'Relational group assignment with aggregate TikTok analytics' },
  { feature: 'Instant account switching', status: 'Authorized', detail: 'Persisted active TikTok workspace context across modules' },
  { feature: 'Schedule TikTok videos & carousels', status: 'Authorized (API-gated)', detail: 'Requires approved TikTok Content Posting API v2 scopes (video.publish)' },
  { feature: 'View likes, followers & video analytics', status: 'Authorized (API-dependent)', detail: 'Official TikTok API v2 insights where granted by authorized scopes' },
  { feature: 'Centralized TikTok comment inbox & replies', status: 'Authorized (API-dependent)', detail: 'Official comment management endpoints + AI Khmer reply drafting' },
  { feature: 'Automated bulk following bots', status: 'Prohibited', detail: 'Blocked by design to comply with TikTok Developer Terms of Service' },
  { feature: 'Auto-like / auto-share engagement farming', status: 'Prohibited', detail: 'Blocked by design to prevent TikTok account suspension and API revocation' },
];

export function SecurityArchitectureView({
  oauthInfo,
  auditLogs,
  onToast,
}: SecurityArchitectureViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyUrl = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      onToast('Copied OAuth callback URL.', 'success');
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      onToast('Unable to copy URL.', 'error');
    }
  };

  const handleDownloadSql = async () => {
    try {
      await downloadMysqlSchema();
      onToast('Downloaded MySQL 8.0 DDL schema (netz_tiktok_manager_schema.sql).', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleDownloadJson = async () => {
    try {
      await downloadArchitectureBlueprint();
      onToast('Downloaded architecture blueprint JSON.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Row: Token Vault + Exportable Package */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold">Encrypted OAuth Token Vault</h2>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Raw OAuth access and refresh tokens remain exclusively on the backend encrypted with authenticated AES-256-GCM. Only non-secret token fingerprints and expiry timestamps sync to the workspace database.
          </p>
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Cipher</div>
              <div className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {oauthInfo?.vault.encryptionAlgorithm || 'AES-256-GCM'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Key Source</div>
              <div className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {oauthInfo?.vault.keySource === 'environment_secret' ? 'Env Secret' : 'Runtime Key'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Active Vault Entries</div>
              <div className="mt-1 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {oauthInfo?.vault.activeEncryptedTokens ?? 0}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-semibold">Architecture &amp; SQL Schema Export</h2>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Export the unlimited-account TikTok relational MySQL 8.0 DDL schema (Laravel 12 / Vue 3 / Redis reference blueprint) alongside the live Firestore Enterprise workspace.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadSql}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export MySQL Schema (.sql)
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Blueprint (.json)
            </button>
          </div>
        </div>
      </div>

      {/* Official OAuth Provider Configuration & Callback URLs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Official TikTok OAuth 2.0 Configuration &amp; Callback URI
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Register this exact redirect URI in the TikTok for Developers console and configure TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Settings &gt; Secrets
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(oauthInfo?.providers || []).map((p) => (
            <div key={p.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <PlatformMark platform={p.id} size={22} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{p.name}</span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span
                      className={`text-xs font-medium ${
                        p.configured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {p.configured ? 'Credentials Active' : `Requires ${p.requiredEnvVars.join(' & ')}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {p.apiRestrictionNote}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <code className="font-mono-num text-[11px] bg-slate-100 dark:bg-slate-950 px-2 py-1 rounded text-slate-800 dark:text-slate-200 break-all">
                      {p.callbackUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(p.callbackUrl, p.id)}
                      className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      {copiedKey === p.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === p.id ? 'Copied' : 'Copy URI'}
                    </button>
                  </div>
                </div>
              </div>
              <a
                href={p.developerPortal}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start lg:self-center"
              >
                Developer Portal
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      </div>

      {/* Automation Compliance Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            API Compliance &amp; Automation Policy
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Distinction between official multi-account management and prohibited engagement farming
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                <th className="py-3 px-5">Capability</th>
                <th className="py-3 px-4">Policy Status</th>
                <th className="py-3 px-5">Implementation Guardrail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {COMPLIANCE_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                    {row.feature}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    <span
                      className={
                        row.status === 'Prohibited'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-slate-600 dark:text-slate-400">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Security Audit Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Immutable Security Audit Log
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Append-only activity ledger protected by Firestore Security Rules
          </p>
        </div>
        {auditLogs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                  <th className="py-2.5 px-5">Action</th>
                  <th className="py-2.5 px-4">Operator</th>
                  <th className="py-2.5 px-4">Resource</th>
                  <th className="py-2.5 px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-5 font-mono-num font-medium text-slate-900 dark:text-slate-100">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      {log.actorEmail}
                    </td>
                    <td className="py-2.5 px-4 font-mono-num text-slate-500 dark:text-slate-400">
                      {log.resourceType}
                    </td>
                    <td className="py-2.5 px-5 text-slate-700 dark:text-slate-300">
                      {log.details}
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
