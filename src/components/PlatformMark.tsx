import React from 'react';
import type { SocialPlatform } from '../types/netz';

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  tiktok: 'TikTok',
};

export function PlatformMark({
  size = 18,
}: {
  platform?: SocialPlatform;
  size?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#0F172A" />
      <path
        d="M15.8 6.2c.7.9 1.7 1.5 2.9 1.6v2.5c-1.1 0-2.1-.3-2.9-.9v4.5a4.6 4.6 0 1 1-4.6-4.6c.3 0 .6 0 .9.1v2.6a2.1 2.1 0 1 0 1.2 1.9V5.5h2.5v.7Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}
