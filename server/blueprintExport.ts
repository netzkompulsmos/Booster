import type { Express, Response } from 'express';
import { requireFirebaseAuth, type AuthenticatedRequest } from './auth.ts';

const MYSQL_SCHEMA_SQL = `-- NETZ SOCIAL MANAGER — TikTok Multi-Account Schema (50+ Unlimited Capacity)
-- Compatible with MySQL 8.0+ / Laravel 12 Migrations

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uid VARCHAR(128) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  role ENUM('admin', 'manager', 'editor') NOT NULL DEFAULT 'manager',
  active_account_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE account_groups (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  category VARCHAR(60) NOT NULL,
  color VARCHAR(24) NOT NULL DEFAULT '#0F172A',
  description VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_groups_owner (owner_id),
  CONSTRAINT fk_groups_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE tiktok_accounts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  group_id BIGINT UNSIGNED NULL,
  platform ENUM('tiktok') NOT NULL DEFAULT 'tiktok',
  account_type ENUM('profile', 'business') NOT NULL DEFAULT 'business',
  external_open_id VARCHAR(128) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  handle VARCHAR(80) NOT NULL,
  health_status ENUM('healthy', 'expiring', 'error', 'disconnected') NOT NULL DEFAULT 'healthy',
  publishing_authorized TINYINT(1) NOT NULL DEFAULT 0,
  followers_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  views_30d BIGINT UNSIGNED NOT NULL DEFAULT 0,
  likes_30d BIGINT UNSIGNED NOT NULL DEFAULT 0,
  engagement_rate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  api_quota_used TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_sync_at TIMESTAMP NULL,
  last_error VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tiktok_open_id (owner_id, external_open_id),
  INDEX idx_accounts_owner_group (owner_id, group_id),
  CONSTRAINT fk_accounts_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_accounts_group FOREIGN KEY (group_id) REFERENCES account_groups(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE oauth_tokens_encrypted (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tiktok_account_id BIGINT UNSIGNED NOT NULL UNIQUE,
  token_fingerprint VARCHAR(128) NOT NULL,
  access_token_ciphertext VARBINARY(2048) NOT NULL,
  refresh_token_ciphertext VARBINARY(2048) NULL,
  iv VARBINARY(16) NOT NULL,
  auth_tag VARBINARY(16) NOT NULL,
  key_version VARCHAR(32) NOT NULL,
  scopes TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  rotated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tokens_account FOREIGN KEY (tiktok_account_id) REFERENCES tiktok_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE scheduled_posts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  tiktok_account_id BIGINT UNSIGNED NOT NULL,
  platform ENUM('tiktok') NOT NULL DEFAULT 'tiktok',
  title VARCHAR(160) NOT NULL,
  caption TEXT NOT NULL,
  khmer_caption TEXT NULL,
  media_type ENUM('video', 'image', 'carousel') NOT NULL DEFAULT 'video',
  media_url VARCHAR(500) NOT NULL DEFAULT '',
  scheduled_for TIMESTAMP NOT NULL,
  status ENUM('draft', 'scheduled', 'queued', 'published', 'failed') NOT NULL DEFAULT 'scheduled',
  retry_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  error_message VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_posts_schedule (status, scheduled_for),
  INDEX idx_posts_owner (owner_id),
  CONSTRAINT fk_posts_account FOREIGN KEY (tiktok_account_id) REFERENCES tiktok_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  tiktok_account_id BIGINT UNSIGNED NOT NULL,
  platform ENUM('tiktok') NOT NULL DEFAULT 'tiktok',
  external_comment_id VARCHAR(128) NOT NULL,
  post_title VARCHAR(160) NOT NULL,
  author_name VARCHAR(80) NOT NULL,
  author_handle VARCHAR(80) NOT NULL,
  body TEXT NOT NULL,
  sentiment ENUM('positive', 'neutral', 'question', 'urgent') NOT NULL DEFAULT 'neutral',
  status ENUM('open', 'replied', 'hidden') NOT NULL DEFAULT 'open',
  reply_text TEXT NULL,
  replied_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comments_inbox (owner_id, status),
  CONSTRAINT fk_comments_account FOREIGN KEY (tiktok_account_id) REFERENCES tiktok_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  tiktok_account_id BIGINT UNSIGNED NULL,
  type ENUM('publish_success', 'publish_error', 'oauth_expiry', 'api_rate_limit', 'security') NOT NULL,
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  title VARCHAR(140) NOT NULL,
  message VARCHAR(500) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_owner_read (owner_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  actor_email VARCHAR(254) NOT NULL,
  action VARCHAR(80) NOT NULL,
  resource_type VARCHAR(40) NOT NULL,
  resource_id VARCHAR(128) NOT NULL,
  details VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_owner_time (owner_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export function registerArchitectureExportRoutes(app: Express): void {
  app.get('/api/architecture/mysql-schema', requireFirebaseAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="netz_tiktok_manager_schema.sql"');
    res.send(MYSQL_SCHEMA_SQL);
  });

  app.get('/api/architecture/blueprint', requireFirebaseAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      name: 'NETZ SOCIAL MANAGER — TikTok Edition',
      platform: 'TikTok API v2 (Display API & Content Posting API)',
      capacityModel: 'Scalable / Unlimited (50+ TikTok accounts indexed per workspace)',
      modules: [
        'TikTok Account Manager (Switching & Grouping)',
        'TikTok Video & Carousel Post Scheduler + Retry Queue',
        'AI Khmer TikTok Caption & Reply Studio',
        'TikTok Account & Group Analytics Comparison',
        'Centralized TikTok Comment Inbox',
        'TikTok OAuth Token Health & Expiry Monitor',
        'Notifications & Immutable Security Audit Logs',
      ],
      compliancePolicy: {
        authorized: [
          'Multi-account TikTok OAuth 2.0 connection & workspace switching',
          'Business/niche TikTok account grouping',
          'Authorized TikTok video scheduling & retry queue',
          'Official TikTok API analytics & comment management',
        ],
        prohibited: [
          'Automated bulk following / unfollowing bots',
          'Auto-like, auto-share, or auto-favorite engagement farming',
        ],
      },
    });
  });
}
