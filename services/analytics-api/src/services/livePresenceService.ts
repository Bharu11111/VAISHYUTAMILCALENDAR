import type { FastifyReply } from 'fastify';
import type { RowDataPacket } from 'mysql2/promise';
import type { MysqlClient } from '../db/pool.js';
import type { AnalyticsConfigService } from './analyticsConfigService.js';
import type { SessionManagementService } from './sessionManagementService.js';
import { formatIstDisplay, getIstDateString, toMysqlUtcDatetime } from '../utils/istTime.js';

export interface LiveSessionItem {
  sessionId: string;
  visitorId: string;
  platform: 'WEBSITE' | 'ANDROID_APP';
  currentPath: string;
  currentPageName: string;
  deviceCategory: 'MOBILE' | 'TABLET' | 'DESKTOP';
  osCategory: string;
  browserCategory: string;
  trafficSource: string;
  referrerDomain: string;
  appVersion: string | null;
  countryCode: string;
  stateName: string;
  cityName: string;
  durationSeconds: number;
  pageViewsCount: number;
  startedAt: string;
  lastHeartbeatAt: string;
}

export interface LivePresenceSnapshot {
  serverTimeUtc: string;
  lastAnalyticsUpdateIst: string;
  lastHeartbeatReceivedAt: string | null;
  onlineThresholdSeconds: number;
  heartbeatIntervalSeconds: number;
  totalOnlineVisitors: number;
  websiteOnlineVisitors: number;
  androidOnlineVisitors: number;
  activeSessionsCount: number;
  todayUniqueVisitors: number;
  todayTotalPageViews: number;
  todayNewVisitors: number;
  todayReturningVisitors: number;
  mostViewedPagesToday: Array<{ routePath: string; pageName: string; views: number; uniqueVisitors: number }>;
  activeSessions: LiveSessionItem[];
}

interface SseClient {
  id: string;
  reply: FastifyReply;
  platformFilter: 'ALL' | 'WEBSITE' | 'ANDROID_APP';
}

export class LivePresenceService {
  private readonly sseClients = new Map<string, SseClient>();
  private broadcastTimer: NodeJS.Timeout | null = null;
  private lastBroadcastAt = 0;

  constructor(
    private readonly db: MysqlClient,
    private readonly configService: AnalyticsConfigService,
    private readonly sessionService: SessionManagementService
  ) {}

  async getLiveSnapshot(platformFilter: 'ALL' | 'WEBSITE' | 'ANDROID_APP' = 'ALL'): Promise<LivePresenceSnapshot> {
    const settings = await this.configService.getSettings();
    await this.sessionService.expireStaleSessions(
      settings.onlineThresholdSeconds,
      settings.sessionTimeoutMinutes
    );

    const now = new Date();
    const cutoffUtc = toMysqlUtcDatetime(new Date(now.getTime() - settings.onlineThresholdSeconds * 1000));
    const todayIst = getIstDateString(now);

    const platformCond = platformFilter === 'ALL' ? '' : ' AND platform = ?';
    const platformParams = platformFilter === 'ALL' ? [] : [platformFilter];

    const [activeRows, todayTotalsRows, topPagesRows, lastHbRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT session_id, visitor_id, platform, current_path, current_page_name,
                device_category, os_category, browser_category, traffic_source, referrer_domain,
                app_version, country_code, state_name, city_name, duration_seconds,
                page_views_count, started_at, last_heartbeat_at
         FROM analytics_sessions
         WHERE is_online = 1 AND last_heartbeat_at >= ?${platformCond}
         ORDER BY last_heartbeat_at DESC
         LIMIT 500`,
        [cutoffUtc, ...platformParams]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT
           COUNT(DISTINCT visitor_id) AS unique_visitors,
           COUNT(DISTINCT CASE WHEN is_returning = 0 THEN visitor_id END) AS new_visitors,
           COUNT(DISTINCT CASE WHEN is_returning = 1 THEN visitor_id END) AS returning_visitors
         FROM analytics_sessions
         WHERE started_date_ist = ?${platformCond}`,
        [todayIst, ...platformParams]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT route_path, page_name, COUNT(*) AS views, COUNT(DISTINCT visitor_id) AS unique_visitors
         FROM analytics_page_views
         WHERE viewed_date_ist = ?${platformCond}
         GROUP BY route_path, page_name
         ORDER BY views DESC
         LIMIT 10`,
        [todayIst, ...platformParams]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT MAX(last_heartbeat_at) AS last_hb,
                (SELECT COUNT(*) FROM analytics_page_views WHERE viewed_date_ist = ?${platformCond}) AS today_pvs
         FROM analytics_sessions`,
        [todayIst, ...platformParams]
      ),
    ]);

    // Deduplicate strictly by session_id
    const dedupSessions = new Map<string, LiveSessionItem>();
    for (const r of activeRows) {
      const sid = String(r.session_id);
      if (dedupSessions.has(sid)) continue;
      dedupSessions.set(sid, {
        sessionId: sid,
        visitorId: String(r.visitor_id),
        platform: r.platform === 'ANDROID_APP' ? 'ANDROID_APP' : 'WEBSITE',
        currentPath: String(r.current_path ?? '/'),
        currentPageName: String(r.current_page_name ?? 'Home'),
        deviceCategory:
          r.device_category === 'TABLET'
            ? 'TABLET'
            : r.device_category === 'DESKTOP'
              ? 'DESKTOP'
              : 'MOBILE',
        osCategory: String(r.os_category ?? 'Unknown'),
        browserCategory: String(r.browser_category ?? 'Unknown'),
        trafficSource: String(r.traffic_source ?? 'DIRECT'),
        referrerDomain: String(r.referrer_domain ?? ''),
        appVersion: r.app_version ? String(r.app_version) : null,
        countryCode: String(r.country_code ?? ''),
        stateName: String(r.state_name ?? ''),
        cityName: String(r.city_name ?? ''),
        durationSeconds: Number(r.duration_seconds ?? 0),
        pageViewsCount: Number(r.page_views_count ?? 0),
        startedAt: String(r.started_at),
        lastHeartbeatAt: String(r.last_heartbeat_at),
      });
    }

    const sessions = Array.from(dedupSessions.values());
    const websiteOnline = sessions.filter((s) => s.platform === 'WEBSITE').length;
    const androidOnline = sessions.filter((s) => s.platform === 'ANDROID_APP').length;

    return {
      serverTimeUtc: now.toISOString(),
      lastAnalyticsUpdateIst: formatIstDisplay(now),
      lastHeartbeatReceivedAt: lastHbRows[0]?.last_hb ? String(lastHbRows[0].last_hb) : null,
      onlineThresholdSeconds: settings.onlineThresholdSeconds,
      heartbeatIntervalSeconds: settings.heartbeatIntervalSeconds,
      totalOnlineVisitors: sessions.length,
      websiteOnlineVisitors: websiteOnline,
      androidOnlineVisitors: androidOnline,
      activeSessionsCount: sessions.length,
      todayUniqueVisitors: Number(todayTotalsRows[0]?.unique_visitors ?? 0),
      todayTotalPageViews: Number(lastHbRows[0]?.today_pvs ?? 0),
      todayNewVisitors: Number(todayTotalsRows[0]?.new_visitors ?? 0),
      todayReturningVisitors: Number(todayTotalsRows[0]?.returning_visitors ?? 0),
      mostViewedPagesToday: topPagesRows.map((p) => ({
        routePath: String(p.route_path),
        pageName: String(p.page_name),
        views: Number(p.views ?? 0),
        uniqueVisitors: Number(p.unique_visitors ?? 0),
      })),
      activeSessions: sessions,
    };
  }

  registerSseClient(
    clientId: string,
    reply: FastifyReply,
    platformFilter: 'ALL' | 'WEBSITE' | 'ANDROID_APP' = 'ALL'
  ) {
    this.sseClients.set(clientId, { id: clientId, reply, platformFilter });
  }

  removeSseClient(clientId: string) {
    this.sseClients.delete(clientId);
  }

  getConnectedClientCount(): number {
    return this.sseClients.size;
  }

  async broadcastNow(throttled = false): Promise<void> {
    if (this.sseClients.size === 0) return;
    if (throttled && Date.now() - this.lastBroadcastAt < 2500) return;
    this.lastBroadcastAt = Date.now();

    const cache = new Map<string, string>();
    for (const [id, client] of this.sseClients.entries()) {
      try {
        let payload = cache.get(client.platformFilter);
        if (!payload) {
          const snap = await this.getLiveSnapshot(client.platformFilter);
          payload = `event: live_update\ndata: ${JSON.stringify(snap)}\n\n`;
          cache.set(client.platformFilter, payload);
        }
        client.reply.raw.write(payload);
      } catch {
        this.sseClients.delete(id);
      }
    }
  }

  startBroadcaster(intervalMs = 10_000) {
    if (this.broadcastTimer) return;
    this.broadcastTimer = setInterval(() => {
      void this.broadcastNow(false);
    }, intervalMs);
    this.broadcastTimer.unref?.();
  }

  stopBroadcaster() {
    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }
    for (const [, client] of this.sseClients) {
      try {
        client.reply.raw.end();
      } catch {
        // ignore
      }
    }
    this.sseClients.clear();
  }
}
