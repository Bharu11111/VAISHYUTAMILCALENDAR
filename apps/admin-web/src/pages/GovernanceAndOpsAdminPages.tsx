import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { MithraApi } from '@mithra/api-client';
import {
  getNowIstDisplay,
  getTodayIst,
  isTimestampInIstRange,
  LOCATIONS,
  resolveIstDateRange,
} from '@mithra/shared-utils';
import type { DateFilterValue } from '@mithra/shared-utils';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import type { AdminModuleKey, NotificationCampaign, PermissionAction } from '@mithra/types';
import {
  AdminFilterBar,
  FilterSelect,
  SortableTh,
  TableEmptyState,
  TablePaginationBar,
} from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';

// ============================================================================
// MODULE 14: PUSH NOTIFICATION CONSOLE (Real PostgreSQL + Firebase Cloud Messaging)
// ============================================================================
type PushCampaignRow = {
  id: string;
  title: { ta: string; en: string };
  body: { ta: string; en: string };
  campaign_type: NotificationCampaign['type'];
  target_audience: string;
  scheduled_for: string;
  status: string;
  sent_count: number;
  delivered_count: number;
  failed_count: number;
  sent_at?: string | null;
};

const PUSH_ROUTE_OPTIONS = [
  { value: '/notifications', label: 'Notifications Center (/notifications)' },
  { value: '/', label: 'Home Page (/)' },
  { value: '/calendar', label: 'Monthly Calendar (/calendar)' },
  { value: '/panchangam', label: 'Daily Panchangam (/panchangam)' },
  { value: '/horoscope', label: '12 Rasi Palan (/horoscope)' },
  { value: '/festivals', label: 'Festivals (/festivals)' },
  { value: '/muhurtham', label: 'Muhurtham (/muhurtham)' },
];

export function NotificationsAdminPage() {
  const { currentStaffId, showToast } = useAdminStore();
  const [rows, setRows] = useState<PushCampaignRow[]>([]);
  const [summary, setSummary] = useState<{
    totalActive: number;
    androidActive: number;
    webActive: number;
    firebaseCredentialsConfigured: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Create New Push Notification Form
  const [titleTa, setTitleTa] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [bodyTa, setBodyTa] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [type, setType] = useState<NotificationCampaign['type']>('CUSTOM');
  const [audience, setAudience] = useState<'ALL' | 'ANDROID_APP' | 'WEBSITE'>('ALL');
  const [tapRoute, setTapRoute] = useState('/notifications');

  // Instant Test Push Form
  const [testToken, setTestToken] = useState('');
  const [testTitle, setTestTitle] = useState('Vaishu Tamil Calendar');
  const [testBody, setTestBody] = useState(
    'வணக்கம்! நமது வைஷு தமிழ் காலண்டர் Push Notification சேவை வெற்றிகரமாகச் சோதிக்கப்படுகிறது.'
  );
  const [testRoute, setTestRoute] = useState('/notifications');
  const [sendingTest, setSendingTest] = useState(false);

  // Filters
  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftType, setDraftType] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, campRes] = await Promise.all([
        MithraApi.adminPushGetDeviceSummary(currentStaffId),
        MithraApi.adminPushGetCampaigns(currentStaffId),
      ]);
      setSummary(sumRes);
      setRows(
        (campRes ?? []).map((r) => ({
          id: String(r.id),
          title: (r.title && typeof r.title === 'object' ? r.title : { ta: '', en: '' }) as { ta: string; en: string },
          body: (r.body && typeof r.body === 'object' ? r.body : { ta: '', en: '' }) as { ta: string; en: string },
          campaign_type: String(r.campaign_type ?? 'CUSTOM') as NotificationCampaign['type'],
          target_audience: String(r.target_audience ?? 'ALL'),
          scheduled_for: String(r.scheduled_for ?? ''),
          status: String(r.status ?? 'DRAFT'),
          sent_count: Number(r.sent_count ?? 0),
          delivered_count: Number(r.delivered_count ?? 0),
          failed_count: Number(r.failed_count ?? 0),
          sent_at: r.sent_at ? String(r.sent_at) : null,
        }))
      );
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to load push notifications from server.',
      });
    } finally {
      setLoading(false);
    }
  }, [currentStaffId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (sendImmediately: boolean) => {
    const effTaTitle = (titleTa || titleEn).trim();
    const effEnTitle = (titleEn || titleTa).trim();
    const effTaBody = (bodyTa || bodyEn).trim();
    const effEnBody = (bodyEn || bodyTa).trim();
    if (!effTaTitle || !effTaBody) {
      setFeedback({ kind: 'err', text: 'Please enter notification title and message.' });
      return;
    }
    setBusyId(sendImmediately ? 'create-send' : 'create');
    setFeedback(null);
    try {
      const created = await MithraApi.adminPushCreateCampaign(currentStaffId, {
        title: { ta: effTaTitle, en: effEnTitle },
        body: { ta: effTaBody, en: effEnBody },
        campaignType: type,
        targetAudience: audience,
        scheduledFor: new Date().toISOString(),
      });
      const createdId = String(created.id ?? '');
      if (sendImmediately && createdId) {
        const sendRes = await MithraApi.adminPushSendCampaign(currentStaffId, createdId, {
          route: tapRoute,
          language: 'ta',
        });
        const msg = `Sent: ${sendRes.successCount}/${sendRes.targeted} delivered, ${sendRes.failureCount} failed.`;
        setFeedback({ kind: sendRes.successCount > 0 ? 'ok' : 'err', text: msg });
        showToast(msg);
      } else {
        setFeedback({ kind: 'ok', text: 'Push notification campaign saved & scheduled.' });
        showToast('Push notification saved.');
      }
      setTitleTa('');
      setTitleEn('');
      setBodyTa('');
      setBodyEn('');
      await loadData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Push notification action failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendExisting = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await MithraApi.adminPushSendCampaign(currentStaffId, id, {
        route: tapRoute,
        language: 'ta',
      });
      const msg = `Dispatched: ${res.successCount}/${res.targeted} succeeded, ${res.failureCount} failed.`;
      setFeedback({ kind: res.successCount > 0 ? 'ok' : 'err', text: msg });
      showToast(msg);
      await loadData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'FCM dispatch failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this push notification campaign?')) return;
    setBusyId(id);
    setFeedback(null);
    try {
      await MithraApi.adminPushDeleteCampaign(currentStaffId, id);
      showToast('Campaign deleted.');
      await loadData();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Delete failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendTest = async () => {
    if (!testToken.trim() || !testTitle.trim() || !testBody.trim()) {
      setFeedback({ kind: 'err', text: 'Paste a real FCM device token plus title and message.' });
      return;
    }
    setSendingTest(true);
    setFeedback(null);
    try {
      const res = await MithraApi.adminPushSendTest(currentStaffId, {
        fcmToken: testToken.trim(),
        title: testTitle.trim(),
        body: testBody.trim(),
        route: testRoute,
      });
      const msg = `Test Push Result: ${res.successCount}/${res.targeted} succeeded, ${res.failureCount} failed.`;
      setFeedback({ kind: res.successCount > 0 ? 'ok' : 'err', text: msg });
      showToast(msg);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Test push failed.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const filtered = useMemo(() => {
    return rows
      .filter((c) => isTimestampInIstRange(c.sent_at || c.scheduled_for, range))
      .filter((c) => typeFilter === 'ALL' || c.campaign_type === typeFilter)
      .filter((c) => {
        if (statusFilter === 'ALL') return true;
        if (statusFilter === 'PENDING') return c.status === 'PENDING' || c.status === 'SCHEDULED' || c.status === 'DRAFT';
        return c.status === statusFilter;
      })
      .filter(
        (c) =>
          !search.trim() ||
          (c.title.en || '').toLowerCase().includes(search.toLowerCase()) ||
          (c.title.ta || '').includes(search) ||
          c.target_audience.toLowerCase().includes(search.toLowerCase())
      );
  }, [rows, range, typeFilter, statusFilter, search]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle
          title="14. Push Notification"
          subtitle="Create, schedule, test & send real Firebase Cloud Messaging (FCM) notifications to Android & Web users"
        />
        <MithraButton variant="outline" onClick={() => void loadData()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </MithraButton>
      </div>

      {/* Live FCM Readiness & Device Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
        <MithraCard className="p-3.5 border-[#D4AF37]/60">
          <div className="text-[11px] font-semibold text-[#5C665E]">Android Active Devices</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-black text-[#0F3D2E] tabular-nums">
            <Smartphone className="h-4 w-4 text-[#C59B27]" />
            {summary?.androidActive ?? 0}
          </div>
        </MithraCard>
        <MithraCard className="p-3.5 border-[#D4AF37]/60">
          <div className="text-[11px] font-semibold text-[#5C665E]">Web Active Devices</div>
          <div className="mt-1 text-xl font-black text-[#0F3D2E] tabular-nums">{summary?.webActive ?? 0}</div>
        </MithraCard>
        <MithraCard className="p-3.5 border-[#D4AF37]/60">
          <div className="text-[11px] font-semibold text-[#5C665E]">Total Campaigns</div>
          <div className="mt-1 text-xl font-black text-[#0F3D2E] tabular-nums">{rows.length}</div>
        </MithraCard>
        <MithraCard className="p-3.5 border-[#D4AF37]/60">
          <div className="text-[11px] font-semibold text-[#5C665E]">Firebase Admin Status</div>
          <div className="mt-1.5 flex items-center gap-1.5 font-extrabold">
            {summary?.firebaseCredentialsConfigured ? (
              <span className="inline-flex items-center gap-1 text-[#166534]">
                <CheckCircle2 className="h-4 w-4" /> Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#991B1B]">
                <AlertTriangle className="h-4 w-4" /> Key Missing
              </span>
            )}
          </div>
        </MithraCard>
      </div>

      {summary && !summary.firebaseCredentialsConfigured && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>Setup Needed for Live Sending:</strong> Set <code>GOOGLE_APPLICATION_CREDENTIALS</code> on the VPS server pointing to your Firebase Admin Service Account JSON file so FCM notifications dispatch for real. *(Never upload or commit the private key JSON to Git.)*
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 text-xs">
        {/* Create & Send New Push Notification */}
        <MithraCard className="p-5 lg:col-span-5 space-y-3">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#C59B27]" /> Create New Push Notification
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as NotificationCampaign['type'])}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            >
              <option value="CUSTOM">Custom Alert</option>
              <option value="FESTIVAL">Festival Alert</option>
              <option value="CHANDRASHTAMAM">Chandrashtamam</option>
              <option value="PREMIUM_HOROSCOPE">Rasi / Horoscope</option>
            </select>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as 'ALL' | 'ANDROID_APP' | 'WEBSITE')}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            >
              <option value="ALL">All Devices (Android + Web)</option>
              <option value="ANDROID_APP">Android App Only</option>
              <option value="WEBSITE">Website Only</option>
            </select>
          </div>
          <select
            value={tapRoute}
            onChange={(e) => setTapRoute(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
          >
            {PUSH_ROUTE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Open on tap: {opt.label}
              </option>
            ))}
          </select>
          <input
            value={titleTa}
            onChange={(e) => setTitleTa(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            placeholder="தலைப்பு (Tamil Title) — e.g. வைஷு தமிழ் காலண்டர்"
          />
          <input
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            placeholder="English Title (optional if Tamil entered)"
          />
          <textarea
            rows={2}
            value={bodyTa}
            onChange={(e) => setBodyTa(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            placeholder="செய்தி (Tamil Message)"
          />
          <textarea
            rows={2}
            value={bodyEn}
            onChange={(e) => setBodyEn(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            placeholder="English Message (optional if Tamil entered)"
          />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <MithraButton
              variant="outline"
              disabled={busyId !== null}
              onClick={() => void handleCreate(false)}
            >
              <Plus className="h-3.5 w-3.5" /> {busyId === 'create' ? 'Saving...' : 'Save / Schedule'}
            </MithraButton>
            <MithraButton
              variant="gold"
              disabled={busyId !== null}
              onClick={() => void handleCreate(true)}
            >
              <Send className="h-3.5 w-3.5" /> {busyId === 'create-send' ? 'Sending...' : 'Create & Send Now'}
            </MithraButton>
          </div>
        </MithraCard>

        {/* Send Instant Test Push to Specific Device Token */}
        <MithraCard className="p-5 lg:col-span-7 space-y-3">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#C59B27]" /> Send Instant Test Push (Single FCM Token)
          </h3>
          <textarea
            rows={2}
            value={testToken}
            onChange={(e) => setTestToken(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2 font-mono text-[11px]"
            placeholder="Paste Android FCM device token here..."
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
              placeholder="Test Title"
            />
            <select
              value={testRoute}
              onChange={(e) => setTestRoute(e.target.value)}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            >
              {PUSH_ROUTE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Tap target: {opt.value}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={testBody}
            onChange={(e) => setTestBody(e.target.value)}
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            placeholder="Test Notification Message"
          />
          <MithraButton
            variant="primary"
            disabled={sendingTest}
            onClick={() => void handleSendTest()}
          >
            <Send className="h-3.5 w-3.5" /> {sendingTest ? 'Sending real FCM...' : 'Send Test Push Now'}
          </MithraButton>
        </MithraCard>
      </div>

      {/* Filter Bar & Live Campaign History */}
      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Search campaign title or audience..."
        onApply={() => {
          setAppliedDate(draftDate);
          setTypeFilter(draftType);
          setStatusFilter(draftStatus);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={() => {
          setDraftDate({ preset: 'all' });
          setAppliedDate({ preset: 'all' });
          setDraftType('ALL');
          setTypeFilter('ALL');
          setDraftStatus('ALL');
          setStatusFilter('ALL');
          setDraftSearch('');
          setSearch('');
          setPage(1);
        }}
        activeChips={[
          ...(appliedDate.preset !== 'all' ? [{ key: 'd', label: range.label }] : []),
          ...(typeFilter !== 'ALL' ? [{ key: 't', label: `Type: ${typeFilter}` }] : []),
          ...(statusFilter !== 'ALL' ? [{ key: 's', label: `Status: ${statusFilter}` }] : []),
          ...(search ? [{ key: 'q', label: `Campaign: ${search}` }] : []),
        ]}
        totalCount={rows.length}
        filteredCount={filtered.length}
      >
        <FilterSelect
          label="Notification Type"
          value={draftType}
          onChange={setDraftType}
          options={[
            { value: 'ALL', label: 'All Types' },
            { value: 'FESTIVAL', label: 'Festival Alert' },
            { value: 'CHANDRASHTAMAM', label: 'Chandrashtamam' },
            { value: 'PREMIUM_HOROSCOPE', label: 'Rasi / Horoscope' },
            { value: 'CUSTOM', label: 'Custom Alert' },
          ]}
        />
        <FilterSelect
          label="Delivery Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'SENT', label: 'Sent' },
            { value: 'PENDING', label: 'Pending / Scheduled' },
            { value: 'FAILED', label: 'Failed' },
          ]}
        />
      </AdminFilterBar>

      <MithraCard className="p-4 space-y-3 text-xs">
        {paged.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                  <tr>
                    <th className="p-2.5">Notification Title</th>
                    <th className="p-2.5">Sent / Scheduled</th>
                    <th className="p-2.5">Targeted</th>
                    <th className="p-2.5">Success</th>
                    <th className="p-2.5">Failed</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {paged.map((c) => {
                    const hasDeliveryStats = c.status === 'SENT' || c.status === 'FAILED';
                    return (
                      <tr key={c.id}>
                        <td className="p-2.5">
                          <div className="font-bold text-[#0F3D2E]">{c.title.ta || c.title.en}</div>
                          <div className="text-[10px] text-[#5C665E]">
                            {c.campaign_type} · {c.target_audience}
                          </div>
                        </td>
                        <td className="p-2.5 tabular-nums">
                          {c.sent_at
                            ? new Date(c.sent_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                            : c.scheduled_for
                              ? new Date(c.scheduled_for).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                              : '—'}
                        </td>
                        <td className="p-2.5 tabular-nums">
                          {hasDeliveryStats ? c.sent_count.toLocaleString('en-IN') : 'Pending'}
                        </td>
                        <td className="p-2.5 tabular-nums font-semibold text-[#166534]">
                          {hasDeliveryStats ? c.delivered_count.toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="p-2.5 tabular-nums font-semibold text-[#991B1B]">
                          {hasDeliveryStats ? c.failed_count.toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="p-2.5">
                          <PillBadge tone={c.status === 'SENT' ? 'green' : c.status === 'FAILED' ? 'red' : 'gold'}>
                            {c.status}
                          </PillBadge>
                        </td>
                        <td className="p-2.5 text-right whitespace-nowrap space-x-1.5">
                          {c.status !== 'SENT' && (
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => void handleSendExisting(c.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 py-1 text-[11px] font-bold text-[#F6DC84] hover:bg-[#14513D] disabled:opacity-50"
                            >
                              <Send className="h-3 w-3" /> Send
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void handleDelete(c.id)}
                            aria-label="Delete campaign"
                            className="inline-flex items-center rounded-lg border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setPage(1);
              }}
            />
          </>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 15: PAYMENT MANAGEMENT (Real PostgreSQL API on Production; Demo Store Locally)
// ============================================================================
export function PaymentsAdminPage() {
  const { payments: demoPayments, refundPayment: demoRefund, showToast } = useAdminStore();
  const isProdHost =
    typeof window !== 'undefined' && Boolean(window.location?.hostname?.endsWith('vaishyutamilcalendar.in'));

  const [livePayments, setLivePayments] = useState<Array<{
    id: string;
    transactionRef: string;
    userName: string;
    serviceType: string;
    method: string;
    createdAt: string;
    amountInr: number;
    status: string;
  }>>([]);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const loadLivePayments = useCallback(async () => {
    if (!isProdHost) return;
    setLiveLoading(true);
    setLiveError(null);
    try {
      const rows = await MithraApi.getAdminPayments({ page: 1, limit: 100 });
      setLivePayments(
        (rows ?? []).map((r) => ({
          id: String(r.id),
          transactionRef: String(r.gateway_payment_id ?? r.gateway_order_id ?? r.id),
          userName: String(r.user_name ?? r.user_mobile ?? r.archive_account_ref ?? 'User'),
          serviceType: String(r.service_type ?? 'PAYMENT'),
          method: String(r.payment_method ?? r.gateway ?? 'Razorpay'),
          createdAt: r.created_at
            ? new Date(String(r.created_at)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
            : '—',
          amountInr: Number(r.amount_inr ?? 0),
          status: String(r.status ?? 'PENDING'),
        }))
      );
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to fetch live payments.');
      setLivePayments([]);
    } finally {
      setLiveLoading(false);
    }
  }, [isProdHost]);

  useEffect(() => {
    void loadLivePayments();
  }, [loadLivePayments]);

  const payments = isProdHost ? livePayments : demoPayments;

  const refundPayment = async (id: string) => {
    if (!isProdHost) {
      demoRefund(id);
      return;
    }
    try {
      await MithraApi.refundAdminPayment(id);
      showToast('Payment marked refunded.');
      await loadLivePayments();
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Refund failed.');
    }
  };

  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [draftSvc, setDraftSvc] = useState('ALL');
  const [svcFilter, setSvcFilter] = useState('ALL');
  const [draftMethod, setDraftMethod] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const filtered = useMemo(() => {
    return payments
      .filter((p) => (appliedDate.preset === 'all' ? true : isTimestampInIstRange(p.createdAt, range)))
      .filter((p) => statusFilter === 'ALL' || p.status === statusFilter)
      .filter((p) => svcFilter === 'ALL' || p.serviceType === svcFilter)
      .filter((p) => methodFilter === 'ALL' || p.method.toLowerCase() === methodFilter.toLowerCase())
      .filter(
        (p) =>
          !search.trim() ||
          p.transactionRef.toLowerCase().includes(search.toLowerCase()) ||
          p.userName.toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortBy === 'amountInr') return (a.amountInr - b.amountInr) * dir;
        return String((a as unknown as Record<string, unknown>)[sortBy] ?? '').localeCompare(
          String((b as unknown as Record<string, unknown>)[sortBy] ?? '')
        ) * dir;
      });
  }, [payments, appliedDate.preset, range, statusFilter, svcFilter, methodFilter, search, sortBy, sortDir]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const totalTx = filtered.length;
  const successTx = filtered.filter((p) => p.status === 'SUCCESS').length;
  const failedTx = filtered.filter((p) => p.status === 'FAILED').length;
  const totalRevenue = filtered.filter((p) => p.status === 'SUCCESS').reduce((a, b) => a + b.amountInr, 0);

  const resetFilters = () => {
    setDraftDate({ preset: 'all' });
    setAppliedDate({ preset: 'all' });
    setDraftStatus('ALL');
    setStatusFilter('ALL');
    setDraftSvc('ALL');
    setSvcFilter('ALL');
    setDraftMethod('ALL');
    setMethodFilter('ALL');
    setDraftSearch('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle
          title="15. Payment & Revenue Management"
          subtitle={
            isProdHost
              ? 'Live PostgreSQL payment archive (zero demo data)'
              : 'Filter Biodata (₹10), Horoscope Subscriptions (₹30) & Astrologer Ads (₹500+) by IST Date, Status, Plan & Method'
          }
        />
        {isProdHost && (
          <MithraButton variant="outline" onClick={() => void loadLivePayments()} disabled={liveLoading}>
            <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
        )}
      </div>

      {isProdHost && liveError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          Live Payments API: {liveError}
        </div>
      )}

      {/* Live Filtered Payment Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 text-xs">
        <MithraCard ornate className="p-3.5">
          <div className="text-[#5C665E]">Total Transactions</div>
          <div className="mt-1 font-serif text-xl font-extrabold text-[#0F3D2E] tabular-nums">{totalTx}</div>
        </MithraCard>
        <MithraCard ornate className="p-3.5">
          <div className="text-[#5C665E]">Successful Payments</div>
          <div className="mt-1 font-serif text-xl font-extrabold text-[#166534] tabular-nums">{successTx}</div>
        </MithraCard>
        <MithraCard ornate className="p-3.5">
          <div className="text-[#5C665E]">Failed Payments</div>
          <div className="mt-1 font-serif text-xl font-extrabold text-[#991B1B] tabular-nums">{failedTx}</div>
        </MithraCard>
        <MithraCard ornate className="p-3.5">
          <div className="text-[#5C665E]">Total Verified Revenue</div>
          <div className="mt-1 font-serif text-xl font-extrabold text-[#0F3D2E] tabular-nums">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
        </MithraCard>
      </div>

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Transaction Ref or User..."
        onApply={() => {
          setAppliedDate(draftDate);
          setStatusFilter(draftStatus);
          setSvcFilter(draftSvc);
          setMethodFilter(draftMethod);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={resetFilters}
        activeChips={[
          ...(appliedDate.preset !== 'all' ? [{ key: 'd', label: range.label }] : []),
          ...(statusFilter !== 'ALL' ? [{ key: 's', label: `Status: ${statusFilter}` }] : []),
          ...(svcFilter !== 'ALL' ? [{ key: 'p', label: `Plan: ${svcFilter}` }] : []),
          ...(methodFilter !== 'ALL' ? [{ key: 'm', label: `Method: ${methodFilter}` }] : []),
          ...(search ? [{ key: 'q', label: `Search: ${search}` }] : []),
        ]}
        totalCount={payments.length}
        filteredCount={filtered.length}
      >
        <FilterSelect
          label="Payment Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'SUCCESS', label: 'Success' },
            { value: 'FAILED', label: 'Failed' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'REFUNDED', label: 'Refunded' },
          ]}
        />
        <FilterSelect
          label="Subscription / Plan"
          value={draftSvc}
          onChange={setDraftSvc}
          options={[
            { value: 'ALL', label: 'All Services' },
            { value: 'HOROSCOPE_SUBSCRIPTION', label: 'Daily Horoscope Sub (₹30)' },
            { value: 'BIODATA_PDF', label: 'Biodata PDF (₹10)' },
            { value: 'ASTROLOGER_AD', label: 'Astrologer Ad (₹500+)' },
          ]}
        />
        <FilterSelect
          label="Payment Method"
          value={draftMethod}
          onChange={setDraftMethod}
          options={[
            { value: 'ALL', label: 'All Methods' },
            { value: 'UPI', label: 'UPI' },
            { value: 'UPI QR', label: 'UPI QR' },
            { value: 'NetBanking', label: 'NetBanking' },
            { value: 'Card', label: 'Card' },
          ]}
        />
      </AdminFilterBar>

      <MithraCard className="p-4 text-xs space-y-3">
        {paged.length === 0 ? (
          <TableEmptyState onReset={resetFilters} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
                  <tr>
                    <th className="p-2.5">Ref ID</th>
                    <th className="p-2.5">User / Partner</th>
                    <th className="p-2.5">Service / Plan</th>
                    <th className="p-2.5">Method</th>
                    <SortableTh label="Date (IST)" column="createdAt" sortBy={sortBy} sortDir={sortDir} onSort={(c) => { setSortDir(sortBy === c && sortDir === 'asc' ? 'desc' : 'asc'); setSortBy(c); }} />
                    <SortableTh label="Amount" column="amountInr" sortBy={sortBy} sortDir={sortDir} onSort={(c) => { setSortDir(sortBy === c && sortDir === 'asc' ? 'desc' : 'asc'); setSortBy(c); }} />
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {paged.map((p) => (
                    <tr key={p.id}>
                      <td className="p-2.5 font-mono text-[11px]">{p.transactionRef}</td>
                      <td className="p-2.5 font-bold text-[#0F3D2E]">{p.userName}</td>
                      <td className="p-2.5">{p.serviceType.replace('_', ' ')}</td>
                      <td className="p-2.5">{p.method}</td>
                      <td className="p-2.5 tabular-nums">{p.createdAt}</td>
                      <td className="p-2.5 font-bold tabular-nums">₹{p.amountInr}</td>
                      <td className="p-2.5">
                        <PillBadge tone={p.status === 'SUCCESS' ? 'green' : p.status === 'FAILED' ? 'red' : 'gold'}>
                          {p.status}
                        </PillBadge>
                      </td>
                      <td className="p-2.5 text-right">
                        {p.status === 'SUCCESS' && (
                          <MithraButton variant="outline" size="sm" onClick={() => refundPayment(p.id)}>
                            <RotateCcw className="h-3 w-3" /> Refund
                          </MithraButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// MODULE 16: REPORTS & FILTERED CSV / PDF EXPORT
// ============================================================================
export function ReportsAdminPage() {
  const { users, payments, subscribers, astrologers, campaigns, feedbacks, hasPermission, showToast } = useAdminStore();
  const canExport = hasPermission('reports', 'export');

  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'this_year' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'this_year' });
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  // Every report dataset strictly respects the active Global IST Date Filter & Status Filter!
  const fUsers = useMemo(
    () =>
      users
        .filter((u) => isTimestampInIstRange(u.createdAt, range))
        .filter((u) => statusFilter === 'ALL' || (u.accountStatus ?? 'ACTIVE') === statusFilter),
    [users, range, statusFilter]
  );

  const fPayments = useMemo(
    () =>
      payments
        .filter((p) => isTimestampInIstRange(p.createdAt, range))
        .filter((p) => statusFilter === 'ALL' || p.status === statusFilter),
    [payments, range, statusFilter]
  );

  const fSubs = useMemo(
    () =>
      subscribers
        .filter((s) => isTimestampInIstRange(s.startDate, range))
        .filter((s) => statusFilter === 'ALL' || s.status === statusFilter),
    [subscribers, range, statusFilter]
  );

  const fAstrologers = useMemo(
    () => astrologers.filter((a) => isTimestampInIstRange(a.createdAt, range)),
    [astrologers, range]
  );

  const fCampaigns = useMemo(
    () => campaigns.filter((c) => isTimestampInIstRange(c.scheduledFor, range)),
    [campaigns, range]
  );

  const fFeedbacks = useMemo(
    () => feedbacks.filter((f) => isTimestampInIstRange(f.submittedAt, range)),
    [feedbacks, range]
  );

  const appliedSummary = `Date Range: ${range.label} (Asia/Kolkata) | Status Filter: ${statusFilter}`;

  const exportCsv = (reportName: string, filename: string, headers: string[], rows: (string | number)[][]) => {
    if (!canExport) {
      showToast('403 Permission Denied: Your role does not have reports:export permission.');
      return;
    }
    const metaLines = [
      `"Report Name","${reportName}"`,
      `"Selected Date Range","${range.label} (Asia/Kolkata)"`,
      `"Applied Filters","Status=${statusFilter}"`,
      `"Generated At","${getNowIstDisplay()}"`,
      `"Filtered Records","${rows.length}"`,
      '',
    ];
    const csv = [
      ...metaLines,
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported filtered CSV (${rows.length} rows): ${filename}`);
  };

  const exportPdfPrint = (reportName: string, headers: string[], rows: (string | number)[][]) => {
    if (!canExport) {
      showToast('403 Permission Denied: Your role does not have reports:export permission.');
      return;
    }
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      showToast('Allow popups to preview Printable PDF report.');
      return;
    }
    const esc = (v: string | number) => String(v).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    win.document.write(`
      <html>
        <head>
          <title>${esc(reportName)}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 24px; color: #1C2A24; }
            h1 { color: #0F3D2E; margin-bottom: 4px; font-size: 20px; }
            .meta { font-size: 12px; color: #4A564E; margin-bottom: 16px; border-bottom: 2px solid #C59B27; padding-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th { background: #0F3D2E; color: #FBF3DC; text-align: left; padding: 8px; }
            td { border-bottom: 1px solid #E6DEC8; padding: 7px 8px; }
          </style>
        </head>
        <body>
          <h1>Vaishyu Tamil Calendar — ${esc(reportName)}</h1>
          <div class="meta">
            <div><b>Selected Date Range:</b> ${esc(range.label)} (Asia/Kolkata)</div>
            <div><b>Applied Filters:</b> Status = ${esc(statusFilter)}</div>
            <div><b>Generation Date:</b> ${esc(getNowIstDisplay())} · <b>Filtered Records:</b> ${rows.length} (DEMO DATA)</div>
          </div>
          <table>
            <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>
              ${rows.length === 0 ? `<tr><td colspan="${headers.length}">No records match the selected filters.</td></tr>` : rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const reportCards = [
    {
      title: 'User Registration Report',
      count: fUsers.length,
      headers: ['ID', 'Name', 'City', 'District', 'Status', 'Registration Date'],
      rows: fUsers.map((u) => [u.id, u.name, u.city ?? '', u.district ?? '', u.accountStatus ?? 'ACTIVE', u.createdAt]),
      file: 'mithra_filtered_users.csv',
    },
    {
      title: 'Revenue & Payment Report',
      count: fPayments.length,
      headers: ['Ref', 'User', 'Service', 'Method', 'INR', 'Status', 'Date (IST)'],
      rows: fPayments.map((p) => [p.transactionRef, p.userName, p.serviceType, p.method, p.amountInr, p.status, p.createdAt]),
      file: 'mithra_filtered_revenue.csv',
    },
    {
      title: 'Subscription Cohort Report',
      count: fSubs.length,
      headers: ['User', 'Mobile', 'Paid INR', 'Start Date', 'End Date', 'Status'],
      rows: fSubs.map((s) => [s.userName, s.mobile, s.pricePaidInr, s.startDate, s.endDate, s.status]),
      file: 'mithra_filtered_subscriptions.csv',
    },
    {
      title: 'Astrologer & Click Analytics Report',
      count: fAstrologers.length,
      headers: ['Name', 'City', 'Verification', 'WA Clicks', 'Call Clicks', 'Joined'],
      rows: fAstrologers.map((a) => [a.name.en, a.city, a.verificationStatus, a.whatsappClicks, a.callClicks, a.createdAt]),
      file: 'mithra_filtered_astrologers.csv',
    },
    {
      title: 'Notification Delivery Report',
      count: fCampaigns.length,
      headers: ['Title', 'Type', 'Scheduled (IST)', 'Recipients', 'Success', 'Status'],
      rows: fCampaigns.map((c) => [c.title.en, c.type, c.scheduledFor, c.sentCount, c.deliveredCount, c.status]),
      file: 'mithra_filtered_notifications.csv',
    },
    {
      title: 'User Feedback Report',
      count: fFeedbacks.length,
      headers: ['ID', 'User', 'Category', 'Subject', 'Submitted (IST)', 'Status'],
      rows: fFeedbacks.map((f) => [f.id, f.userName, f.category, f.subject, f.submittedAt, f.status]),
      file: 'mithra_filtered_feedback.csv',
    },
  ];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="16. Filtered Operational Reports & CSV / PDF Export"
        subtitle="All exports strictly reflect the selected IST date range & active filters (with full report metadata header)"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        onApply={() => {
          setAppliedDate(draftDate);
          setStatusFilter(draftStatus);
        }}
        onReset={() => {
          setDraftDate({ preset: 'this_year' });
          setAppliedDate({ preset: 'this_year' });
          setDraftStatus('ALL');
          setStatusFilter('ALL');
        }}
      >
        <FilterSelect
          label="Status Filter (Where Applicable)"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'ACTIVE', label: 'Active (Users/Subs)' },
            { value: 'INACTIVE', label: 'Inactive (Users)' },
            { value: 'SUCCESS', label: 'Success (Payments)' },
            { value: 'FAILED', label: 'Failed (Payments)' },
          ]}
        />
      </AdminFilterBar>

      <div className="rounded-xl border border-[#C59B27]/40 bg-[#FFFDF7] px-3.5 py-2 text-xs text-[#5C4408]">
        <b>Export Scope:</b> {appliedSummary}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {reportCards.map((rc) => (
          <MithraCard key={rc.title} className="p-4 flex flex-col justify-between gap-3">
            <div>
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">{rc.title}</h3>
              <div className="mt-1 text-xs font-semibold text-[#7A5B0B] tabular-nums">
                {rc.count} filtered records (DEMO DATA)
              </div>
            </div>
            <div className="flex gap-2">
              <MithraButton
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => exportCsv(rc.title, rc.file, rc.headers, rc.rows)}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </MithraButton>
              <MithraButton
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => exportPdfPrint(rc.title, rc.headers, rc.rows)}
              >
                <Printer className="h-3.5 w-3.5" /> PDF
              </MithraButton>
            </div>
          </MithraCard>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 17: STAFF & PERMISSIONS (RBAC Matrix + Filterable Admin Activity Audit Logs)
// ============================================================================
const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'approve', 'publish', 'export', 'manage_payments'];
const MATRIX_MODULES: AdminModuleKey[] = [
  'dashboard', 'users', 'calendar', 'panchangam', 'astrology_engine', 'horoscope',
  'subscriptions', 'biodata_pdf', 'astrologers', 'ad_plans', 'ad_management', 'mithra_ads', 'analytics_reports', 'muhurtham',
  'vratham_festivals', 'gochara', 'notifications', 'payments', 'reports', 'staff_permissions', 'settings',
];

export function StaffPermissionsAdminPage() {
  const { roles: demoRoles, staffUsers: demoStaffUsers, auditLogs, toggleRolePermission, addStaffUser, showToast } = useAdminStore();
  const isProdHost =
    typeof window !== 'undefined' && Boolean(window.location?.hostname?.endsWith('vaishyutamilcalendar.in'));

  const [liveStaff, setLiveStaff] = useState<Array<{
    id: string;
    name: string;
    email: string;
    roleId: string;
    roleName: string;
    status: string;
    lastLogin: string;
  }>>([]);
  const [liveRoles, setLiveRoles] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [staffFeedback, setStaffFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [creatingStaff, setCreatingStaff] = useState(false);

  const [selectedRoleId, setSelectedRoleId] = useState(demoRoles[1].id);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRoleId, setStaffRoleId] = useState(demoRoles[1].id);

  const loadLiveStaff = useCallback(async () => {
    if (!isProdHost) return;
    setLiveLoading(true);
    try {
      const res = await MithraApi.getAdminStaff();
      const mappedRoles = (res.roles ?? []).map((r) => ({
        id: String(r.id),
        code: String(r.code ?? ''),
        name: String(r.name ?? ''),
      }));
      setLiveRoles(mappedRoles);
      if (mappedRoles.length > 0) {
        setStaffRoleId((prev) => (mappedRoles.some((r) => r.id === prev) ? prev : mappedRoles[0].id));
      }
      setLiveStaff(
        (res.staffUsers ?? []).map((s) => ({
          id: String(s.id),
          name: String(s.name ?? ''),
          email: String(s.email ?? ''),
          roleId: String(s.role_id ?? ''),
          roleName: String(s.role_name ?? 'Staff'),
          status: String(s.status ?? 'ACTIVE'),
          lastLogin: s.last_login_at
            ? new Date(String(s.last_login_at)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
            : 'Never (New)',
        }))
      );
    } catch (err) {
      setStaffFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to load staff accounts.',
      });
    } finally {
      setLiveLoading(false);
    }
  }, [isProdHost]);

  useEffect(() => {
    void loadLiveStaff();
  }, [loadLiveStaff]);

  const effectiveRoles = isProdHost ? liveRoles : demoRoles;
  const effectiveStaff = isProdHost
    ? liveStaff
    : demoStaffUsers.map((st) => ({
        id: st.id,
        name: st.name,
        email: st.email,
        roleId: st.roleId,
        roleName: demoRoles.find((r) => r.id === st.roleId)?.name ?? '',
        status: st.status,
        lastLogin: st.lastLogin,
      }));

  const handleCreateStaff = async () => {
    if (!staffName.trim() || !staffEmail.trim()) {
      setStaffFeedback({ kind: 'err', text: 'Please enter staff full name and email.' });
      return;
    }
    if (staffPassword.length < 8) {
      setStaffFeedback({ kind: 'err', text: 'Password must be at least 8 characters.' });
      return;
    }
    if (!isProdHost) {
      addStaffUser({
        id: `stf-${Date.now()}`,
        name: staffName.trim(),
        email: staffEmail.trim(),
        roleId: staffRoleId,
        status: 'ACTIVE',
        lastLogin: 'Never (New)',
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      return;
    }
    setCreatingStaff(true);
    setStaffFeedback(null);
    try {
      await MithraApi.createAdminStaff({
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        roleId: staffRoleId,
      });
      setStaffFeedback({
        kind: 'ok',
        text: `Staff account "${staffEmail.trim()}" created in Firebase Auth & PostgreSQL. They can sign in now with that email & password.`,
      });
      showToast('Staff account created with login password.');
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      await loadLiveStaff();
    } catch (err) {
      setStaffFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to create staff account.',
      });
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleResetPassword = async (id: string, email: string) => {
    const newPw = window.prompt(`Enter new password (min 8 chars) for ${email}:`);
    if (!newPw) return;
    if (newPw.length < 8) {
      setStaffFeedback({ kind: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    try {
      await MithraApi.resetAdminStaffPassword(id, newPw);
      setStaffFeedback({ kind: 'ok', text: `Password reset successfully for ${email}.` });
      showToast(`Password reset for ${email}.`);
    } catch (err) {
      setStaffFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Password reset failed.',
      });
    }
  };

  // Admin Activity Log Filters
  const [logDraftDate, setLogDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [logAppliedDate, setLogAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [logDraftActor, setLogDraftActor] = useState('ALL');
  const [logActor, setLogActor] = useState('ALL');
  const [logDraftAction, setLogDraftAction] = useState('ALL');
  const [logActionFilter, setLogActionFilter] = useState('ALL');
  const [logDraftModule, setLogDraftModule] = useState('ALL');
  const [logModule, setLogModule] = useState('ALL');
  const [logDraftStatus, setLogDraftStatus] = useState('ALL');
  const [logStatus, setLogStatus] = useState('ALL');
  const [logDraftSearch, setLogDraftSearch] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [logPageSize, setLogPageSize] = useState(5);

  const logRange = useMemo(() => resolveIstDateRange(logAppliedDate), [logAppliedDate]);
  const distinctActors = Array.from(new Set(auditLogs.map((l) => l.actorName)));
  const distinctActions = Array.from(new Set(auditLogs.map((l) => l.action)));

  const filteredLogs = useMemo(() => {
    return auditLogs
      .filter((l) => isTimestampInIstRange(l.timestamp, logRange))
      .filter((l) => logActor === 'ALL' || l.actorName === logActor)
      .filter((l) => logActionFilter === 'ALL' || l.action === logActionFilter)
      .filter((l) => logModule === 'ALL' || l.module === logModule)
      .filter((l) => logStatus === 'ALL' || (l.status ?? 'SUCCESS') === logStatus)
      .filter(
        (l) =>
          !logSearch.trim() ||
          l.summary.toLowerCase().includes(logSearch.toLowerCase()) ||
          l.actorName.toLowerCase().includes(logSearch.toLowerCase())
      );
  }, [auditLogs, logRange, logActor, logActionFilter, logModule, logStatus, logSearch]);

  const pagedLogs = filteredLogs.slice((logPage - 1) * logPageSize, logPage * logPageSize);

  const selectedRole = demoRoles.find((r) => r.id === selectedRoleId) ?? demoRoles[0];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="17. Staff Accounts, Least-Privilege RBAC & Filterable Audit Logs"
        subtitle="Configure granular module × action permissions and filter admin activity logs by IST date, staff, action, module & status"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 text-xs">
        <MithraCard className="p-4 lg:col-span-5 space-y-3">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#C59B27]" /> Create Staff Account
          </h3>
          {staffFeedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                staffFeedback.kind === 'ok'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}
            >
              {staffFeedback.text}
            </div>
          )}
          <input
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Staff Full Name"
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
          />
          <input
            type="email"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            placeholder="staff@vaishyutamilcalendar.in"
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
          />
          <input
            type="password"
            value={staffPassword}
            onChange={(e) => setStaffPassword(e.target.value)}
            placeholder="Login Password (min 8 characters)"
            className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
          />
          <select value={staffRoleId} onChange={(e) => setStaffRoleId(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2">
            {effectiveRoles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <MithraButton
            variant="primary"
            className="w-full"
            disabled={creatingStaff}
            onClick={() => void handleCreateStaff()}
          >
            <Plus className="h-4 w-4" /> {creatingStaff ? 'Creating...' : 'Create Staff User'}
          </MithraButton>
        </MithraCard>

        <MithraCard className="p-4 lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">
              Active Staff Accounts ({effectiveStaff.length})
            </h3>
            {isProdHost && (
              <button
                type="button"
                onClick={() => void loadLiveStaff()}
                disabled={liveLoading}
                className="text-[11px] font-bold text-[#0F3D2E] underline disabled:opacity-50"
              >
                {liveLoading ? 'Refreshing...' : 'Refresh'}
              </button>
            )}
          </div>
          <div className="divide-y divide-[#F0E9D6]">
            {effectiveStaff.map((st) => (
              <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-bold text-[#0F3D2E]">{st.name}</div>
                  <div className="text-[11px] text-[#5C665E]">
                    {st.email} · Last login: {st.lastLogin}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <PillBadge tone="gold">{st.roleName}</PillBadge>
                  {isProdHost && (
                    <button
                      type="button"
                      onClick={() => void handleResetPassword(st.id, st.email)}
                      className="rounded-lg border border-[#C59B27]/60 px-2 py-1 text-[10.5px] font-bold text-[#0F3D2E] hover:bg-[#FDF6E3]"
                    >
                      Reset Password
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </MithraCard>
      </div>

      {/* Role Permission Matrix */}
      <MithraCard className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Role Permission Matrix</h3>
            <p className="text-[11px] text-[#5C665E]">{selectedRole.description}</p>
          </div>
          <select
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="rounded-xl border border-[#C59B27] bg-[#FDFBF4] px-3 py-1.5 font-bold text-[#0F3D2E]"
          >
            {demoRoles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
              <tr>
                <th className="p-2">Module</th>
                {ALL_ACTIONS.map((a) => (
                  <th key={a} className="p-2 text-center capitalize">{a.replace('_', ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {MATRIX_MODULES.map((mod) => (
                <tr key={mod}>
                  <td className="p-2 font-bold capitalize text-[#0F3D2E]">{mod.replace('_', ' ')}</td>
                  {ALL_ACTIONS.map((act) => {
                    const checked = Boolean(selectedRole.permissions[mod]?.includes(act));
                    return (
                      <td key={act} className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRolePermission(selectedRole.id, mod, act)}
                          className="h-4 w-4 cursor-pointer accent-[#0F3D2E]"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MithraCard>

      {/* Filterable Admin Activity Audit Logs */}
      <div className="space-y-3">
        <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Admin Activity Audit Logs</h3>
        <AdminFilterBar
          dateValue={logDraftDate}
          onDateChange={setLogDraftDate}
          searchValue={logDraftSearch}
          onSearchChange={setLogDraftSearch}
          searchPlaceholder="Search audit log summary..."
          onApply={() => {
            setLogAppliedDate(logDraftDate);
            setLogActor(logDraftActor);
            setLogActionFilter(logDraftAction);
            setLogModule(logDraftModule);
            setLogStatus(logDraftStatus);
            setLogSearch(logDraftSearch);
            setLogPage(1);
          }}
          onReset={() => {
            setLogDraftDate({ preset: 'all' });
            setLogAppliedDate({ preset: 'all' });
            setLogDraftActor('ALL');
            setLogActor('ALL');
            setLogDraftAction('ALL');
            setLogActionFilter('ALL');
            setLogDraftModule('ALL');
            setLogModule('ALL');
            setLogDraftStatus('ALL');
            setLogStatus('ALL');
            setLogDraftSearch('');
            setLogSearch('');
            setLogPage(1);
          }}
          activeChips={[
            ...(logAppliedDate.preset !== 'all' ? [{ key: 'd', label: logRange.label }] : []),
            ...(logActor !== 'ALL' ? [{ key: 'a', label: `Staff: ${logActor}` }] : []),
            ...(logActionFilter !== 'ALL' ? [{ key: 'act', label: `Action: ${logActionFilter}` }] : []),
            ...(logModule !== 'ALL' ? [{ key: 'm', label: `Module: ${logModule}` }] : []),
            ...(logStatus !== 'ALL' ? [{ key: 's', label: `Result: ${logStatus}` }] : []),
            ...(logSearch ? [{ key: 'q', label: `Search: ${logSearch}` }] : []),
          ]}
          totalCount={auditLogs.length}
          filteredCount={filteredLogs.length}
        >
          <FilterSelect
            label="Admin / Staff"
            value={logDraftActor}
            onChange={setLogDraftActor}
            options={[{ value: 'ALL', label: 'All Staff' }, ...distinctActors.map((a) => ({ value: a, label: a }))]}
          />
          <FilterSelect
            label="Action Type"
            value={logDraftAction}
            onChange={setLogDraftAction}
            options={[{ value: 'ALL', label: 'All Actions' }, ...distinctActions.map((a) => ({ value: a, label: a }))]}
          />
          <FilterSelect
            label="Module"
            value={logDraftModule}
            onChange={setLogDraftModule}
            options={[{ value: 'ALL', label: 'All Modules' }, ...MATRIX_MODULES.map((m) => ({ value: m, label: m.replace('_', ' ') }))]}
          />
          <FilterSelect
            label="Result Status"
            value={logDraftStatus}
            onChange={setLogDraftStatus}
            options={[
              { value: 'ALL', label: 'All Results' },
              { value: 'SUCCESS', label: 'Success' },
              { value: 'DENIED', label: 'Denied (403)' },
            ]}
          />
        </AdminFilterBar>

        <MithraCard className="p-4 text-xs space-y-3">
          {pagedLogs.length === 0 ? (
            <TableEmptyState />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                    <tr>
                      <th className="p-2.5">Admin Name</th>
                      <th className="p-2.5">Action</th>
                      <th className="p-2.5">Module</th>
                      <th className="p-2.5">Date & Time (IST)</th>
                      <th className="p-2.5 text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9D6]">
                    {pagedLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-2.5">
                          <div className="font-bold text-[#0F3D2E]">{log.actorName}</div>
                          <div className="text-[10px] text-[#7A5B0B]">{log.actorRole}</div>
                        </td>
                        <td className="p-2.5">
                          <div className="font-semibold text-[#0F3D2E]">{log.action}</div>
                          <div className="text-[11px] text-[#5C665E]">{log.summary}</div>
                        </td>
                        <td className="p-2.5 capitalize">{log.module.replace('_', ' ')}</td>
                        <td className="p-2.5 tabular-nums">{log.timestamp}</td>
                        <td className="p-2.5 text-right">
                          <PillBadge tone={(log.status ?? 'SUCCESS') === 'SUCCESS' ? 'green' : 'red'}>
                            {log.status ?? 'SUCCESS'}
                          </PillBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TablePaginationBar
                page={logPage}
                pageSize={logPageSize}
                totalItems={filteredLogs.length}
                onPageChange={setLogPage}
                onPageSizeChange={setLogPageSize}
              />
            </>
          )}
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 18: SYSTEM SETTINGS & ECOSYSTEM SHORTCUTS
// ============================================================================
export function SettingsAdminPage() {
  const { settings, updateSettings } = useAdminStore();

  return (
    <div className="space-y-5">
      <SectionTitle
        title="18. System Settings, Feature Toggles & Ecosystem Shortcuts"
        subtitle="Application branding, default Pollachi location, Mithra Ecosystem shortcuts, Maintenance Mode & Phase 12 Cloud reference config"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 text-xs">
        <MithraCard className="p-5 space-y-3">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#C59B27]" /> Core Application Settings
          </h3>
          <div>
            <label className="mb-1 block font-semibold">Application Name (Tamil)</label>
            <input
              value={settings.appName.ta}
              onChange={(e) => updateSettings({ appName: { ...settings.appName, ta: e.target.value } })}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Application Name (English)</label>
            <input
              value={settings.appName.en}
              onChange={(e) => updateSettings({ appName: { ...settings.appName, en: e.target.value } })}
              className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold">Default Location</label>
              <select
                value={settings.defaultLocationId}
                onChange={(e) => updateSettings({ defaultLocationId: e.target.value })}
                className="w-full rounded-xl border border-[#DED6C1] px-3 py-2"
              >
                {LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>{l.name.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Timezone / Currency</label>
              <input disabled value={`${settings.timezone} · ${settings.currency}`} className="w-full rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] px-3 py-2" />
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-[#B91C1C]/30 bg-[#FFF8F8] p-3 font-bold text-[#991B1B] cursor-pointer">
            <span>Maintenance Mode (Public App Banner)</span>
            <input
              type="checkbox"
              checked={settings.maintenanceMode}
              onChange={(e) => updateSettings({ maintenanceMode: e.target.checked })}
              className="h-4 w-4 accent-[#B91C1C]"
            />
          </label>
        </MithraCard>

        <MithraCard className="p-5 space-y-3">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Feature Toggles</h3>
          {(
            [
              ['dailyHoroscopeSubscription', 'Premium Daily Horoscope Subscription (₹30/30d)'],
              ['biodataPdfGenerator', 'Matrimonial Biodata 1-Page PDF Generator (₹10)'],
              ['astrologerMarketplace', 'Paid Astrologer Marketplace (₹500+)'],
              ['gocharaModule', 'Gochara Planetary Transits Module'],
              ['ecosystemShortcuts', 'Home Screen Mithra Ecosystem Shortcuts'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 cursor-pointer">
              <span className="font-semibold text-[#0F3D2E]">{label}</span>
              <input
                type="checkbox"
                checked={settings.featureToggles[key]}
                onChange={(e) =>
                  updateSettings({
                    featureToggles: { ...settings.featureToggles, [key]: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-[#0F3D2E]"
              />
            </label>
          ))}
        </MithraCard>
      </div>

      <MithraCard className="p-5 space-y-3 text-xs">
        <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
          Mithra Ecosystem Shortcuts (Shown on User App Home Screen)
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {settings.ecosystemShortcuts.map((eco) => (
            <div key={eco.id} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E]">{eco.name.en} ({eco.name.ta})</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eco.enabled}
                    onChange={(e) =>
                      updateSettings({
                        ecosystemShortcuts: settings.ecosystemShortcuts.map((s) =>
                          s.id === eco.id ? { ...s, enabled: e.target.checked } : s
                        ),
                      })
                    }
                  />
                  Visible
                </label>
              </div>
              <input
                value={eco.url}
                onChange={(e) =>
                  updateSettings({
                    ecosystemShortcuts: settings.ecosystemShortcuts.map((s) =>
                      s.id === eco.id ? { ...s, url: e.target.value } : s
                    ),
                  })
                }
                className="w-full rounded-lg border border-[#DED6C1] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </MithraCard>

      <MithraCard className="p-4 text-xs bg-[#FFFDF6] border-[#C59B27]/50">
        <div className="font-bold text-[#0F3D2E]">Google Cloud Target Configuration Reference (Disconnected in Phase 1 Prototype)</div>
        <div className="mt-1 text-[#5C4408]">
          Project ID Target: <code>mithra-tamil-calendar</code> · API Target: <code>/api/v1</code> · Status: <b>LOCAL DEMO MODE</b>
        </div>
      </MithraCard>
    </div>
  );
}
