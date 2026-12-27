import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { MysqlClient } from '../db/pool.js';
import type { AnalyticsPlatform, DeviceCategory } from './visitorTrackingService.js';
import { getIstDateString, getIstHour, toMysqlUtcDatetime } from '../utils/istTime.js';

export interface SessionUpsertInput {
  sessionId: string;
  visitorId: string;
  platform: AnalyticsPlatform;
  installId?: string | null;
  appVersion?: string | null;
  routePath: string;
  pageName: string;
  referrerDomain: string;
  trafficSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  deviceCategory: DeviceCategory;
  osCategory: string;
  browserCategory: string;
  countryCode: string;
  stateName: string;
  cityName: string;
  isReturning: boolean;
  isOnline: boolean;
  now: Date;
}

export class SessionManagementService {
  constructor(private readonly db: MysqlClient) {}

  async upsertSession(
    conn: PoolConnection,
    input: SessionUpsertInput
  ): Promise<{ isNewSession: boolean }> {
    const utcNow = toMysqlUtcDatetime(input.now);
    const dateIst = getIstDateString(input.now);
    const hourIst = getIstHour(input.now);

    const [existing] = await conn.query<RowDataPacket[]>(
      'SELECT session_id, started_at, duration_seconds FROM analytics_sessions WHERE session_id = ? LIMIT 1',
      [input.sessionId]
    );

    const isNewSession = !existing[0];

    if (isNewSession) {
      await conn.execute(
        `INSERT INTO analytics_sessions
           (session_id, visitor_id, platform, install_id, app_version,
            landing_path, landing_page_name, current_path, current_page_name,
            referrer_domain, traffic_source, utm_source, utm_medium, utm_campaign,
            device_category, os_category, browser_category,
            country_code, state_name, city_name,
            is_returning, is_online, page_views_count, events_count, duration_seconds,
            started_at, last_heartbeat_at, ended_at, started_date_ist, started_hour_ist)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?)`,
        [
          input.sessionId,
          input.visitorId,
          input.platform,
          input.installId ?? null,
          input.appVersion ?? null,
          input.routePath.slice(0, 255) || '/',
          input.pageName.slice(0, 120) || 'Home',
          input.routePath.slice(0, 255) || '/',
          input.pageName.slice(0, 120) || 'Home',
          input.referrerDomain.slice(0, 160),
          input.trafficSource.slice(0, 48) || 'DIRECT',
          input.utmSource.slice(0, 80),
          input.utmMedium.slice(0, 80),
          input.utmCampaign.slice(0, 120),
          input.deviceCategory,
          input.osCategory.slice(0, 48) || 'Unknown',
          input.browserCategory.slice(0, 48) || 'Unknown',
          input.countryCode,
          input.stateName,
          input.cityName,
          input.isReturning ? 1 : 0,
          input.isOnline ? 1 : 0,
          utcNow,
          utcNow,
          input.isOnline ? null : utcNow,
          dateIst,
          hourIst,
        ]
      );

      // Rollup new session into daily/hourly/device/geo summaries atomically
      await conn.execute(
        `INSERT INTO analytics_daily_summary
           (summary_date_ist, platform, unique_visitors, new_visitors, returning_visitors, total_sessions)
         VALUES (?, ?, 1, ?, ?, 1)
         ON DUPLICATE KEY UPDATE
           total_sessions = total_sessions + 1,
           unique_visitors = unique_visitors + 1,
           new_visitors = new_visitors + VALUES(new_visitors),
           returning_visitors = returning_visitors + VALUES(returning_visitors)`,
        [dateIst, input.platform, input.isReturning ? 0 : 1, input.isReturning ? 1 : 0]
      );

      await conn.execute(
        `INSERT INTO analytics_hourly_summary
           (summary_date_ist, hour_ist, platform, unique_visitors, total_sessions)
         VALUES (?, ?, ?, 1, 1)
         ON DUPLICATE KEY UPDATE
           total_sessions = total_sessions + 1,
           unique_visitors = unique_visitors + 1`,
        [dateIst, hourIst, input.platform]
      );

      await conn.execute(
        `INSERT INTO analytics_devices
           (summary_date_ist, platform, device_category, os_category, browser_category, sessions_count)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE sessions_count = sessions_count + 1`,
        [
          dateIst,
          input.platform,
          input.deviceCategory,
          input.osCategory.slice(0, 48) || 'Unknown',
          input.browserCategory.slice(0, 48) || 'Unknown',
        ]
      );

      await conn.execute(
        `INSERT INTO analytics_geo_summary
           (summary_date_ist, platform, country_code, state_name, city_name, sessions_count)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE sessions_count = sessions_count + 1`,
        [
          dateIst,
          input.platform,
          input.countryCode || 'UNKNOWN',
          input.stateName || 'Unknown',
          input.cityName || 'Unknown',
        ]
      );

      await conn.execute(
        'UPDATE analytics_visitors SET total_sessions = total_sessions + 1 WHERE visitor_id = ?',
        [input.visitorId]
      );
    } else {
      const startedMs = Date.parse(String(existing[0].started_at).replace(' ', 'T') + 'Z');
      const prevDur = Number(existing[0].duration_seconds ?? 0);
      const nextDur = Number.isNaN(startedMs)
        ? prevDur
        : Math.max(prevDur, Math.min(86400, Math.round((input.now.getTime() - startedMs) / 1000)));
      const deltaDur = Math.max(0, nextDur - prevDur);

      await conn.execute(
        `UPDATE analytics_sessions
         SET current_path = ?,
             current_page_name = ?,
             last_heartbeat_at = ?,
             is_online = ?,
             ended_at = ?,
             duration_seconds = ?,
             app_version = COALESCE(?, app_version)
         WHERE session_id = ?`,
        [
          input.routePath.slice(0, 255) || '/',
          input.pageName.slice(0, 120) || 'Home',
          utcNow,
          input.isOnline ? 1 : 0,
          input.isOnline ? null : utcNow,
          nextDur,
          input.appVersion ?? null,
          input.sessionId,
        ]
      );

      if (deltaDur > 0) {
        await conn.execute(
          `UPDATE analytics_daily_summary
           SET total_duration_seconds = total_duration_seconds + ?
           WHERE summary_date_ist = ? AND platform = ?`,
          [deltaDur, dateIst, input.platform]
        );
      }
    }

    return { isNewSession };
  }

  /**
   * Marks stale sessions offline once they exceed onlineThresholdSeconds or sessionTimeoutMinutes.
   */
  async expireStaleSessions(onlineThresholdSeconds: number, sessionTimeoutMinutes: number): Promise<number> {
    const cutoffOnline = toMysqlUtcDatetime(new Date(Date.now() - onlineThresholdSeconds * 1000));
    const cutoffInactive = toMysqlUtcDatetime(new Date(Date.now() - sessionTimeoutMinutes * 60_000));

    const res1 = await this.db.execute(
      `UPDATE analytics_sessions
       SET is_online = 0
       WHERE is_online = 1 AND last_heartbeat_at < ?`,
      [cutoffOnline]
    );
    await this.db.execute(
      `UPDATE analytics_sessions
       SET is_online = 0, ended_at = COALESCE(ended_at, last_heartbeat_at)
       WHERE ended_at IS NULL AND last_heartbeat_at < ?`,
      [cutoffInactive]
    );
    return res1.affectedRows;
  }
}
