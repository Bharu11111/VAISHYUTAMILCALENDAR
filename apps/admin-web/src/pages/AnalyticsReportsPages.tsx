import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Laptop,
  Lock,
  MapPin,
  MonitorSmartphone,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { resolveAnalyticsApiBaseUrl } from '@mithra/analytics-sdk';
import { getStoredStaffToken } from '@mithra/api-client';
import { DATE_PRESET_OPTIONS, formatIstDateTime } from '@mithra/shared-utils';
import type { DateFilterPreset } from '@mithra/shared-utils';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import { useAdminStore } from '../store/useAdminStore';

type PlatformFilter = 'ALL' | 'WEBSITE' | 'ANDROID_APP';
type AnalyticsPreset = Exclude<DateFilterPreset, 'all'>;

interface LiveSessionItem {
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

interface LivePresenceSnapshot {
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

// ============================================================================
// SELF-HOSTED ANALYTICS API CLIENT HELPERS (MySQL + Fastify + SSE)
// ============================================================================

function getAnalyticsHeaders(staffId: string): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Mithra-Staff-Id': staffId,
  };
  const token = getStoredStaffToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchAnalyticsJson<T>(
  path: string,
  staffId: string,
  opts?: { method?: string; body?: unknown }
): Promise<T> {
  const base = resolveAnalyticsApiBaseUrl();
  const headers = getAnalyticsHeaders(staffId);
  if (opts?.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${path}`, {
    method: opts?.method || 'GET',
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let parsed: { ok?: boolean; data?: T; error?: { code?: string; message?: string } } = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Analytics backend returned non-JSON response (HTTP ${res.status}).`);
  }
  if (!res.ok || !parsed.ok) {
    throw new Error(parsed.error?.message || `Analytics request failed (HTTP ${res.status}).`);
  }
  return parsed.data as T;
}

async function downloadAnalyticsExport(
  staffId: string,
  reportType: 'traffic' | 'platforms' | 'devices' | 'locations' | 'timeseries',
  format: 'csv' | 'excel' | 'pdf',
  preset: AnalyticsPreset,
  platform: PlatformFilter,
  customFrom?: string,
  customTo?: string
): Promise<void> {
  const base = resolveAnalyticsApiBaseUrl();
  const qs = new URLSearchParams({ reportType, format, preset, platform });
  if (preset === 'custom' && customFrom && customTo) {
    qs.set('from', customFrom);
    qs.set('to', customTo);
  }
  const res = await fetch(`${base}/api/analytics/v1/admin/reports/export?${qs.toString()}`, {
    headers: getAnalyticsHeaders(staffId),
  });
  if (!res.ok) {
    throw new Error(`Export failed (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const ext = format === 'excel' ? 'xls' : format;
  const a = document.createElement('a');
  a.href = url;
  a.download = `vaishyu_analytics_${reportType}_${preset}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function formatUtcToIst(val: string | null | undefined): string {
  if (!val) return 'No heartbeat yet';
  const normalized = val.includes('T') ? val : `${val.replace(' ', 'T')}Z`;
  return formatIstDateTime(normalized);
}

// ============================================================================
// SHARED UI GUARDS, SSE LIVE STREAM HOOK & FILTER / EXPORT BAR
// ============================================================================

function AnalyticsAccessDenied({ requireSuperAdmin = false }: { requireSuperAdmin?: boolean }) {
  return (
    <MithraCard ornate className="p-6 text-center space-y-2">
      <Lock className="mx-auto h-8 w-8 text-[#991B1B]" />
      <h2 className="font-serif text-lg font-bold text-[#0F3D2E]">
        403 — Restricted Analytics Module
      </h2>
      <p className="mx-auto max-w-md text-xs text-[#5C665E]">
        {requireSuperAdmin
          ? 'Only Super Admin can modify Enterprise Analytics Settings, Excluded IPs, and Data Retention policies.'
          : 'Only authorized Admin roles with analytics_reports:view permission can access Live Analytics & Visitor Tracking reports.'}
      </p>
    </MithraCard>
  );
}

function HonestConnectionErrorBanner({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#B91C1C]/45 bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
      <div className="flex items-start gap-2.5">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" />
        <div>
          <div className="font-serif text-sm font-bold">
            Analytics Backend / MySQL Database Unreachable
          </div>
          <p className="mt-0.5 leading-relaxed">
            {error} — Real analytics metrics cannot be verified while disconnected, so zero or
            placeholder values are NOT displayed as real results.
          </p>
        </div>
      </div>
      <MithraButton variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" /> Retry Connection
      </MithraButton>
    </div>
  );
}

/**
 * Real-time SSE Live Presence Hook with automatic exponential backoff reconnection
 * AND 10-second REST polling fallback if SSE drops.
 */
function useLivePresenceStream(staffId: string, platform: PlatformFilter, enabled: boolean) {
  const [snapshot, setSnapshot] = useState<LivePresenceSnapshot | null>(null);
  const [mode, setMode] = useState<'CONNECTING' | 'SSE_LIVE' | 'POLLING_FALLBACK' | 'DISCONNECTED'>('CONNECTING');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const retryAttemptRef = useRef(0);

  const pollOnce = useCallback(async () => {
    if (!enabled) return;
    try {
      const data = await fetchAnalyticsJson<LivePresenceSnapshot>(
        `/api/analytics/v1/admin/live/overview?platform=${encodeURIComponent(platform)}`,
        staffId
      );
      setSnapshot(data);
      setError(null);
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Analytics API');
      setSnapshot(null);
      setMode('DISCONNECTED');
      setLoading(false);
    }
  }, [enabled, platform, staffId]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let pollTimer: number | null = null;

    const startPollingFallback = () => {
      if (pollTimer !== null) return;
      void pollOnce();
      pollTimer = window.setInterval(() => void pollOnce(), 10_000);
    };

    const stopPollingFallback = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const connectSse = () => {
      if (!active) return;
      const base = resolveAnalyticsApiBaseUrl();
      const qs = new URLSearchParams({ platform, staffId });
      const tok = getStoredStaffToken();
      if (tok) qs.set('token', tok);

      try {
        es = new EventSource(`${base}/api/analytics/v1/admin/live/stream?${qs.toString()}`);

        es.addEventListener('live_update', (ev) => {
          if (!active) return;
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as LivePresenceSnapshot;
            retryAttemptRef.current = 0;
            stopPollingFallback();
            setSnapshot(parsed);
            setError(null);
            setMode('SSE_LIVE');
            setLoading(false);
          } catch {
            // ignore malformed frame
          }
        });

        es.addEventListener('live_error', (ev) => {
          if (!active) return;
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as { message?: string };
            setError(parsed.message || 'Live analytics database error');
            setSnapshot(null);
            setMode('DISCONNECTED');
            setLoading(false);
          } catch {
            // ignore
          }
        });

        es.onerror = () => {
          if (!active) return;
          es?.close();
          es = null;
          setMode('POLLING_FALLBACK');
          startPollingFallback();
          retryAttemptRef.current = Math.min(retryAttemptRef.current + 1, 5);
          const delayMs = Math.min(15_000, 2000 * Math.pow(2, retryAttemptRef.current - 1));
          reconnectTimer = window.setTimeout(connectSse, delayMs);
        };
      } catch {
        setMode('POLLING_FALLBACK');
        startPollingFallback();
      }
    };

    void pollOnce();
    connectSse();

    return () => {
      active = false;
      if (es) es.close();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      stopPollingFallback();
    };
  }, [enabled, platform, staffId, pollOnce]);

  return { snapshot, mode, error, loading, refresh: pollOnce };
}

function AnalyticsFilterExportBar({
  preset,
  onPresetChange,
  customFrom,
  onCustomFromChange,
  customTo,
  onCustomToChange,
  platform,
  onPlatformChange,
  hidePlatform = false,
  onRefresh,
  loading,
  reportType,
  canExport,
}: {
  preset: AnalyticsPreset;
  onPresetChange: (p: AnalyticsPreset) => void;
  customFrom: string;
  onCustomFromChange: (v: string) => void;
  customTo: string;
  onCustomToChange: (v: string) => void;
  platform: PlatformFilter;
  onPlatformChange: (p: PlatformFilter) => void;
  hidePlatform?: boolean;
  onRefresh: () => void;
  loading: boolean;
  reportType?: 'traffic' | 'platforms' | 'devices' | 'locations' | 'timeseries';
  canExport?: boolean;
}) {
  const { currentStaffId, showToast } = useAdminStore();
  const [exporting, setExporting] = useState<'csv' | 'excel' | 'pdf' | null>(null);

  const handleExport = async (fmt: 'csv' | 'excel' | 'pdf') => {
    if (!reportType) return;
    setExporting(fmt);
    try {
      await downloadAnalyticsExport(currentStaffId, reportType, fmt, preset, platform, customFrom, customTo);
      showToast(`Downloaded ${fmt.toUpperCase()} analytics report.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="rounded-2xl border border-[#E6DEC8] bg-white p-3.5 text-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => onPresetChange(e.target.value as AnalyticsPreset)}
            className="rounded-xl border border-[#C59B27]/60 bg-[#FDFBF4] px-3 py-1.5 font-bold text-[#0F3D2E]"
            aria-label="IST Date Filter"
          >
            {DATE_PRESET_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label} (IST)
              </option>
            ))}
          </select>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => onCustomFromChange(e.target.value)}
                className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5 font-semibold text-[#0F3D2E]"
              />
              <span className="text-[#5C665E]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => onCustomToChange(e.target.value)}
                className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5 font-semibold text-[#0F3D2E]"
              />
            </div>
          )}

          {!hidePlatform && (
            <select
              value={platform}
              onChange={(e) => onPlatformChange(e.target.value as PlatformFilter)}
              className="rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-1.5 font-semibold text-[#0F3D2E]"
              aria-label="Platform Filter"
            >
              <option value="ALL">All Platforms (Web + Android)</option>
              <option value="WEBSITE">Website Only</option>
              <option value="ANDROID_APP">Android App Only</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <MithraButton variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>

          {reportType && canExport && (
            <>
              <MithraButton
                variant="outline"
                size="sm"
                disabled={exporting !== null}
                onClick={() => void handleExport('csv')}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </MithraButton>
              <MithraButton
                variant="outline"
                size="sm"
                disabled={exporting !== null}
                onClick={() => void handleExport('excel')}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </MithraButton>
              <MithraButton
                variant="gold"
                size="sm"
                disabled={exporting !== null}
                onClick={() => void handleExport('pdf')}
              >
                <FileText className="h-3.5 w-3.5" /> PDF
              </MithraButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone = 'emerald',
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'emerald' | 'gold' | 'sky';
}) {
  const cls =
    tone === 'gold'
      ? 'border-[#C59B27]/60 bg-gradient-to-br from-[#FBF3DC] to-[#FDFBF4]'
      : tone === 'sky'
        ? 'border-sky-200 bg-sky-50/60'
        : 'border-[#E6DEC8] bg-white';
  return (
    <div className={`rounded-2xl border p-4 shadow-xs ${cls}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#5C665E]">{label}</div>
      <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[#5C665E]">{sub}</div>}
    </div>
  );
}

// ============================================================================
// 1. LIVE OVERVIEW DASHBOARD (SSE Real-Time + Polling Fallback)
// ============================================================================

export function AnalyticsLiveOverviewPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');

  const { snapshot, mode, error, loading, refresh } = useLivePresenceStream(currentStaffId, platform, canView);

  if (!canView) return <AnalyticsAccessDenied />;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Live Analytics Overview (Self-Hosted MySQL + SSE)"
        subtitle="Real-time deduplicated Website & Capacitor Android visitor presence — 30s heartbeat, 90s online window, zero fake data."
      />

      {/* Live Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              mode === 'SSE_LIVE'
                ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                : mode === 'POLLING_FALLBACK'
                  ? 'border-amber-300 bg-amber-100 text-amber-800'
                  : 'border-red-300 bg-red-100 text-red-800'
            }`}
          >
            {mode === 'SSE_LIVE' ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                SSE LIVE STREAM
              </>
            ) : mode === 'POLLING_FALLBACK' ? (
              <>
                <Wifi className="h-3.5 w-3.5" /> POLLING FALLBACK (10s)
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" /> DISCONNECTED
              </>
            )}
          </span>

          {snapshot && (
            <>
              <span className="text-[#5C665E]">
                Last Update: <b className="text-[#0F3D2E]">{snapshot.lastAnalyticsUpdateIst}</b>
              </span>
              <span className="text-[#5C665E]">
                Last Heartbeat: <b className="text-[#0F3D2E]">{formatUtcToIst(snapshot.lastHeartbeatReceivedAt)}</b>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as PlatformFilter)}
            className="rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-1.5 font-semibold text-[#0F3D2E]"
          >
            <option value="ALL">All Platforms</option>
            <option value="WEBSITE">Website Only</option>
            <option value="ANDROID_APP">Android App Only</option>
          </select>
          <MithraButton variant="outline" size="sm" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
        </div>
      </div>

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void refresh()} />}

      {!error && snapshot && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label="Currently Online Visitors"
              value={snapshot.totalOnlineVisitors}
              sub={`${snapshot.activeSessionsCount} active sessions (${snapshot.onlineThresholdSeconds}s window)`}
              tone="gold"
            />
            <MetricCard
              label="Website Live Visitors"
              value={snapshot.websiteOnlineVisitors}
              sub="Active browser sessions"
            />
            <MetricCard
              label="Android App Live Visitors"
              value={snapshot.androidOnlineVisitors}
              sub="Foreground Capacitor sessions"
            />
            <MetricCard
              label="Today's Unique Visitors (IST)"
              value={snapshot.todayUniqueVisitors}
              sub={`New: ${snapshot.todayNewVisitors} · Returning: ${snapshot.todayReturningVisitors}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricCard label="Today's Total Page Views" value={snapshot.todayTotalPageViews} tone="sky" />
            <MetricCard label="Today's New Visitors" value={snapshot.todayNewVisitors} />
            <MetricCard label="Today's Returning Visitors" value={snapshot.todayReturningVisitors} />
          </div>

          <MithraCard className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Most Viewed Pages Today (IST)</h3>
              <PillBadge tone="green">MySQL Live Telemetry</PillBadge>
            </div>
            {snapshot.mostViewedPagesToday.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#5C665E]">
                No page views recorded yet today. Genuine visits from Website & Android App appear automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Page Name</th>
                      <th className="py-2">Route</th>
                      <th className="py-2 text-right">Page Views</th>
                      <th className="py-2 text-right">Unique Visitors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {snapshot.mostViewedPagesToday.map((p) => (
                      <tr key={p.routePath}>
                        <td className="py-2 font-bold text-[#0F3D2E]">{p.pageName}</td>
                        <td className="py-2 font-mono text-[11px] text-[#5C665E]">{p.routePath}</td>
                        <td className="py-2 text-right font-bold text-[#0F3D2E]">{p.views}</td>
                        <td className="py-2 text-right">{p.uniqueVisitors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </MithraCard>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 2. LIVE VISITORS TABLE (Real-Time SSE Sessions)
// ============================================================================

export function AnalyticsLiveVisitorsPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');

  const { snapshot, mode, error, loading, refresh } = useLivePresenceStream(currentStaffId, platform, canView);

  if (!canView) return <AnalyticsAccessDenied />;

  const sessions = snapshot?.activeSessions ?? [];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Live Active Visitors"
        subtitle="Anonymous deduplicated online sessions (zero PII). Sessions expire automatically after the configured threshold."
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6DEC8] bg-white p-3 text-xs">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-700" />
          <span className="font-bold text-[#0F3D2E]">
            {mode === 'SSE_LIVE' ? 'SSE Stream Connected' : mode === 'POLLING_FALLBACK' ? 'Polling (10s)' : 'Offline'}
          </span>
          {snapshot && (
            <span className="text-[#5C665E]">
              · Active Sessions: <b className="text-[#0F3D2E]">{sessions.length}</b>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as PlatformFilter)}
            className="rounded-xl border border-[#DED6C1] bg-[#FDFBF4] px-3 py-1.5 font-semibold text-[#0F3D2E]"
          >
            <option value="ALL">All Platforms</option>
            <option value="WEBSITE">Website Only</option>
            <option value="ANDROID_APP">Android App Only</option>
          </select>
          <MithraButton variant="outline" size="sm" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
        </div>
      </div>

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void refresh()} />}

      {!error && (
        <MithraCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
                <tr>
                  <th className="px-4 py-3">Anonymous Session</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">Current Page</th>
                  <th className="px-4 py-3">Device / OS / Browser</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Last Activity (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] bg-white">
                {sessions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                      No active online visitors right now.
                    </td>
                  </tr>
                ) : (
                  sessions.map((s) => (
                    <tr key={s.sessionId} className="hover:bg-[#FDFBF4]">
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-[11px] font-bold text-[#0F3D2E]">{s.sessionId}</div>
                        <div className="font-mono text-[10px] text-[#5C665E]">Visitor: {s.visitorId}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <PillBadge tone={s.platform === 'ANDROID_APP' ? 'gold' : 'green'}>
                          {s.platform === 'ANDROID_APP' ? `Android ${s.appVersion || ''}` : 'Website'}
                        </PillBadge>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#0F3D2E]">{s.currentPageName}</div>
                        <div className="font-mono text-[10px] text-[#5C665E]">{s.currentPath}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F3D2E]">{s.deviceCategory}</div>
                        <div className="text-[11px] text-[#5C665E]">
                          {s.osCategory} · {s.browserCategory}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F3D2E]">
                        {formatDuration(s.durationSeconds)} ({s.pageViewsCount} views)
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-[#5C665E]">
                        {formatUtcToIst(s.lastHeartbeatAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </MithraCard>
      )}
    </div>
  );
}

// ============================================================================
// 3. TRAFFIC & PAGE REPORTS
// ============================================================================

export function AnalyticsTrafficPagesReportPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const canExport = hasPermission('analytics_reports', 'export');

  const [preset, setPreset] = useState<AnalyticsPreset>('last_7_days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canView) return;
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ preset, platform });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetchAnalyticsJson<Record<string, unknown>>(
        `/api/analytics/v1/admin/reports/traffic?${qs.toString()}`,
        currentStaffId
      );
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load traffic report');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [canView, preset, customFrom, customTo, platform, currentStaffId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canView) return <AnalyticsAccessDenied />;

  const eng = (data?.engagement ?? {}) as Record<string, number>;
  const popular = (data?.popularPages ?? []) as Array<Record<string, unknown>>;
  const landing = (data?.landingPages ?? []) as Array<Record<string, unknown>>;
  const sources = (data?.trafficSources ?? []) as Array<Record<string, unknown>>;
  const referrers = (data?.referrers ?? []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Traffic & Page Reports"
        subtitle="Popular pages, landing pages, traffic sources, referrers, and engagement metrics from MySQL."
      />
      <AnalyticsFilterExportBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        platform={platform}
        onPlatformChange={setPlatform}
        onRefresh={() => void load()}
        loading={loading}
        reportType="traffic"
        canExport={canExport}
      />

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void load()} />}

      {!error && data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <MetricCard label="Total Page Views" value={eng.totalPageViews ?? 0} tone="gold" />
            <MetricCard label="Unique Visitors" value={eng.uniqueVisitors ?? 0} />
            <MetricCard label="Sessions" value={eng.totalSessions ?? 0} />
            <MetricCard label="Avg Duration" value={formatDuration(eng.avgSessionDurationSeconds ?? 0)} />
            <MetricCard label="Pages / Session" value={eng.pagesPerSession ?? 0} />
            <MetricCard label="Bounce Rate" value={`${eng.bounceRatePct ?? 0}%`} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <MithraCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Popular Pages</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Page</th>
                      <th className="py-2 text-right">Views</th>
                      <th className="py-2 text-right">Visitors</th>
                      <th className="py-2 text-right">Web / App</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {popular.length === 0 ? (
                      <tr><td colSpan={4} className="py-6 text-center text-[#5C665E]">No page views recorded in range.</td></tr>
                    ) : (
                      popular.map((p) => (
                        <tr key={String(p.routePath)}>
                          <td className="py-2">
                            <div className="font-bold text-[#0F3D2E]">{String(p.pageName)}</div>
                            <div className="font-mono text-[10px] text-[#5C665E]">{String(p.routePath)}</div>
                          </td>
                          <td className="py-2 text-right font-bold">{Number(p.pageViews)}</td>
                          <td className="py-2 text-right">{Number(p.uniqueVisitors)}</td>
                          <td className="py-2 text-right text-[#5C665E]">
                            {Number(p.websiteViews)} / {Number(p.androidViews)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </MithraCard>

            <MithraCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Landing Pages</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                    <tr>
                      <th className="py-2">Landing Page</th>
                      <th className="py-2 text-right">Entries</th>
                      <th className="py-2 text-right">Avg Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9D8]">
                    {landing.length === 0 ? (
                      <tr><td colSpan={3} className="py-6 text-center text-[#5C665E]">No landing sessions in range.</td></tr>
                    ) : (
                      landing.map((l) => (
                        <tr key={String(l.landingPath)}>
                          <td className="py-2 font-bold text-[#0F3D2E]">{String(l.landingPageName)} <span className="font-mono text-[10px] font-normal text-[#5C665E]">({String(l.landingPath)})</span></td>
                          <td className="py-2 text-right font-bold">{Number(l.entries)}</td>
                          <td className="py-2 text-right">{formatDuration(Number(l.avgDurationSeconds))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </MithraCard>

            <MithraCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Traffic Sources</h3>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                  <tr>
                    <th className="py-2">Source</th>
                    <th className="py-2 text-right">Sessions</th>
                    <th className="py-2 text-right">Visitors</th>
                    <th className="py-2 text-right">Page Views</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9D8]">
                  {sources.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-[#5C665E]">No traffic sources yet.</td></tr>
                  ) : (
                    sources.map((s) => (
                      <tr key={String(s.source)}>
                        <td className="py-2 font-bold text-[#0F3D2E]">{String(s.source)}</td>
                        <td className="py-2 text-right">{Number(s.sessions)}</td>
                        <td className="py-2 text-right">{Number(s.uniqueVisitors)}</td>
                        <td className="py-2 text-right font-bold">{Number(s.pageViews)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </MithraCard>

            <MithraCard className="p-4">
              <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Top Referrers</h3>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                  <tr>
                    <th className="py-2">Referrer Domain</th>
                    <th className="py-2 text-right">Sessions</th>
                    <th className="py-2 text-right">Page Views</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9D8]">
                  {referrers.length === 0 ? (
                    <tr><td colSpan={3} className="py-6 text-center text-[#5C665E]">No external referrers in range.</td></tr>
                  ) : (
                    referrers.map((r) => (
                      <tr key={String(r.domain)}>
                        <td className="py-2 font-semibold text-[#0F3D2E]">{String(r.domain)}</td>
                        <td className="py-2 text-right">{Number(r.sessions)}</td>
                        <td className="py-2 text-right font-bold">{Number(r.pageViews)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </MithraCard>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 4. WEBSITE VS ANDROID APP COMPARISON
// ============================================================================

export function AnalyticsWebsiteVsAppPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const canExport = hasPermission('analytics_reports', 'export');

  const [preset, setPreset] = useState<AnalyticsPreset>('last_30_days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canView) return;
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetchAnalyticsJson<Record<string, unknown>>(
        `/api/analytics/v1/admin/reports/platforms?${qs.toString()}`,
        currentStaffId
      );
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform report');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [canView, preset, customFrom, customTo, currentStaffId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canView) return <AnalyticsAccessDenied />;

  const web = (data?.website ?? {}) as Record<string, number>;
  const app = (data?.android ?? {}) as Record<string, number>;
  const daily = (data?.dailyComparison ?? []) as Array<Record<string, unknown>>;
  const monthly = (data?.monthlyComparison ?? []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Website vs Android App Analytics"
        subtitle="Strict platform separation: visitors, page views, daily & monthly trends, and retention comparison."
      />
      <AnalyticsFilterExportBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        platform="ALL"
        onPlatformChange={() => {}}
        hidePlatform
        onRefresh={() => void load()}
        loading={loading}
        reportType="platforms"
        canExport={canExport}
      />

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void load()} />}

      {!error && data && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <MithraCard className="p-5 border-[#0F3D2E]/30">
              <div className="flex items-center gap-2 font-serif text-base font-bold text-[#0F3D2E]">
                <Globe className="h-5 w-5 text-[#C59B27]" /> Website Platform
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>Visitors: <b className="text-base text-[#0F3D2E]">{web.uniqueVisitors ?? 0}</b></div>
                <div>Page Views: <b className="text-base text-[#0F3D2E]">{web.pageViews ?? 0}</b></div>
                <div>Sessions: <b>{web.sessions ?? 0}</b></div>
                <div>Retention: <b className="text-emerald-700">{web.retentionRatePct ?? 0}%</b></div>
                <div>Avg Session: <b>{formatDuration(web.avgDurationSeconds ?? 0)}</b></div>
                <div>Returning: <b>{web.returningVisitors ?? 0}</b></div>
              </div>
            </MithraCard>

            <MithraCard className="p-5 border-[#C59B27]/60 bg-[#FDFBF4]">
              <div className="flex items-center gap-2 font-serif text-base font-bold text-[#0F3D2E]">
                <Smartphone className="h-5 w-5 text-[#C59B27]" /> Capacitor Android App
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>Visitors: <b className="text-base text-[#0F3D2E]">{app.uniqueVisitors ?? 0}</b></div>
                <div>Screen Views: <b className="text-base text-[#0F3D2E]">{app.pageViews ?? 0}</b></div>
                <div>Sessions: <b>{app.sessions ?? 0}</b></div>
                <div>Retention: <b className="text-emerald-700">{app.retentionRatePct ?? 0}%</b></div>
                <div>Avg Session: <b>{formatDuration(app.avgDurationSeconds ?? 0)}</b></div>
                <div>Returning: <b>{app.returningVisitors ?? 0}</b></div>
              </div>
            </MithraCard>
          </div>

          <MithraCard className="p-4">
            <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Daily Comparison (IST)</h3>
            {daily.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#5C665E]">No daily platform records in range.</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                    <XAxis dataKey="dateIst" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="websiteVisitors" name="Website Visitors" fill="#0F3D2E" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="androidVisitors" name="Android Visitors" fill="#C59B27" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </MithraCard>

          <MithraCard className="p-4">
            <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Monthly Comparison (IST)</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                <tr>
                  <th className="py-2">Month</th>
                  <th className="py-2 text-right">Website Visitors</th>
                  <th className="py-2 text-right">Android Visitors</th>
                  <th className="py-2 text-right">Website Views</th>
                  <th className="py-2 text-right">Android Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8]">
                {monthly.length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-[#5C665E]">No monthly data yet.</td></tr>
                ) : (
                  monthly.map((m) => (
                    <tr key={String(m.monthIst)}>
                      <td className="py-2 font-bold text-[#0F3D2E]">{String(m.monthIst)}</td>
                      <td className="py-2 text-right">{Number(m.websiteVisitors)}</td>
                      <td className="py-2 text-right">{Number(m.androidVisitors)}</td>
                      <td className="py-2 text-right font-semibold">{Number(m.websitePageViews)}</td>
                      <td className="py-2 text-right font-semibold">{Number(m.androidPageViews)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </MithraCard>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 5. DEVICE, OS & BROWSER REPORTS
// ============================================================================

export function AnalyticsDeviceReportsPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const canExport = hasPermission('analytics_reports', 'export');

  const [preset, setPreset] = useState<AnalyticsPreset>('last_7_days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canView) return;
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ preset, platform });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetchAnalyticsJson<Record<string, unknown>>(
        `/api/analytics/v1/admin/reports/devices?${qs.toString()}`,
        currentStaffId
      );
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load device report');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [canView, preset, customFrom, customTo, platform, currentStaffId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canView) return <AnalyticsAccessDenied />;

  const devices = (data?.devices ?? []) as Array<Record<string, unknown>>;
  const osList = (data?.operatingSystems ?? []) as Array<Record<string, unknown>>;
  const browsers = (data?.browsers ?? []) as Array<Record<string, unknown>>;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Device, Operating System & Browser Reports"
        subtitle="Mobile, Desktop, Tablet distribution along with OS and browser categories."
      />
      <AnalyticsFilterExportBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        platform={platform}
        onPlatformChange={setPlatform}
        onRefresh={() => void load()}
        loading={loading}
        reportType="devices"
        canExport={canExport}
      />

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void load()} />}

      {!error && data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <MithraCard className="p-4">
            <h3 className="mb-3 flex items-center gap-1.5 font-serif text-sm font-bold text-[#0F3D2E]">
              <MonitorSmartphone className="h-4 w-4 text-[#C59B27]" /> Device Categories
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                <tr><th className="py-2">Device</th><th className="py-2 text-right">Sessions</th><th className="py-2 text-right">Views</th></tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8]">
                {devices.length === 0 ? <tr><td colSpan={3} className="py-6 text-center text-[#5C665E]">No records</td></tr> : devices.map((d) => (
                  <tr key={String(d.deviceCategory)}>
                    <td className="py-2 font-bold text-[#0F3D2E]">{String(d.deviceCategory)}</td>
                    <td className="py-2 text-right">{Number(d.sessions)}</td>
                    <td className="py-2 text-right font-bold">{Number(d.pageViews)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </MithraCard>

          <MithraCard className="p-4">
            <h3 className="mb-3 flex items-center gap-1.5 font-serif text-sm font-bold text-[#0F3D2E]">
              <Laptop className="h-4 w-4 text-[#C59B27]" /> Operating Systems
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                <tr><th className="py-2">OS</th><th className="py-2 text-right">Sessions</th><th className="py-2 text-right">Views</th></tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8]">
                {osList.length === 0 ? <tr><td colSpan={3} className="py-6 text-center text-[#5C665E]">No records</td></tr> : osList.map((o) => (
                  <tr key={String(o.osCategory)}>
                    <td className="py-2 font-bold text-[#0F3D2E]">{String(o.osCategory)}</td>
                    <td className="py-2 text-right">{Number(o.sessions)}</td>
                    <td className="py-2 text-right font-bold">{Number(o.pageViews)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </MithraCard>

          <MithraCard className="p-4">
            <h3 className="mb-3 flex items-center gap-1.5 font-serif text-sm font-bold text-[#0F3D2E]">
              <Globe className="h-4 w-4 text-[#C59B27]" /> Browsers
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] text-[#5C665E]">
                <tr><th className="py-2">Browser</th><th className="py-2 text-right">Sessions</th><th className="py-2 text-right">Views</th></tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8]">
                {browsers.length === 0 ? <tr><td colSpan={3} className="py-6 text-center text-[#5C665E]">No records</td></tr> : browsers.map((b) => (
                  <tr key={String(b.browserCategory)}>
                    <td className="py-2 font-bold text-[#0F3D2E]">{String(b.browserCategory)}</td>
                    <td className="py-2 text-right">{Number(b.sessions)}</td>
                    <td className="py-2 text-right font-bold">{Number(b.pageViews)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </MithraCard>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. LOCATION REPORTS (Privacy-Conscious Approximate IP Geolocation Only)
// ============================================================================

export function AnalyticsLocationReportsPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const canExport = hasPermission('analytics_reports', 'export');

  const [preset, setPreset] = useState<AnalyticsPreset>('last_7_days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');
  const [locations, setLocations] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canView) return;
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ preset, platform });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetchAnalyticsJson<{ locations: Array<Record<string, unknown>> }>(
        `/api/analytics/v1/admin/reports/locations?${qs.toString()}`,
        currentStaffId
      );
      setLocations(res.locations || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load location report');
    } finally {
      setLoading(false);
    }
  }, [canView, preset, customFrom, customTo, platform, currentStaffId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canView) return <AnalyticsAccessDenied />;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Approximate Location Reports"
        subtitle="Country, State, and City visitor distribution from privacy-safe reverse-proxy GeoIP headers (zero GPS collected)."
      />
      <AnalyticsFilterExportBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        platform={platform}
        onPlatformChange={setPlatform}
        onRefresh={() => void load()}
        loading={loading}
        reportType="locations"
        canExport={canExport}
      />

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void load()} />}

      {!error && (
        <MithraCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0F3D2E] text-[#FBF3DC]">
                <tr>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">State / Region</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3 text-right">Unique Visitors</th>
                  <th className="px-4 py-3 text-right">Sessions</th>
                  <th className="px-4 py-3 text-right">Page Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] bg-white">
                {locations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#5C665E]">
                      No location records found in the selected IST date range.
                    </td>
                  </tr>
                ) : (
                  locations.map((l, idx) => (
                    <tr key={`${l.countryCode}-${l.stateName}-${l.cityName}-${idx}`} className="hover:bg-[#FDFBF4]">
                      <td className="px-4 py-2.5 font-bold text-[#0F3D2E]">{String(l.countryCode)}</td>
                      <td className="px-4 py-2.5">{String(l.stateName)}</td>
                      <td className="px-4 py-2.5">{String(l.cityName)}</td>
                      <td className="px-4 py-2.5 text-right font-bold">{Number(l.uniqueVisitors)}</td>
                      <td className="px-4 py-2.5 text-right">{Number(l.sessions)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-[#0F3D2E]">{Number(l.pageViews)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </MithraCard>
      )}
    </div>
  );
}

// ============================================================================
// 7. HOURLY, DAILY, WEEKLY, MONTHLY & YEARLY REPORTS (IST)
// ============================================================================

export function AnalyticsHourlyDailyReportsPage() {
  const { hasPermission, currentStaffId } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const canExport = hasPermission('analytics_reports', 'export');

  const [preset, setPreset] = useState<AnalyticsPreset>('last_7_days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [platform, setPlatform] = useState<PlatformFilter>('ALL');
  const [granularity, setGranularity] = useState<'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('hourly');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canView) return;
    if (preset === 'custom' && (!customFrom || !customTo)) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ preset, platform });
      if (preset === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetchAnalyticsJson<Record<string, unknown>>(
        `/api/analytics/v1/admin/reports/timeseries?${qs.toString()}`,
        currentStaffId
      );
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load time-series report');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [canView, preset, customFrom, customTo, platform, currentStaffId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canView) return <AnalyticsAccessDenied />;

  const series = ((data?.[granularity] ?? []) as Array<Record<string, unknown>>);
  const xKey = granularity === 'hourly' ? 'label' : 'bucket';

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Hourly, Daily, Weekly, Monthly & Yearly Traffic (IST)"
        subtitle="All time-series aggregations computed strictly in Asia/Kolkata (IST) from UTC MySQL records."
      />
      <AnalyticsFilterExportBar
        preset={preset}
        onPresetChange={setPreset}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        platform={platform}
        onPlatformChange={setPlatform}
        onRefresh={() => void load()}
        loading={loading}
        reportType="timeseries"
        canExport={canExport}
      />

      <div className="flex flex-wrap gap-1.5">
        {(['hourly', 'daily', 'weekly', 'monthly', 'yearly'] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGranularity(g)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize ${
              granularity === g
                ? 'bg-[#0F3D2E] text-[#FBF3DC]'
                : 'border border-[#DED6C1] bg-white text-[#0F3D2E]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void load()} />}

      {!error && data && (
        <>
          <MithraCard className="p-4">
            <h3 className="mb-3 font-serif text-sm font-bold capitalize text-[#0F3D2E]">
              {granularity} Traffic Chart (IST)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE9D8" />
                  <XAxis dataKey={xKey} tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="pageViews" name="Page Views" fill="#0F3D2E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="uniqueVisitors" name="Unique Visitors" fill="#C59B27" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </MithraCard>

          <MithraCard className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FDFBF4] text-[#5C665E]">
                <tr>
                  <th className="px-4 py-2.5 capitalize">{granularity} Bucket (IST)</th>
                  <th className="px-4 py-2.5 text-right">Unique Visitors</th>
                  <th className="px-4 py-2.5 text-right">Page Views</th>
                  {granularity !== 'hourly' && <th className="px-4 py-2.5 text-right">Sessions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] bg-white">
                {series.map((r) => (
                  <tr key={String(r[xKey])}>
                    <td className="px-4 py-2 font-bold text-[#0F3D2E]">{String(r[xKey])}</td>
                    <td className="px-4 py-2 text-right">{Number(r.uniqueVisitors)}</td>
                    <td className="px-4 py-2 text-right font-bold">{Number(r.pageViews)}</td>
                    {granularity !== 'hourly' && <td className="px-4 py-2 text-right">{Number(r.sessions ?? 0)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </MithraCard>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 8. ENTERPRISE ANALYTICS SETTINGS PAGE (Super Admin Only + Health Diagnostics)
// ============================================================================

export function AnalyticsSettingsPage() {
  const { hasPermission, currentStaffId, staffUsers, roles, showToast } = useAdminStore();
  const canView = hasPermission('analytics_reports', 'view');
  const currentStaff = staffUsers.find((u) => u.id === currentStaffId) ?? staffUsers[0];
  const currentRole = roles.find((r) => r.id === currentStaff?.roleId);
  const isSuperAdmin = currentRole?.name?.toLowerCase().includes('super admin') || currentStaffId === 'staff-01';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [excludedIps, setExcludedIps] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [newIp, setNewIp] = useState('');
  const [newIpLabel, setNewIpLabel] = useState('');
  const [newIpType, setNewIpType] = useState<'ADMIN' | 'STAFF' | 'OFFICE' | 'BOT' | 'CUSTOM'>('ADMIN');

  const [form, setForm] = useState({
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
  });

  const loadSettings = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const res = await fetchAnalyticsJson<{
        settings: typeof form;
        excludedIps: Array<Record<string, unknown>>;
        health: Record<string, unknown>;
        auditLogs: Array<Record<string, unknown>>;
      }>('/api/analytics/v1/admin/settings', currentStaffId);
      setForm(res.settings);
      setExcludedIps(res.excludedIps || []);
      setHealth(res.health || null);
      setAuditLogs(res.auditLogs || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics settings');
    } finally {
      setLoading(false);
    }
  }, [canView, currentStaffId]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  if (!canView) return <AnalyticsAccessDenied />;
  if (!isSuperAdmin) return <AnalyticsAccessDenied requireSuperAdmin />;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetchAnalyticsJson('/api/analytics/v1/admin/settings', currentStaffId, {
        method: 'PUT',
        body: form,
      });
      showToast('Enterprise Analytics Settings saved and audited.');
      await loadSettings();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAddIp = async () => {
    if (!newIp.trim()) return;
    try {
      await fetchAnalyticsJson('/api/analytics/v1/admin/excluded-ips', currentStaffId, {
        method: 'POST',
        body: { ipOrCidr: newIp.trim(), label: newIpLabel.trim(), exclusionType: newIpType },
      });
      setNewIp('');
      setNewIpLabel('');
      showToast('Excluded IP added.');
      await loadSettings();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Add IP failed');
    }
  };

  const handleRemoveIp = async (id: number) => {
    try {
      await fetchAnalyticsJson(`/api/analytics/v1/admin/excluded-ips/${id}`, currentStaffId, {
        method: 'DELETE',
      });
      showToast('Excluded IP removed.');
      await loadSettings();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Remove IP failed');
    }
  };

  const handleRunRetention = async () => {
    try {
      const res = await fetchAnalyticsJson<Record<string, unknown>>(
        '/api/analytics/v1/admin/retention/run',
        currentStaffId,
        { method: 'POST' }
      );
      showToast(
        `Retention cleanup done: removed ${Number(res.deletedPageViews ?? 0)} pageviews, ${Number(res.deletedSessions ?? 0)} old sessions.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retention job failed');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Enterprise Analytics Settings & System Health"
        subtitle="Super Admin controls for self-hosted MySQL + Fastify + SSE tracking, privacy, bot filtering, excluded IPs, and retention."
      />

      {error && <HonestConnectionErrorBanner error={error} onRetry={() => void loadSettings()} />}

      {/* Backend Connection & MySQL Health Strip */}
      {health && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <MetricCard
            label="MySQL / MariaDB"
            value={health.connected ? 'CONNECTED' : 'OFFLINE'}
            sub={String(health.serverVersion || health.error || '')}
            tone={health.connected ? 'emerald' : 'gold'}
          />
          <MetricCard
            label="DB Latency"
            value={`${Number(health.latencyMs ?? 0)} ms`}
            sub={`${String(health.mysqlHost)} / ${String(health.mysqlDatabase)}`}
          />
          <MetricCard
            label="Live SSE Clients"
            value={Number(health.sseClients ?? 0)}
            sub="Active Admin dashboards"
          />
          <div className="flex flex-col justify-between rounded-2xl border border-[#C59B27]/50 bg-[#FDFBF4] p-4">
            <div className="text-[11px] font-bold uppercase text-[#5C665E]">Data Retention Job</div>
            <MithraButton variant="outline" size="sm" onClick={() => void handleRunRetention()}>
              <Database className="h-3.5 w-3.5" /> Run Cleanup Now
            </MithraButton>
          </div>
        </div>
      )}

      {!loading && !error && (
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <MithraCard className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <div className="flex items-center gap-2 font-serif text-base font-bold text-[#0F3D2E]">
                <Settings className="h-4 w-4 text-[#C59B27]" /> Tracking, Thresholds & Privacy Controls
              </div>
              <MithraButton variant="primary" size="sm" type="submit" disabled={saving}>
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Configuration'}
              </MithraButton>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['websiteTrackingEnabled', 'Enable Website Tracking'],
                  ['androidTrackingEnabled', 'Enable Capacitor Android Tracking'],
                  ['excludeAdminTraffic', 'Exclude Admin Panel Traffic'],
                  ['excludeStaffTraffic', 'Exclude Staff Traffic'],
                  ['botFilteringEnabled', 'Bot & Crawler Filtering'],
                  ['locationTrackingEnabled', 'Approximate IP Geolocation (No GPS)'],
                  ['respectConsentMode', 'Respect User Privacy Consent'],
                  ['anonymizeIpEnabled', 'Strict IP Anonymization (Zero PII)'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 font-semibold text-[#0F3D2E]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    onChange={(e) => setForm((s) => ({ ...s, [key]: e.target.checked }))}
                    className="h-4 w-4 accent-[#0F3D2E]"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="font-bold text-[#0F3D2E]">Heartbeat (sec)</label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={form.heartbeatIntervalSeconds}
                  onChange={(e) => setForm((s) => ({ ...s, heartbeatIntervalSeconds: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Online Threshold (sec)</label>
                <input
                  type="number"
                  min={30}
                  max={900}
                  value={form.onlineThresholdSeconds}
                  onChange={(e) => setForm((s) => ({ ...s, onlineThresholdSeconds: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Admin Refresh (sec)</label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={form.adminRefreshSeconds}
                  onChange={(e) => setForm((s) => ({ ...s, adminRefreshSeconds: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Session Timeout (min)</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={form.sessionTimeoutMinutes}
                  onChange={(e) => setForm((s) => ({ ...s, sessionTimeoutMinutes: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-[#0F3D2E]">Retention (days)</label>
                <input
                  type="number"
                  min={7}
                  max={1825}
                  value={form.dataRetentionDays}
                  onChange={(e) => setForm((s) => ({ ...s, dataRetentionDays: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                />
              </div>
            </div>

            {/* Optional Future GA4 Integration */}
            <div className="rounded-xl border border-[#DED6C1] bg-white p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 font-bold text-[#0F3D2E]">
                  <input
                    type="checkbox"
                    checked={form.ga4OptionalEnabled}
                    onChange={(e) => setForm((s) => ({ ...s, ga4OptionalEnabled: e.target.checked }))}
                  />
                  Optional Future Google Analytics 4 Integration (Not Required)
                </label>
                <PillBadge tone="neutral">OPTIONAL ONLY</PillBadge>
              </div>
              {form.ga4OptionalEnabled && (
                <input
                  value={form.ga4MeasurementId}
                  onChange={(e) => setForm((s) => ({ ...s, ga4MeasurementId: e.target.value }))}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full max-w-xs rounded-xl border border-[#DED6C1] px-3 py-1.5 font-mono"
                />
              )}
            </div>
          </MithraCard>
        </form>
      )}

      {/* Excluded IPs Management */}
      <MithraCard className="p-5 space-y-3 text-xs">
        <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Excluded Admin / Staff / Office IPs</h3>
        <div className="flex flex-wrap gap-2">
          <input
            value={newIp}
            onChange={(e) => setNewIp(e.target.value)}
            placeholder="IP or prefix (e.g. 203.0.113.10 or 192.168.1.*)"
            className="flex-1 min-w-[200px] rounded-xl border border-[#DED6C1] px-3 py-2"
          />
          <input
            value={newIpLabel}
            onChange={(e) => setNewIpLabel(e.target.value)}
            placeholder="Label (e.g. Pollachi Office)"
            className="w-48 rounded-xl border border-[#DED6C1] px-3 py-2"
          />
          <select
            value={newIpType}
            onChange={(e) => setNewIpType(e.target.value as typeof newIpType)}
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold"
          >
            <option value="ADMIN">ADMIN</option>
            <option value="STAFF">STAFF</option>
            <option value="OFFICE">OFFICE</option>
            <option value="BOT">BOT</option>
            <option value="CUSTOM">CUSTOM</option>
          </select>
          <MithraButton variant="primary" size="sm" onClick={() => void handleAddIp()}>
            <Plus className="h-3.5 w-3.5" /> Add IP
          </MithraButton>
        </div>

        <div className="divide-y divide-[#EFE9D8] rounded-xl border border-[#E6DEC8]">
          {excludedIps.length === 0 ? (
            <div className="p-4 text-center text-[#5C665E]">No excluded IPs configured yet.</div>
          ) : (
            excludedIps.map((ip) => (
              <div key={Number(ip.id)} className="flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <span className="font-mono font-bold text-[#0F3D2E]">{String(ip.ipOrCidr)}</span>{' '}
                  <PillBadge tone="neutral">{String(ip.exclusionType)}</PillBadge>
                  {Boolean(ip.label) && <span className="ml-2 text-[#5C665E]">{String(ip.label)}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemoveIp(Number(ip.id))}
                  className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </MithraCard>

      {/* Configuration Audit Log */}
      <MithraCard className="p-5 space-y-2 text-xs">
        <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-[#0F3D2E]">
          <ShieldCheck className="h-4 w-4 text-[#C59B27]" /> Analytics Configuration Audit Log
        </h3>
        {auditLogs.length === 0 ? (
          <div className="py-4 text-[#5C665E]">No configuration changes logged yet.</div>
        ) : (
          <div className="space-y-1.5">
            {auditLogs.map((l) => (
              <div key={Number(l.id)} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FDFBF4] px-3 py-2">
                <div>
                  <span className="font-bold text-[#0F3D2E]">{String(l.action)}</span> — {String(l.summary)}
                </div>
                <div className="text-[10px] text-[#5C665E]">
                  {String(l.actor_name)} ({String(l.actor_role)}) · {formatUtcToIst(String(l.created_at))}
                </div>
              </div>
            ))}
          </div>
        )}
      </MithraCard>
    </div>
  );
}
