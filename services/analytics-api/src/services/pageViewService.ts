import crypto from 'node:crypto';
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import type { AnalyticsPlatform, DeviceCategory } from './visitorTrackingService.js';
import { getIstDateString, getIstHour, toMysqlUtcDatetime } from '../utils/istTime.js';

export interface PageViewInput {
  eventId?: string;
  sessionId: string;
  visitorId: string;
  platform: AnalyticsPlatform;
  routePath: string;
  pageName: string;
  referrerDomain: string;
  trafficSource: string;
  deviceCategory: DeviceCategory;
  osCategory: string;
  browserCategory: string;
  countryCode: string;
  stateName: string;
  cityName: string;
  isLanding: boolean;
  isReturning: boolean;
  now: Date;
}

export class PageViewService {
  /**
   * Inserts a page view idempotently. Duplicate `eventId` (or rapid identical route
   * within the same 2-second bucket) is safely ignored via `UNIQUE(dedup_key)`.
   */
  async recordPageView(
    conn: PoolConnection,
    input: PageViewInput
  ): Promise<{ recorded: boolean; deduplicated: boolean }> {
    const utcNow = toMysqlUtcDatetime(input.now);
    const dateIst = getIstDateString(input.now);
    const hourIst = getIstHour(input.now);

    const twoSecBucket = Math.floor(input.now.getTime() / 2000);
    const rawKey = input.eventId?.trim()
      ? `ev:${input.sessionId}:${input.eventId.trim()}`
      : `pv:${input.sessionId}:${input.routePath}:${twoSecBucket}`;
    const dedupKey = crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 64);

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT IGNORE INTO analytics_page_views
         (dedup_key, session_id, visitor_id, platform, route_path, page_name,
          referrer_domain, traffic_source, device_category, os_category, browser_category,
          country_code, state_name, city_name, is_landing, is_returning,
          viewed_at, viewed_date_ist, viewed_hour_ist)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dedupKey,
        input.sessionId,
        input.visitorId,
        input.platform,
        input.routePath.slice(0, 255) || '/',
        input.pageName.slice(0, 120) || 'Home',
        input.referrerDomain.slice(0, 160),
        input.trafficSource.slice(0, 48) || 'DIRECT',
        input.deviceCategory,
        input.osCategory.slice(0, 48) || 'Unknown',
        input.browserCategory.slice(0, 48) || 'Unknown',
        input.countryCode,
        input.stateName,
        input.cityName,
        input.isLanding ? 1 : 0,
        input.isReturning ? 1 : 0,
        utcNow,
        dateIst,
        hourIst,
      ]
    );

    if (res.affectedRows === 0) {
      return { recorded: false, deduplicated: true };
    }

    // Increment session, visitor, daily, hourly, device & geo page-view counters atomically
    await conn.execute(
      'UPDATE analytics_sessions SET page_views_count = page_views_count + 1 WHERE session_id = ?',
      [input.sessionId]
    );
    await conn.execute(
      'UPDATE analytics_visitors SET total_page_views = total_page_views + 1 WHERE visitor_id = ?',
      [input.visitorId]
    );
    await conn.execute(
      `INSERT INTO analytics_daily_summary (summary_date_ist, platform, total_page_views)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE total_page_views = total_page_views + 1`,
      [dateIst, input.platform]
    );
    await conn.execute(
      `INSERT INTO analytics_hourly_summary (summary_date_ist, hour_ist, platform, total_page_views)
       VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE total_page_views = total_page_views + 1`,
      [dateIst, hourIst, input.platform]
    );
    await conn.execute(
      `INSERT INTO analytics_devices
         (summary_date_ist, platform, device_category, os_category, browser_category, page_views_count)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE page_views_count = page_views_count + 1`,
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
         (summary_date_ist, platform, country_code, state_name, city_name, page_views_count)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE page_views_count = page_views_count + 1`,
      [
        dateIst,
        input.platform,
        input.countryCode || 'UNKNOWN',
        input.stateName || 'Unknown',
        input.cityName || 'Unknown',
      ]
    );

    return { recorded: true, deduplicated: false };
  }
}
