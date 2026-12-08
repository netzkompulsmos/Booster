import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Sparkles } from 'lucide-react';
import { PlatformMark } from './PlatformMark';
import { generateKhmerCaption } from '../lib/apiClient';
import type { KhmerCaptionResult } from '../types/netz';

interface KhmerStudioViewProps {
  onSendToScheduler: (draft: { title: string; caption: string; khmerCaption: string }) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const TONES = [
  { id: 'engaging', label: 'Engaging & Conversational' },
  { id: 'commercial', label: 'Commercial / Sales Promo' },
  { id: 'viral_short', label: 'Short-Form Viral Hook' },
  { id: 'formal_brand', label: 'Professional Brand Voice' },
  { id: 'friendly_local', label: 'Friendly Local Khmer' },
];

const QUICK_IDEAS = [
  'Weekend coffee buy-1-get-1 promotion in Phnom Penh',
  'Unboxing review of a budget wireless microphone for Khmer creators',
  'Khmer New Year travel guide to Siem Reap temples and local food',
];

export function KhmerStudioView({ onSendToScheduler, onToast }: KhmerStudioViewProps) {
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('engaging');
  const [targetAudience, setTargetAudience] = useState('Cambodian TikTok viewers and online shoppers');
  const [bilingual, setBilingual] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<KhmerCaptionResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onToast('Describe your TikTok video topic or product first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const data = await generateKhmerCaption({
        topic: topic.trim(),
        tone,
        bilingual,
        targetAudience: targetAudience.trim(),
      });
      setResult(data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to generate Khmer caption.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fullKhmerOutput = result
    ? `${result.khmerCaption}\n\n${result.ctaKhmer}\n\n${result.hashtags.join(' ')}`
    : '';

  const handleCopy = async () => {
    if (!fullKhmerOutput) return;
    try {
      await navigator.clipboard.writeText(fullKhmerOutput);
      setCopied(true);
      onToast('Copied Khmer caption to clipboard.', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Clipboard permission denied.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Input Controls */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 h-fit"
      >
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              AI Khmer TikTok Caption Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Generate natural Unicode Khmer (ភាសាខ្មែរ) hooks, captions, CTAs, and hashtags tailored for TikTok videos and photo carousels
            </p>
          </div>
          <PlatformMark size={20} />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Product, Video Idea, or Announcement (English or Khmer)
          </label>
          <textarea
            rows={4}
            maxLength={600}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Describe what your video or post is about..."
            className="w-full px-3 py-2.5 text-sm font-khmer rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <div className="mt-2 space-y-1">
            <span className="text-[11px] text-slate-400">Sample prompts:</span>
            <div className="flex flex-col gap-1">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setTopic(idea)}
                  className="text-left text-[11px] text-sky-600 dark:text-sky-400 hover:underline truncate"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tone &amp; Style
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            >
              {TONES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Audience
            </label>
            <input
              type="text"
              maxLength={120}
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={bilingual}
            onChange={(e) => setBilingual(e.target.checked)}
            className="rounded border-slate-300 text-sky-600"
          />
          Include bilingual English companion caption
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? 'Generating Khmer Copy...' : 'Generate Khmer Caption'}
        </button>
      </form>

      {/* Right Structured Output */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        {!result ? (
          <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-6">
            <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-700" />
            <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ready for Khmer Copywriting
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              Enter a campaign idea in English or Khmer to produce authentic Unicode Khmer captions, opening hooks, calls-to-action, and hashtags ready for one-click scheduling.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PlatformMark size={20} />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  TikTok Khmer Draft
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Khmer'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToScheduler({
                      title: topic.slice(0, 120),
                      caption: result.englishTranslation,
                      khmerCaption: fullKhmerOutput,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  Send to Scheduler
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Opening Hook (ឃ្លាទាក់ទាញ)
              </div>
              <p className="text-base font-khmer font-semibold text-slate-900 dark:text-slate-100">
                {result.hookLine}
              </p>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Full Khmer Caption
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-sm font-khmer text-slate-900 dark:text-slate-100 whitespace-pre-line">
                {result.khmerCaption}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Call to Action (Khmer)
                </div>
                <p className="text-sm font-khmer text-slate-800 dark:text-slate-200">
                  {result.ctaKhmer}
                </p>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  English Companion
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {result.englishTranslation}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Recommended Hashtags
              </div>
              <p className="text-xs font-khmer text-sky-700 dark:text-sky-400">
                {result.hashtags.join(' · ')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                Publishing Tip: {result.platformTip}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
