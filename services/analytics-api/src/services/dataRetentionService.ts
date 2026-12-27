import type { MysqlClient } from '../db/pool.js';
import type { AnalyticsConfigService } from './analyticsConfigService.js';
import { toMysqlUtcDatetime } from '../utils/istTime.js';

export interface RetentionRunResult {
  retentionDays: number;
  cutoffUtc: string;
  deletedPageViews: number;
  deletedEvents: number;
  deletedSessions: number;
  deletedOrphanVisitors: number;
}

export class DataRetentionService {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly db: MysqlClient,
    private readonly configService: AnalyticsConfigService
  ) {}

  /**
   * Prunes raw page views, raw events, and closed sessions older than `data_retention_days`
   * while preserving daily, hourly, device, and geo aggregate summaries.
   */
  async runCleanup(): Promise<RetentionRunResult> {
    const settings = await this.configService.getSettings(true);
    const days = Math.max(7, Math.min(1825, settings.dataRetentionDays || 180));
    const cutoff = toMysqlUtcDatetime(new Date(Date.now() - days * 86_400_000));

    const pvRes = await this.db.execute(
      'DELETE FROM analytics_page_views WHERE viewed_at < ? LIMIT 50000',
      [cutoff]
    );
    const evRes = await this.db.execute(
      'DELETE FROM analytics_events WHERE occurred_at < ? LIMIT 50000',
      [cutoff]
    );
    const sessRes = await this.db.execute(
      'DELETE FROM analytics_sessions WHERE is_online = 0 AND last_heartbeat_at < ? LIMIT 25000',
      [cutoff]
    );
    const visRes = await this.db.execute(
      `DELETE v FROM analytics_visitors v
       LEFT JOIN analytics_sessions s ON s.visitor_id = v.visitor_id
       WHERE s.session_id IS NULL AND v.last_seen_at < ?`,
      [cutoff]
    );

    return {
      retentionDays: days,
      cutoffUtc: cutoff,
      deletedPageViews: pvRes.affectedRows,
      deletedEvents: evRes.affectedRows,
      deletedSessions: sessRes.affectedRows,
      deletedOrphanVisitors: visRes.affectedRows,
    };
  }

  startScheduledCleanup(intervalHours = 12, log?: { info: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void }) {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runCleanup()
        .then((res) => log?.info(res, 'Scheduled analytics retention cleanup completed'))
        .catch((err) => log?.error({ err }, 'Scheduled analytics retention cleanup failed'));
    }, intervalHours * 3_600_000);
    this.timer.unref?.();
  }

  stopScheduledCleanup() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
