import type { RowDataPacket } from 'mysql2/promise';
import type { MysqlClient } from '../db/pool.js';
import { type AnalyticsDatePreset, formatIstDisplay, resolveIstDateRange } from '../utils/istTime.js';

export type PlatformScope = 'ALL' | 'WEBSITE' | 'ANDROID_APP';

function platformSql(platform: PlatformScope, alias = ''): { clause: string; params: unknown[] } {
  const col = alias ? `${alias}.platform` : 'platform';
  if (platform === 'ALL') return { clause: '', params: [] };
  return { clause: ` AND ${col} = ?`, params: [platform] };
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * Generates a clean, standards-compliant single/multi-line PDF-1.4 report buffer
 * with zero external native dependencies (works identically on Windows & Linux VPS).
 */
function buildSimpleTextPdf(title: string, subtitle: string, lines: string[]): Buffer {
  const sanitize = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const maxLines = 48;
  const pageLines = lines.slice(0, maxLines);

  const ops: string[] = [
    'BT',
    '/F1 14 Tf',
    '40 795 Td',
    `(${sanitize(title)}) Tj`,
    '/F1 9 Tf',
    '0 -18 Td',
    `(${sanitize(subtitle)}) Tj`,
    '0 -18 Td',
    '/F1 8.5 Tf',
  ];
  for (const line of pageLines) {
    ops.push(`(${sanitize(line.slice(0, 108))}) Tj`);
    ops.push('0 -14 Td');
  }
  ops.push('ET');
  const stream = ops.join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj',
  ];

  let out = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(out, 'utf8'));
    out += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(out, 'utf8');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, 'utf8');
}

export class ReportGenerationService {
  constructor(private readonly db: MysqlClient) {}

  async getTrafficAndPagesReport(
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string,
    platform: PlatformScope = 'ALL'
  ) {
    const range = resolveIstDateRange(preset, from, to);
    const p = platformSql(platform);

    const [totals, popularPages, landingPages, sources, referrers] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT
           COUNT(*) AS total_sessions,
           COUNT(DISTINCT visitor_id) AS unique_visitors,
           COALESCE(SUM(page_views_count), 0) AS total_page_views,
           COALESCE(AVG(duration_seconds), 0) AS avg_duration_seconds,
           COALESCE(AVG(page_views_count), 0) AS pages_per_session,
           SUM(CASE WHEN page_views_count <= 1 THEN 1 ELSE 0 END) AS single_page_sessions
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT route_path, page_name,
                COUNT(*) AS page_views,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                SUM(CASE WHEN platform = 'WEBSITE' THEN 1 ELSE 0 END) AS website_views,
                SUM(CASE WHEN platform = 'ANDROID_APP' THEN 1 ELSE 0 END) AS android_views
         FROM analytics_page_views
         WHERE viewed_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY route_path, page_name
         ORDER BY page_views DESC
         LIMIT 50`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT landing_path, landing_page_name,
                COUNT(*) AS entries,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(AVG(duration_seconds), 0) AS avg_duration_seconds
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY landing_path, landing_page_name
         ORDER BY entries DESC
         LIMIT 25`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT traffic_source,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY traffic_source
         ORDER BY sessions DESC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT referrer_domain,
                COUNT(*) AS sessions,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ? AND referrer_domain <> ''${p.clause}
         GROUP BY referrer_domain
         ORDER BY sessions DESC
         LIMIT 25`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
    ]);

    const t = totals[0] ?? {};
    const totalSessions = Number(t.total_sessions ?? 0);
    const bounceRatePct =
      totalSessions > 0 ? Math.round((Number(t.single_page_sessions ?? 0) / totalSessions) * 1000) / 10 : 0;

    return {
      dateRange: range,
      platform,
      engagement: {
        totalSessions,
        uniqueVisitors: Number(t.unique_visitors ?? 0),
        totalPageViews: Number(t.total_page_views ?? 0),
        avgSessionDurationSeconds: Math.round(Number(t.avg_duration_seconds ?? 0)),
        pagesPerSession: Math.round(Number(t.pages_per_session ?? 0) * 100) / 100,
        bounceRatePct,
      },
      popularPages: popularPages.map((r) => ({
        routePath: String(r.route_path),
        pageName: String(r.page_name),
        pageViews: Number(r.page_views ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        websiteViews: Number(r.website_views ?? 0),
        androidViews: Number(r.android_views ?? 0),
      })),
      landingPages: landingPages.map((r) => ({
        landingPath: String(r.landing_path),
        landingPageName: String(r.landing_page_name),
        entries: Number(r.entries ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        avgDurationSeconds: Math.round(Number(r.avg_duration_seconds ?? 0)),
      })),
      trafficSources: sources.map((r) => ({
        source: String(r.traffic_source),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
      referrers: referrers.map((r) => ({
        domain: String(r.referrer_domain),
        sessions: Number(r.sessions ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
    };
  }

  async getWebsiteVsAndroidReport(preset: AnalyticsDatePreset, from?: string, to?: string) {
    const range = resolveIstDateRange(preset, from, to);

    const [platformTotals, dailyComparison, monthlyComparison, retentionRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT platform,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COUNT(*) AS sessions,
                COALESCE(SUM(page_views_count), 0) AS page_views,
                COALESCE(AVG(duration_seconds), 0) AS avg_duration_seconds,
                COUNT(DISTINCT CASE WHEN is_returning = 1 THEN visitor_id END) AS returning_visitors
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?
         GROUP BY platform`,
        [range.fromDateIst, range.toDateIst]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%Y-%m-%d') AS date_ist,
                COUNT(DISTINCT CASE WHEN platform = 'WEBSITE' THEN visitor_id END) AS website_visitors,
                COUNT(DISTINCT CASE WHEN platform = 'ANDROID_APP' THEN visitor_id END) AS android_visitors,
                COALESCE(SUM(CASE WHEN platform = 'WEBSITE' THEN page_views_count ELSE 0 END), 0) AS website_page_views,
                COALESCE(SUM(CASE WHEN platform = 'ANDROID_APP' THEN page_views_count ELSE 0 END), 0) AS android_page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?
         GROUP BY date_ist
         ORDER BY date_ist ASC`,
        [range.fromDateIst, range.toDateIst]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%Y-%m') AS month_ist,
                COUNT(DISTINCT CASE WHEN platform = 'WEBSITE' THEN visitor_id END) AS website_visitors,
                COUNT(DISTINCT CASE WHEN platform = 'ANDROID_APP' THEN visitor_id END) AS android_visitors,
                COALESCE(SUM(CASE WHEN platform = 'WEBSITE' THEN page_views_count ELSE 0 END), 0) AS website_page_views,
                COALESCE(SUM(CASE WHEN platform = 'ANDROID_APP' THEN page_views_count ELSE 0 END), 0) AS android_page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?
         GROUP BY month_ist
         ORDER BY month_ist ASC`,
        [range.fromDateIst, range.toDateIst]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT platform,
                COUNT(*) AS total_known_visitors,
                SUM(CASE WHEN total_sessions >= 2 OR is_returning = 1 THEN 1 ELSE 0 END) AS retained_visitors
         FROM analytics_visitors
         WHERE last_seen_date_ist BETWEEN ? AND ?
         GROUP BY platform`,
        [range.fromDateIst, range.toDateIst]
      ),
    ]);

    const mapPlat = (plat: 'WEBSITE' | 'ANDROID_APP') => {
      const row = platformTotals.find((r) => r.platform === plat);
      const ret = retentionRows.find((r) => r.platform === plat);
      const totalKnown = Number(ret?.total_known_visitors ?? 0);
      const retained = Number(ret?.retained_visitors ?? 0);
      return {
        platform: plat,
        uniqueVisitors: Number(row?.unique_visitors ?? 0),
        sessions: Number(row?.sessions ?? 0),
        pageViews: Number(row?.page_views ?? 0),
        avgDurationSeconds: Math.round(Number(row?.avg_duration_seconds ?? 0)),
        returningVisitors: Number(row?.returning_visitors ?? 0),
        retentionRatePct: totalKnown > 0 ? Math.round((retained / totalKnown) * 1000) / 10 : 0,
      };
    };

    return {
      dateRange: range,
      website: mapPlat('WEBSITE'),
      android: mapPlat('ANDROID_APP'),
      dailyComparison: dailyComparison.map((r) => ({
        dateIst: String(r.date_ist),
        websiteVisitors: Number(r.website_visitors ?? 0),
        androidVisitors: Number(r.android_visitors ?? 0),
        websitePageViews: Number(r.website_page_views ?? 0),
        androidPageViews: Number(r.android_page_views ?? 0),
      })),
      monthlyComparison: monthlyComparison.map((r) => ({
        monthIst: String(r.month_ist),
        websiteVisitors: Number(r.website_visitors ?? 0),
        androidVisitors: Number(r.android_visitors ?? 0),
        websitePageViews: Number(r.website_page_views ?? 0),
        androidPageViews: Number(r.android_page_views ?? 0),
      })),
    };
  }

  async getDeviceReport(
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string,
    platform: PlatformScope = 'ALL'
  ) {
    const range = resolveIstDateRange(preset, from, to);
    const p = platformSql(platform);

    const [byCategory, byOs, byBrowser] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT device_category,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY device_category
         ORDER BY sessions DESC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT os_category,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY os_category
         ORDER BY sessions DESC
         LIMIT 20`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT browser_category,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY browser_category
         ORDER BY sessions DESC
         LIMIT 20`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
    ]);

    return {
      dateRange: range,
      platform,
      devices: byCategory.map((r) => ({
        deviceCategory: String(r.device_category),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
      operatingSystems: byOs.map((r) => ({
        osCategory: String(r.os_category),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
      browsers: byBrowser.map((r) => ({
        browserCategory: String(r.browser_category),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
    };
  }

  async getLocationReport(
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string,
    platform: PlatformScope = 'ALL'
  ) {
    const range = resolveIstDateRange(preset, from, to);
    const p = platformSql(platform);

    const rows = await this.db.query<RowDataPacket[]>(
      `SELECT
         IF(country_code = '', 'Unknown', country_code) AS country_code,
         IF(state_name = '', 'Unknown', state_name) AS state_name,
         IF(city_name = '', 'Unknown', city_name) AS city_name,
         COUNT(*) AS sessions,
         COUNT(DISTINCT visitor_id) AS unique_visitors,
         COALESCE(SUM(page_views_count), 0) AS page_views
       FROM analytics_sessions
       WHERE started_date_ist BETWEEN ? AND ?${p.clause}
       GROUP BY country_code, state_name, city_name
       ORDER BY unique_visitors DESC, page_views DESC
       LIMIT 100`,
      [range.fromDateIst, range.toDateIst, ...p.params]
    );

    return {
      dateRange: range,
      platform,
      locations: rows.map((r) => ({
        countryCode: String(r.country_code),
        stateName: String(r.state_name),
        cityName: String(r.city_name),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      })),
    };
  }

  async getTimeSeriesReport(
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string,
    platform: PlatformScope = 'ALL'
  ) {
    const range = resolveIstDateRange(preset, from, to);
    const p = platformSql(platform);

    const [hourlyRows, dailyRows, weeklyRows, monthlyRows, yearlyRows] = await Promise.all([
      this.db.query<RowDataPacket[]>(
        `SELECT viewed_hour_ist AS hour_ist,
                COUNT(*) AS page_views,
                COUNT(DISTINCT visitor_id) AS unique_visitors
         FROM analytics_page_views
         WHERE viewed_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY viewed_hour_ist
         ORDER BY viewed_hour_ist ASC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%Y-%m-%d') AS bucket,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%x-W%v') AS bucket,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%Y-%m') AS bucket,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
      this.db.query<RowDataPacket[]>(
        `SELECT DATE_FORMAT(started_date_ist, '%Y') AS bucket,
                COUNT(*) AS sessions,
                COUNT(DISTINCT visitor_id) AS unique_visitors,
                COALESCE(SUM(page_views_count), 0) AS page_views
         FROM analytics_sessions
         WHERE started_date_ist BETWEEN ? AND ?${p.clause}
         GROUP BY bucket
         ORDER BY bucket ASC`,
        [range.fromDateIst, range.toDateIst, ...p.params]
      ),
    ]);

    const hourlyMap = new Map(hourlyRows.map((r) => [Number(r.hour_ist), r]));
    const hourly = Array.from({ length: 24 }, (_, h) => {
      const r = hourlyMap.get(h);
      return {
        hourIst: h,
        label: `${String(h).padStart(2, '0')}:00`,
        pageViews: Number(r?.page_views ?? 0),
        uniqueVisitors: Number(r?.unique_visitors ?? 0),
      };
    });

    const mapBuckets = (rows: RowDataPacket[]) =>
      rows.map((r) => ({
        bucket: String(r.bucket),
        sessions: Number(r.sessions ?? 0),
        uniqueVisitors: Number(r.unique_visitors ?? 0),
        pageViews: Number(r.page_views ?? 0),
      }));

    return {
      dateRange: range,
      platform,
      hourly,
      daily: mapBuckets(dailyRows),
      weekly: mapBuckets(weeklyRows),
      monthly: mapBuckets(monthlyRows),
      yearly: mapBuckets(yearlyRows),
    };
  }

  async generateExport(
    reportType: 'traffic' | 'platforms' | 'devices' | 'locations' | 'timeseries',
    format: 'csv' | 'excel' | 'pdf',
    preset: AnalyticsDatePreset,
    from?: string,
    to?: string,
    platform: PlatformScope = 'ALL'
  ): Promise<{ contentType: string; filename: string; body: string | Buffer }> {
    const range = resolveIstDateRange(preset, from, to);
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];
    let title = 'Vaishyu Analytics Report';

    if (reportType === 'traffic') {
      title = 'Vaishyu Analytics — Traffic & Popular Pages';
      const data = await this.getTrafficAndPagesReport(preset, from, to, platform);
      headers = ['Route', 'Page Name', 'Total Page Views', 'Unique Visitors', 'Website Views', 'Android Views'];
      rows = data.popularPages.map((p) => [
        p.routePath,
        p.pageName,
        p.pageViews,
        p.uniqueVisitors,
        p.websiteViews,
        p.androidViews,
      ]);
    } else if (reportType === 'platforms') {
      title = 'Vaishyu Analytics — Website vs Android App';
      const data = await this.getWebsiteVsAndroidReport(preset, from, to);
      headers = ['Date (IST)', 'Website Visitors', 'Android Visitors', 'Website Page Views', 'Android Page Views'];
      rows = data.dailyComparison.map((d) => [
        d.dateIst,
        d.websiteVisitors,
        d.androidVisitors,
        d.websitePageViews,
        d.androidPageViews,
      ]);
    } else if (reportType === 'devices') {
      title = 'Vaishyu Analytics — Devices, OS & Browsers';
      const data = await this.getDeviceReport(preset, from, to, platform);
      headers = ['Dimension', 'Name', 'Sessions', 'Unique Visitors', 'Page Views'];
      rows = [
        ...data.devices.map((d) => ['Device', d.deviceCategory, d.sessions, d.uniqueVisitors, d.pageViews]),
        ...data.operatingSystems.map((o) => ['OS', o.osCategory, o.sessions, o.uniqueVisitors, o.pageViews]),
        ...data.browsers.map((b) => ['Browser', b.browserCategory, b.sessions, b.uniqueVisitors, b.pageViews]),
      ];
    } else if (reportType === 'locations') {
      title = 'Vaishyu Analytics — Approximate Location Report';
      const data = await this.getLocationReport(preset, from, to, platform);
      headers = ['Country', 'State', 'City', 'Sessions', 'Unique Visitors', 'Page Views'];
      rows = data.locations.map((l) => [
        l.countryCode,
        l.stateName,
        l.cityName,
        l.sessions,
        l.uniqueVisitors,
        l.pageViews,
      ]);
    } else {
      title = 'Vaishyu Analytics — Daily & Hourly Traffic';
      const data = await this.getTimeSeriesReport(preset, from, to, platform);
      headers = ['Date Bucket (IST)', 'Sessions', 'Unique Visitors', 'Page Views'];
      rows = data.daily.map((d) => [d.bucket, d.sessions, d.uniqueVisitors, d.pageViews]);
    }

    const baseName = `vaishyu_analytics_${reportType}_${range.fromDateIst}_to_${range.toDateIst}`;

    if (format === 'csv') {
      const lines = [
        `# ${title}`,
        `# Date Range (IST): ${range.label} | Platform: ${platform} | Generated: ${formatIstDisplay()}`,
        headers.map(csvEscape).join(','),
        ...rows.map((r) => r.map(csvEscape).join(',')),
      ];
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: `${baseName}.csv`,
        body: '\uFEFF' + lines.join('\r\n'),
      };
    }

    if (format === 'excel') {
      const th = headers.map((h) => `<th>${h}</th>`).join('');
      const trs = rows
        .map((r) => `<tr>${r.map((c) => `<td>${String(c ?? '')}</td>`).join('')}</tr>`)
        .join('');
      const html = `<html><head><meta charset="utf-8" /></head><body><h3>${title}</h3><p>Range (IST): ${range.label} | Platform: ${platform}</p><table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
      return {
        contentType: 'application/vnd.ms-excel; charset=utf-8',
        filename: `${baseName}.xls`,
        body: html,
      };
    }

    const pdfLines = [
      headers.join(' | '),
      '-'.repeat(92),
      ...(rows.length === 0 ? ['(No records found for selected IST range and platform)'] : rows.map((r) => r.join(' | '))),
    ];
    return {
      contentType: 'application/pdf',
      filename: `${baseName}.pdf`,
      body: buildSimpleTextPdf(
        title,
        `IST Range: ${range.label} | Platform: ${platform} | Generated: ${formatIstDisplay()}`,
        pdfLines
      ),
    };
  }
}
