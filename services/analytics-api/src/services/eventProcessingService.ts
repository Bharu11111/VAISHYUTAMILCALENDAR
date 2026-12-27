import crypto from 'node:crypto';
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import type { AnalyticsPlatform } from './visitorTrackingService.js';
import { getIstDateString, getIstHour, toMysqlUtcDatetime } from '../utils/istTime.js';

export interface CustomEventInput {
  eventId?: string;
  sessionId: string;
  visitorId: string;
  platform: AnalyticsPlatform;
  eventName: string;
  eventCategory: string;
  routePath: string;
  pageName: string;
  appVersion?: string | null;
  metadata?: Record<string, unknown> | null;
  now: Date;
}

export class EventProcessingService {
  /**
   * Records a custom or Android lifecycle event (`app_launch`, `app_foreground`, `app_background`, etc.)
   * with strict deduplication protection via `UNIQUE(dedup_key)`.
   */
  async recordEvent(
    conn: PoolConnection,
    input: CustomEventInput
  ): Promise<{ recorded: boolean; deduplicated: boolean }> {
    const utcNow = toMysqlUtcDatetime(input.now);
    const dateIst = getIstDateString(input.now);
    const hourIst = getIstHour(input.now);

    const twoSecBucket = Math.floor(input.now.getTime() / 2000);
    const rawKey = input.eventId?.trim()
      ? `evt:${input.sessionId}:${input.eventId.trim()}`
      : `evt:${input.sessionId}:${input.eventName}:${input.routePath}:${twoSecBucket}`;
    const dedupKey = crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 64);

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT IGNORE INTO analytics_events
         (dedup_key, session_id, visitor_id, platform, event_name, event_category,
          route_path, page_name, app_version, metadata_json,
          occurred_at, occurred_date_ist, occurred_hour_ist)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dedupKey,
        input.sessionId,
        input.visitorId,
        input.platform,
        input.eventName.slice(0, 64),
        input.eventCategory.slice(0, 48) || 'general',
        input.routePath.slice(0, 255) || '/',
        input.pageName.slice(0, 120) || 'Home',
        input.appVersion ?? null,
        input.metadata ? JSON.stringify(input.metadata) : null,
        utcNow,
        dateIst,
        hourIst,
      ]
    );

    if (res.affectedRows === 0) {
      return { recorded: false, deduplicated: true };
    }

    await conn.execute(
      'UPDATE analytics_sessions SET events_count = events_count + 1 WHERE session_id = ?',
      [input.sessionId]
    );
    await conn.execute(
      'UPDATE analytics_visitors SET total_events = total_events + 1 WHERE visitor_id = ?',
      [input.visitorId]
    );
    await conn.execute(
      `INSERT INTO analytics_daily_summary (summary_date_ist, platform, total_events)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE total_events = total_events + 1`,
      [dateIst, input.platform]
    );
    await conn.execute(
      `INSERT INTO analytics_hourly_summary (summary_date_ist, hour_ist, platform, total_events)
       VALUES (?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE total_events = total_events + 1`,
      [dateIst, hourIst, input.platform]
    );

    return { recorded: true, deduplicated: false };
  }
}
