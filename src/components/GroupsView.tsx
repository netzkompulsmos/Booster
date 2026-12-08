import React, { useState } from 'react';
import { FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { PlatformMark, formatCompactNumber } from './PlatformMark';
import {
  createAccountGroup,
  deleteAccountGroup,
  updateAccountGroup,
} from '../lib/netzService';
import type { AccountGroup, SocialAccount } from '../types/netz';

interface GroupsViewProps {
  groups: AccountGroup[];
  accounts: SocialAccount[];
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const GROUP_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1', '#E11D48', '#0F172A'];

export function GroupsView({ groups, accounts, onToast }: GroupsViewProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('E-Commerce & Retail');
  const [color, setColor] = useState(GROUP_COLORS[0]);
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setName('');
    setCategory('E-Commerce & Retail');
    setColor(GROUP_COLORS[0]);
    setDescription('');
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateAccountGroup(editingId, { name, category, color, description });
        onToast(`Updated group "${name.trim()}".`, 'success');
      } else {
        await createAccountGroup({ name, category, color, description });
        onToast(`Created group "${name.trim()}".`, 'success');
      }
      resetForm();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save group.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (group: AccountGroup) => {
    setEditingId(group.id);
    setName(group.name);
    setCategory(group.category);
    setColor(group.color);
    setDescription(group.description);
  };

  const handleDelete = async (group: AccountGroup) => {
    const members = accounts.filter((a) => a.groupId === group.id);
    try {
      await deleteAccountGroup(group.id, members);
      if (editingId === group.id) resetForm();
      onToast(`Deleted group "${group.name}".`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete group.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Create / Edit Group Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-fit">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <FolderPlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {editingId ? 'Edit Account Group' : 'Create Account Group'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Group Name
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Phnom Penh Retail Brands"
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Business / Niche Category
            </label>
            <input
              type="text"
              maxLength={60}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. E-Commerce, F&B, Media Agency"
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Identifier Swatch
            </label>
            <div className="flex items-center gap-2">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Select color ${c}`}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-md transition-transform ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the client, niche, or publishing cadence..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Group'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Groups Directory */}
      <div className="lg:col-span-2 space-y-4">
        {groups.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No account groups yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Group your 50+ TikTok accounts by client, product line, or regional niche to manage scheduling and analytics cleanly.
            </p>
          </div>
        ) : (
          groups.map((group) => {
            const members = accounts.filter((a) => a.groupId === group.id);
            const totalFollowers = members.reduce((s, a) => s + a.followersCount, 0);
            const avgEng =
              members.length > 0
                ? members.reduce((s, a) => s + a.engagementRate, 0) / members.length
                : 0;
            const issues = members.filter((a) => a.healthStatus !== 'healthy').length;

            return (
              <div
                key={group.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span
                      className="w-3 h-3 rounded-xs mt-1.5 shrink-0"
                      style={{ backgroundColor: group.color }}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {group.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {group.category}
                        {group.description ? ` · ${group.description}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(group)}
                      aria-label={`Edit ${group.name}`}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(group)}
                      aria-label={`Delete ${group.name}`}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Group KPI Row */}
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Assigned Accounts</div>
                    <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
                      {members.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Combined Followers</div>
                    <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
                      {formatCompactNumber(totalFollowers)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Avg. Engagement</div>
                    <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
                      {avgEng.toFixed(1)}%{' '}
                      {issues > 0 && (
                        <span className="text-xs font-normal text-amber-600 dark:text-amber-400">
                          · {issues} alert
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Assigned Accounts List */}
                {members.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                    {members.map((acc) => (
                      <div key={acc.id} className="inline-flex items-center gap-1.5">
                        <PlatformMark platform={acc.platform} size={15} />
                        <span className="font-mono-num">{acc.handle}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
