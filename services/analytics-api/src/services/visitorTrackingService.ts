import type { FastifyRequest } from 'fastify';
import type { PoolConnection } from 'mysql2/promise';
import type { AnalyticsConfigService, AnalyticsSettingsRecord } from './analyticsConfigService.js';
import { getIstDateString, toMysqlUtcDatetime } from '../utils/istTime.js';

export type AnalyticsPlatform = 'WEBSITE' | 'ANDROID_APP';
export type DeviceCategory = 'MOBILE' | 'TABLET' | 'DESKTOP';

export interface VisitorUpsertInput {
  visitorId: string;
  platform: AnalyticsPlatform;
  installId?: string | null;
  appVersion?: string | null;
  deviceCategory: DeviceCategory;
  osCategory: string;
  browserCategory: string;
  isReturning: boolean;
  countryCode: string;
  stateName: string;
  cityName: string;
  now: Date;
}

export interface TrafficGateResult {
  allowed: boolean;
  reason?: string;
  settings: AnalyticsSettingsRecord;
  geo: { countryCode: string; stateName: string; cityName: string };
}

/**
 * Extracts privacy-conscious approximate location from trusted reverse-proxy / CDN GeoIP headers
 * (e.g. Nginx GeoIP2 or Cloudflare). NEVER collects GPS coordinates or stores raw client IP.
 */
export function extractApproximateGeo(
  req: FastifyRequest,
  bodyGeo?: { countryCode?: string; stateName?: string; cityName?: string }
): { countryCode: string; stateName: string; cityName: string } {
  const h = req.headers;
  const hdrCountry = String(h['cf-ipcountry'] ?? h['x-geo-country'] ?? h['x-appengine-country'] ?? '').trim().toUpperCase();
  const hdrState = String(h['x-geo-region'] ?? h['x-geo-state'] ?? h['x-appengine-region'] ?? '').trim();
  const hdrCity = String(h['x-geo-city'] ?? h['x-appengine-city'] ?? '').trim();

  return {
    countryCode: (hdrCountry || bodyGeo?.countryCode || '').slice(0, 8),
    stateName: (hdrState || bodyGeo?.stateName || '').slice(0, 80),
    cityName: (hdrCity || bodyGeo?.cityName || '').slice(0, 80),
  };
}

export function extractClientIp(req: FastifyRequest): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || '';
}

export class VisitorTrackingService {
  constructor(private readonly configService: AnalyticsConfigService) {}

  async evaluateTrafficGate(
    req: FastifyRequest,
    platform: AnalyticsPlatform,
    flags: { isAdminOrStaff?: boolean; consentGranted?: boolean; countryCode?: string; stateName?: string; cityName?: string }
  ): Promise<TrafficGateResult> {
    const settings = await this.configService.getSettings();

    if (platform === 'WEBSITE' && !settings.websiteTrackingEnabled) {
      return { allowed: false, reason: 'WEBSITE_TRACKING_DISABLED', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }
    if (platform === 'ANDROID_APP' && !settings.androidTrackingEnabled) {
      return { allowed: false, reason: 'ANDROID_TRACKING_DISABLED', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }
    if (settings.respectConsentMode && flags.consentGranted === false) {
      return { allowed: false, reason: 'CONSENT_DECLINED', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }
    if (flags.isAdminOrStaff && (settings.excludeAdminTraffic || settings.excludeStaffTraffic)) {
      return { allowed: false, reason: 'EXCLUDED_ADMIN_OR_STAFF', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }
    const ua = String(req.headers['user-agent'] ?? '');
    if (settings.botFilteringEnabled && this.configService.isBotUserAgent(ua)) {
      return { allowed: false, reason: 'EXCLUDED_BOT', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }
    const ip = extractClientIp(req);
    if (await this.configService.isIpExcluded(ip)) {
      return { allowed: false, reason: 'EXCLUDED_IP', settings, geo: { countryCode: '', stateName: '', cityName: '' } };
    }

    const geo = settings.locationTrackingEnabled
      ? extractApproximateGeo(req, flags)
      : { countryCode: '', stateName: '', cityName: '' };

    return { allowed: true, settings, geo };
  }

  async upsertVisitor(
    conn: PoolConnection,
    input: VisitorUpsertInput
  ): Promise<{ isNewVisitor: boolean; isReturningEffective: boolean }> {
    const utcNow = toMysqlUtcDatetime(input.now);
    const dateIst = getIstDateString(input.now);

    const [existing] = await conn.query<Array<{ visitor_id: string; first_seen_date_ist: string }> & import('mysql2/promise').RowDataPacket[]>(
      'SELECT visitor_id, first_seen_date_ist FROM analytics_visitors WHERE visitor_id = ? LIMIT 1',
      [input.visitorId]
    );

    const isNewVisitor = !existing[0];
    const isReturningEffective = isNewVisitor ? input.isReturning : true;

    await conn.execute(
      `INSERT INTO analytics_visitors
         (visitor_id, platform, install_id, app_version, device_category, os_category, browser_category,
          first_seen_at, last_seen_at, first_seen_date_ist, last_seen_date_ist,
          total_sessions, is_returning, country_code, state_name, city_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         app_version = COALESCE(VALUES(app_version), app_version),
         device_category = VALUES(device_category),
         os_category = VALUES(os_category),
         browser_category = VALUES(browser_category),
         last_seen_at = VALUES(last_seen_at),
         last_seen_date_ist = VALUES(last_seen_date_ist),
         is_returning = 1,
         country_code = IF(VALUES(country_code) <> '', VALUES(country_code), country_code),
         state_name = IF(VALUES(state_name) <> '', VALUES(state_name), state_name),
         city_name = IF(VALUES(city_name) <> '', VALUES(city_name), city_name)`,
      [
        input.visitorId,
        input.platform,
        input.installId ?? null,
        input.appVersion ?? null,
        input.deviceCategory,
        input.osCategory.slice(0, 48) || 'Unknown',
        input.browserCategory.slice(0, 48) || 'Unknown',
        utcNow,
        utcNow,
        dateIst,
        dateIst,
        isReturningEffective ? 1 : 0,
        input.countryCode,
        input.stateName,
        input.cityName,
      ]
    );

    return { isNewVisitor, isReturningEffective };
  }
}
