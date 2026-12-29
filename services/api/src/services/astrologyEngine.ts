import type { AppEnv } from '../config/env.js';
import { AppError } from '../utils/http.js';

export interface AstrologyEngineClient {
  health(): Promise<{ ok: boolean; engineVersion?: string; ephemerisLoaded?: boolean }>;
  calculateJathagam(payload: {
    birthDate: string;
    birthTime?: string | null;
    birthTimeAccuracy?: 'EXACT' | 'APPROXIMATE' | 'UNKNOWN';
    birthPlaceName?: string | null;
    latitude: number;
    longitude: number;
    timezone: string;
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    targetDate?: string;
  }): Promise<Record<string, unknown>>;
  previewPanchangamDay(payload: {
    dateIst: string;
    locationId: string;
    latitude: number;
    longitude: number;
    elevationM?: number;
    timezone?: string;
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    calculationMethod?: 'VAKYA' | 'THIRUKANITHAM';
  }): Promise<Record<string, unknown>>;
  calculateDailyGochara(payload: {
    dateIst: string;
    latitude?: number;
    longitude?: number;
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    natalMoonRasi?: number;
  }): Promise<Record<string, unknown>>;
  generateYear(payload: {
    year: number;
    locationIds?: string[];
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    maxDays?: number;
  }): Promise<Record<string, unknown>>;
  validateYear(payload: { year: number }): Promise<Record<string, unknown>>;
  maintainYear(payload: {
    year: number;
    locationIds?: string[];
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    autoPublish?: boolean;
    forceRegenerate?: boolean;
  }): Promise<Record<string, unknown>>;
  previewCalendarMonth(payload: {
    year: number;
    month: number;
    locationId?: string;
    latitude?: number;
    longitude?: number;
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
  }): Promise<Record<string, unknown>>;
  computeTamilDate(payload: {
    dateIst: string;
    latitude?: number;
    longitude?: number;
  }): Promise<Record<string, unknown>>;
  getPredictionRules(): Promise<Record<string, unknown>>;
  generatePredictions(payload: {
    period: 'daily' | 'weekly' | 'monthly' | 'yearly';
    targetDate?: string;
    year?: number;
    month?: number;
    calendarSystem?: 'ENGLISH' | 'TAMIL';
    ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
    lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
  }): Promise<Record<string, unknown>>;
  generatePredictionsBatch(payload: {
    items: Array<{
      period: 'daily' | 'weekly' | 'monthly' | 'yearly';
      targetDate?: string;
      year?: number;
      month?: number;
      calendarSystem?: 'ENGLISH' | 'TAMIL';
      ayanamsaType?: 'LAHIRI_CHITRAPAKSHA' | 'TRUE_CHITRA' | 'KP' | 'RAMAN';
      lunarNodeMode?: 'TRUE_NODE' | 'MEAN_NODE';
    }>;
  }): Promise<{ count: number; bundles: Record<string, unknown>[] }>;
}

export function createAstrologyEngineClient(env: AppEnv): AstrologyEngineClient {
  const baseUrl = env.ASTROLOGY_ENGINE_URL.replace(/\/+$/, '');

  async function postInternal(path: string, body: unknown, timeoutMs = 60_000): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (env.INTERNAL_JOB_TOKEN) {
        headers['X-Internal-Job-Token'] = env.INTERNAL_JOB_TOKEN;
      }
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>; detail?: string };
      if (!res.ok) {
        throw new AppError(
          res.status >= 500 ? 502 : res.status,
          'ASTROLOGY_ENGINE_ERROR',
          json.detail || `Internal astrology engine returned HTTP ${res.status}`
        );
      }
      return json.data ?? {};
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        503,
        'ASTROLOGY_ENGINE_UNAVAILABLE',
        'Internal Thirukanitham astrology engine is currently unreachable.'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function getInternal(path: string, timeoutMs = 15_000): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {};
      if (env.INTERNAL_JOB_TOKEN) {
        headers['X-Internal-Job-Token'] = env.INTERNAL_JOB_TOKEN;
      }
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { data?: Record<string, unknown>; detail?: string };
      if (!res.ok) {
        throw new AppError(
          res.status >= 500 ? 502 : res.status,
          'ASTROLOGY_ENGINE_ERROR',
          json.detail || `Internal astrology engine returned HTTP ${res.status}`
        );
      }
      return json.data ?? {};
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        503,
        'ASTROLOGY_ENGINE_UNAVAILABLE',
        'Internal Thirukanitham astrology engine is currently unreachable.'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async health() {
      try {
        const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return { ok: false };
        return (await res.json()) as { ok: boolean; engineVersion?: string; ephemerisLoaded?: boolean };
      } catch {
        return { ok: false };
      }
    },
    calculateJathagam: (payload) => postInternal('/internal/engine/jathagam/calculate', payload, 15_000),
    previewPanchangamDay: (payload) => postInternal('/internal/engine/panchangam/day', payload, 15_000),
    calculateDailyGochara: (payload) => postInternal('/internal/engine/gochara/daily', payload, 15_000),
    generateYear: (payload) => postInternal('/internal/engine/year/generate', payload, 180_000),
    validateYear: (payload) => postInternal('/internal/engine/year/validate', payload, 30_000),
    maintainYear: (payload) => postInternal('/internal/engine/year/maintain', payload, 240_000),
    previewCalendarMonth: (payload) => postInternal('/internal/engine/calendar/preview-month', payload, 30_000),
    computeTamilDate: (payload) => postInternal('/internal/engine/tamil-date', payload, 15_000),
    getPredictionRules: () => getInternal('/internal/engine/predictions/rules', 10_000),
    generatePredictions: (payload) => postInternal('/internal/engine/predictions/generate', payload, 90_000),
    generatePredictionsBatch: (payload) =>
      postInternal('/internal/engine/predictions/generate-batch', payload, 240_000) as Promise<{
        count: number;
        bundles: Record<string, unknown>[];
      }>,
  };
}
