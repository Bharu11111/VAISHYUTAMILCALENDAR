import type { RowDataPacket } from 'mysql2/promise';
import type { MysqlClient } from '../db/pool.js';
import type { AnalyticsAdminContext } from '../middleware/adminAuth.js';

export interface AnalyticsSettingsRecord {
  websiteTrackingEnabled: boolean;
  androidTrackingEnabled: boolean;
  heartbeatIntervalSeconds: number;
  onlineThresholdSeconds: number;
  adminRefreshSeconds: number;
  sessionTimeoutMinutes: number;
  dataRetentionDays: number;
  excludeAdminTraffic: boolean;
  excludeStaffTraffic: boolean;
  botFilteringEnabled: boolean;
  locationTrackingEnabled: boolean;
  respectConsentMode: boolean;
  anonymizeIpEnabled: boolean;
  ga4OptionalEnabled: boolean;
  ga4MeasurementId: string;
  updatedByStaffName: string | null;
  updatedAt: string | null;
}

export interface ExcludedIpRecord {
  id: number;
  ipOrCidr: string;
  label: string;
  exclusionType: 'ADMIN' | 'STAFF' | 'OFFICE' | 'BOT' | 'CUSTOM';
  isActive: boolean;
  createdAt: string;
}

const DEFAULT_SETTINGS: AnalyticsSettingsRecord = {
  websiteTrackingEnabled: true,
  androidTrackingEnabled: true,
  heartbeatIntervalSeconds: 30,
  onlineThresholdSeconds: 90,
  adminRefreshSeconds: 10,
  sessionTimeoutMinutes: 30,
  dataRetentionDays: 180,
  excludeAdminTraffic: true,
  excludeStaffTraffic: true,
  botFilteringEnabled: true,
  locationTrackingEnabled: true,
  respectConsentMode: true,
  anonymizeIpEnabled: true,
  ga4OptionalEnabled: false,
  ga4MeasurementId: '',
  updatedByStaffName: null,
  updatedAt: null,
};

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|mediapartners|facebookexternalhit|bingpreview|headlesschrome|lighthouse|pingdom|uptimerobot|curl\/|wget\/|python-requests|scrapy/i;

export class AnalyticsConfigService {
  private cachedSettings: { value: AnalyticsSettingsRecord; expiresAt: number } | null = null;
  private cachedExcludedIps: { value: Set<string>; expiresAt: number } | null = null;

  constructor(private readonly db: MysqlClient) {}

  invalidateCache() {
    this.cachedSettings = null;
    this.cachedExcludedIps = null;
  }

  async getSettings(forceFresh = false): Promise<AnalyticsSettingsRecord> {
    if (!forceFresh && this.cachedSettings && this.cachedSettings.expiresAt > Date.now()) {
      return this.cachedSettings.value;
    }
    const rows = await this.db.query<RowDataPacket[]>('SELECT * FROM analytics_settings WHERE id = 1 LIMIT 1');
    const r = rows[0];
    const mapped: AnalyticsSettingsRecord = r
      ? {
          websiteTrackingEnabled: Boolean(r.website_tracking_enabled),
          androidTrackingEnabled: Boolean(r.android_tracking_enabled),
          heartbeatIntervalSeconds: Number(r.heartbeat_interval_seconds ?? 30),
          onlineThresholdSeconds: Number(r.online_threshold_seconds ?? 90),
          adminRefreshSeconds: Number(r.admin_refresh_seconds ?? 10),
          sessionTimeoutMinutes: Number(r.session_timeout_minutes ?? 30),
          dataRetentionDays: Number(r.data_retention_days ?? 180),
          excludeAdminTraffic: Boolean(r.exclude_admin_traffic),
          excludeStaffTraffic: Boolean(r.exclude_staff_traffic),
          botFilteringEnabled: Boolean(r.bot_filtering_enabled),
          locationTrackingEnabled: Boolean(r.location_tracking_enabled),
          respectConsentMode: Boolean(r.respect_consent_mode),
          anonymizeIpEnabled: Boolean(r.anonymize_ip_enabled),
          ga4OptionalEnabled: Boolean(r.ga4_optional_enabled),
          ga4MeasurementId: String(r.ga4_measurement_id ?? ''),
          updatedByStaffName: r.updated_by_staff_name ? String(r.updated_by_staff_name) : null,
          updatedAt: r.updated_at ? String(r.updated_at) : null,
        }
      : { ...DEFAULT_SETTINGS };

    this.cachedSettings = { value: mapped, expiresAt: Date.now() + 15_000 };
    return mapped;
  }

  async updateSettings(
    patch: Partial<AnalyticsSettingsRecord>,
    actor: AnalyticsAdminContext
  ): Promise<AnalyticsSettingsRecord> {
    const cur = await this.getSettings(true);
    const next: AnalyticsSettingsRecord = {
      ...cur,
      ...patch,
    };

    await this.db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE analytics_settings
         SET website_tracking_enabled = ?,
             android_tracking_enabled = ?,
             heartbeat_interval_seconds = ?,
             online_threshold_seconds = ?,
             admin_refresh_seconds = ?,
             session_timeout_minutes = ?,
             data_retention_days = ?,
             exclude_admin_traffic = ?,
             exclude_staff_traffic = ?,
             bot_filtering_enabled = ?,
             location_tracking_enabled = ?,
             respect_consent_mode = ?,
             anonymize_ip_enabled = ?,
             ga4_optional_enabled = ?,
             ga4_measurement_id = ?,
             updated_by_staff_id = ?,
             updated_by_staff_name = ?
         WHERE id = 1`,
        [
          next.websiteTrackingEnabled ? 1 : 0,
          next.androidTrackingEnabled ? 1 : 0,
          next.heartbeatIntervalSeconds,
          next.onlineThresholdSeconds,
          next.adminRefreshSeconds,
          next.sessionTimeoutMinutes,
          next.dataRetentionDays,
          next.excludeAdminTraffic ? 1 : 0,
          next.excludeStaffTraffic ? 1 : 0,
          next.botFilteringEnabled ? 1 : 0,
          next.locationTrackingEnabled ? 1 : 0,
          next.respectConsentMode ? 1 : 0,
          next.anonymizeIpEnabled ? 1 : 0,
          next.ga4OptionalEnabled ? 1 : 0,
          next.ga4MeasurementId.trim(),
          actor.staffId,
          actor.name,
        ]
      );

      await conn.execute(
        `INSERT INTO analytics_config_audit_logs (actor_staff_id, actor_name, actor_role, action, summary, metadata_json)
         VALUES (?, ?, ?, 'UPDATE_ANALYTICS_SETTINGS', ?, ?)`,
        [
          actor.staffId,
          actor.name,
          actor.roleName,
          `Updated analytics configuration (web=${next.websiteTrackingEnabled}, android=${next.androidTrackingEnabled}, retention=${next.dataRetentionDays}d)`,
          JSON.stringify(patch),
        ]
      );
    });

    this.invalidateCache();
    return this.getSettings(true);
  }

  async listExcludedIps(): Promise<ExcludedIpRecord[]> {
    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT id, ip_or_cidr, label, exclusion_type, is_active, created_at
       FROM analytics_excluded_ips ORDER BY created_at DESC`
    );
    return rows.map((r) => ({
      id: Number(r.id),
      ipOrCidr: String(r.ip_or_cidr),
      label: String(r.label ?? ''),
      exclusionType: String(r.exclusion_type ?? 'ADMIN') as ExcludedIpRecord['exclusionType'],
      isActive: Boolean(r.is_active),
      createdAt: String(r.created_at),
    }));
  }

  async addExcludedIp(
    ipOrCidr: string,
    label: string,
    exclusionType: ExcludedIpRecord['exclusionType'],
    actor: AnalyticsAdminContext
  ): Promise<ExcludedIpRecord> {
    const clean = ipOrCidr.trim();
    const res = await this.db.execute(
      `INSERT INTO analytics_excluded_ips (ip_or_cidr, label, exclusion_type, is_active, created_by_staff_id)
       VALUES (?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE label = VALUES(label), exclusion_type = VALUES(exclusion_type), is_active = 1`,
      [clean, label.trim(), exclusionType, actor.staffId]
    );
    await this.db.execute(
      `INSERT INTO analytics_config_audit_logs (actor_staff_id, actor_name, actor_role, action, summary)
       VALUES (?, ?, ?, 'ADD_EXCLUDED_IP', ?)`,
      [actor.staffId, actor.name, actor.roleName, `Added excluded IP ${clean} (${exclusionType})`]
    );
    this.invalidateCache();
    const rows = await this.db.query<RowDataPacket[]>(
      'SELECT * FROM analytics_excluded_ips WHERE ip_or_cidr = ? LIMIT 1',
      [clean]
    );
    const r = rows[0];
    return {
      id: Number(r?.id ?? res.insertId),
      ipOrCidr: clean,
      label: String(r?.label ?? label),
      exclusionType: String(r?.exclusion_type ?? exclusionType) as ExcludedIpRecord['exclusionType'],
      isActive: true,
      createdAt: String(r?.created_at ?? new Date().toISOString()),
    };
  }

  async removeExcludedIp(id: number, actor: AnalyticsAdminContext): Promise<boolean> {
    const res = await this.db.execute('DELETE FROM analytics_excluded_ips WHERE id = ?', [id]);
    if (res.affectedRows > 0) {
      await this.db.execute(
        `INSERT INTO analytics_config_audit_logs (actor_staff_id, actor_name, actor_role, action, summary)
         VALUES (?, ?, ?, 'REMOVE_EXCLUDED_IP', ?)`,
        [actor.staffId, actor.name, actor.roleName, `Removed excluded IP record #${id}`]
      );
      this.invalidateCache();
      return true;
    }
    return false;
  }

  async listAuditLogs(limit = 50): Promise<RowDataPacket[]> {
    return this.db.query<RowDataPacket[]>(
      `SELECT id, actor_staff_id, actor_name, actor_role, action, summary, metadata_json, created_at
       FROM analytics_config_audit_logs ORDER BY created_at DESC LIMIT ?`,
      [Math.min(Math.max(limit, 1), 200)]
    );
  }

  async isIpExcluded(clientIp: string): Promise<boolean> {
    if (!clientIp) return false;
    if (!this.cachedExcludedIps || this.cachedExcludedIps.expiresAt <= Date.now()) {
      const rows = await this.db.query<RowDataPacket[]>(
        'SELECT ip_or_cidr FROM analytics_excluded_ips WHERE is_active = 1'
      );
      this.cachedExcludedIps = {
        value: new Set(rows.map((r) => String(r.ip_or_cidr).trim())),
        expiresAt: Date.now() + 20_000,
      };
    }
    const normalized = clientIp.replace(/^::ffff:/, '').trim();
    if (this.cachedExcludedIps.value.has(normalized)) return true;
    for (const rule of this.cachedExcludedIps.value) {
      if (rule.endsWith('*') && normalized.startsWith(rule.slice(0, -1))) return true;
    }
    return false;
  }

  isBotUserAgent(userAgent: string): boolean {
    if (!userAgent) return false;
    return BOT_UA_PATTERN.test(userAgent);
  }
}
