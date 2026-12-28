import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertCircle,
  Archive,
  Calendar,
  Cpu,
  Crown,
  Eye,
  FileText,
  Globe,
  IndianRupee,
  Lock,
  MessageSquare,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  extractIstDate,
  getDemoCalendarMonth,
  getDemoHolidaysForYear,
  getDemoPanchangam,
  getTodayIst,
  isTimestampInIstRange,
  LOCATIONS,
  NAKSHATRAS,
  RASIS,
  resolveIstDateRange,
  shiftIstDate,
  TAMIL_MONTHS,
} from '@mithra/shared-utils';
import type { DateFilterPreset, DateFilterValue } from '@mithra/shared-utils';
import { MithraApi } from '@mithra/api-client';
import { MithraButton, MithraCard, MithraModal, PillBadge, SectionTitle } from '@mithra/ui';
import type { FeedbackRecord, HolidayType, UserProfile } from '@mithra/types';
import {
  AdminFilterBar,
  FilterSelect,
  SortableTh,
  TableEmptyState,
  TablePaginationBar,
} from '../components/AdminFilterBar';
import type { ActiveFilterChip } from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';

// ============================================================================
// MODULE 1: EXECUTIVE DASHBOARD (Real PostgreSQL API on Production; Demo Store Locally)
// ============================================================================
const isAdminProdHost = () =>
  typeof window !== 'undefined' && Boolean(window.location?.hostname?.endsWith('vaishyutamilcalendar.in'));

function LiveDashboardView() {
  const [range, setRange] = useState<'today' | 'yesterday' | 'last_7_days' | 'this_month' | 'last_month' | 'this_year'>('this_month');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    kpis?: Record<string, number>;
    dailyRegistrationTrend?: Array<{ date_ist: string; registrations: number }>;
    locationStats?: Array<{ state: string; district: string; users_count: number }>;
  } | null>(null);

  const load = async (r = range) => {
    setLoading(true);
    setError(null);
    try {
      const res = await MithraApi.getAdminDashboard(r);
      setData(res as typeof data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live dashboard data.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(range);
  }, [range]);

  const k = data?.kpis ?? {};
  const liveKpis = [
    { label: 'Total Registered Users', value: k.total_users ?? 0, icon: Users },
    { label: "Today's Registrations", value: k.today_registrations ?? 0, icon: Users },
    { label: "Yesterday's Registrations", value: k.yesterday_registrations ?? 0, icon: Calendar },
    { label: 'Last 7 Days', value: k.last_7_days_registrations ?? 0, icon: Activity },
    { label: 'Active Users', value: k.active_users ?? 0, icon: UserCheck },
    { label: 'Inactive Users', value: k.inactive_users ?? 0, icon: Users },
    { label: 'Daily Active Users (DAU)', value: k.daily_active_users ?? 0, icon: Activity },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle
          title="1. Admin Executive Dashboard"
          subtitle="Live PostgreSQL metrics (Asia/Kolkata IST · zero demo data)"
        />
        <div className="flex items-center gap-2 text-xs">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as typeof range)}
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5 font-semibold text-[#0F3D2E]"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="this_year">This Year</option>
          </select>
          <MithraButton variant="outline" size="sm" onClick={() => void load(range)} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </MithraButton>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          Live Dashboard API: {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 text-xs">
        {liveKpis.map((item) => {
          const Icon = item.icon;
          return (
            <MithraCard key={item.label} ornate className="p-4">
              <div className="flex items-center justify-between text-[#5C665E]">
                <span>{item.label}</span>
                <Icon className="h-4 w-4 text-[#C59B27]" />
              </div>
              <div className="mt-1.5 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                {error ? '—' : Number(item.value).toLocaleString('en-IN')}
              </div>
            </MithraCard>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <MithraCard className="p-4">
          <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Daily Registrations Trend (IST)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(data?.dailyRegistrationTrend ?? []).map((r) => ({ date: String(r.date_ist).slice(5, 10), registrations: r.registrations }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE8D4" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="registrations" fill="#0F3D2E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </MithraCard>

        <MithraCard className="p-4">
          <h3 className="mb-3 font-serif text-sm font-bold text-[#0F3D2E]">Top Districts / States</h3>
          {(data?.locationStats ?? []).length === 0 ? (
            <p className="py-12 text-center text-[#5C665E]">No live user location records in this range yet.</p>
          ) : (
            <div className="space-y-2">
              {(data?.locationStats ?? []).map((loc, idx) => (
                <div key={idx} className="flex items-center justify-between border-b border-[#F0E9D6] py-1.5">
                  <span className="font-semibold text-[#0F3D2E]">{loc.district || loc.state || 'Unknown'}</span>
                  <span className="font-bold tabular-nums">{loc.users_count}</span>
                </div>
              ))}
            </div>
          )}
        </MithraCard>
      </div>
    </div>
  );
}

function LiveUsersView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [q, setQ] = useState('');

  const load = async (search = q) => {
    setLoading(true);
    setError(null);
    try {
      const res = await MithraApi.getAdminUsers({ page: 1, limit: 100, q: search.trim() || undefined });
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live users.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load('');
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle
          title="2. User Management"
          subtitle="Live PostgreSQL registered users directory (zero demo data)"
        />
        <div className="flex items-center gap-2 text-xs">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or mobile..."
            className="rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5"
          />
          <MithraButton variant="outline" size="sm" onClick={() => void load(q)} disabled={loading}>
            {loading ? 'Loading...' : 'Search / Refresh'}
          </MithraButton>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          Live Users API: {error}
        </div>
      )}

      <MithraCard className="p-4 text-xs">
        {rows.length === 0 ? (
          <p className="py-10 text-center text-[#5C665E]">
            {error ? 'Sign in with Firebase Admin Auth to load live registered users.' : 'No live registered users found yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2.5">Name</th>
                  <th className="p-2.5">Mobile / Email</th>
                  <th className="p-2.5">Location</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Registered (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {rows.map((u, idx) => (
                  <tr key={String(u.id ?? idx)}>
                    <td className="p-2.5 font-bold text-[#0F3D2E]">{String(u.display_name ?? u.name ?? 'User')}</td>
                    <td className="p-2.5 font-mono text-[11px]">{String(u.mobile_number ?? u.email ?? '—')}</td>
                    <td className="p-2.5">{String(u.district ?? u.city ?? u.state ?? '—')}</td>
                    <td className="p-2.5">
                      <PillBadge tone={String(u.account_status) === 'ACTIVE' ? 'green' : 'gold'}>
                        {String(u.account_status ?? 'ACTIVE')}
                      </PillBadge>
                    </td>
                    <td className="p-2.5 tabular-nums">
                      {u.created_at ? new Date(String(u.created_at)).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </MithraCard>
    </div>
  );
}

export function DashboardPage() {
  if (isAdminProdHost()) return <LiveDashboardView />;
  const navigate = useNavigate();
  const { users, userActivities, subscribers, astrologers, payments, auditLogs, generationBatches } =
    useAdminStore();

  const defaultDate: DateFilterValue = { preset: 'this_year' };
  const [draftDate, setDraftDate] = useState<DateFilterValue>(defaultDate);
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>(defaultDate);

  const activeRange = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  // Exact IST preset ranges for fixed summary cards
  const todayRange = useMemo(() => resolveIstDateRange({ preset: 'today' }), []);
  const yesterdayRange = useMemo(() => resolveIstDateRange({ preset: 'yesterday' }), []);
  const last7Range = useMemo(() => resolveIstDateRange({ preset: 'last_7_days' }), []);
  const thisMonthRange = useMemo(() => resolveIstDateRange({ preset: 'this_month' }), []);
  const lastMonthRange = useMemo(() => resolveIstDateRange({ preset: 'last_month' }), []);

  // Users filtered by active Dashboard date range
  const filteredUsers = useMemo(
    () => users.filter((u) => isTimestampInIstRange(u.createdAt, activeRange)),
    [users, activeRange]
  );

  const filteredPayments = useMemo(
    () => payments.filter((p) => isTimestampInIstRange(p.createdAt, activeRange)),
    [payments, activeRange]
  );

  const todayCount = users.filter((u) => isTimestampInIstRange(u.createdAt, todayRange)).length;
  const yesterdayCount = users.filter((u) => isTimestampInIstRange(u.createdAt, yesterdayRange)).length;
  const last7Count = users.filter((u) => isTimestampInIstRange(u.createdAt, last7Range)).length;
  const thisMonthCount = users.filter((u) => isTimestampInIstRange(u.createdAt, thisMonthRange)).length;
  const lastMonthCount = users.filter((u) => isTimestampInIstRange(u.createdAt, lastMonthRange)).length;

  const activeUsersInRange = filteredUsers.filter((u) => (u.accountStatus ?? 'ACTIVE') === 'ACTIVE').length;
  const inactiveUsersInRange = filteredUsers.filter((u) => u.accountStatus === 'INACTIVE').length;
  const dauToday = new Set(
    userActivities.filter((a) => isTimestampInIstRange(a.activityDate, todayRange)).map((a) => a.userId)
  ).size;

  const pendingAstrologers = astrologers.filter((a) => a.verificationStatus === 'PENDING').length;
  const activeSubs = subscribers.filter((s) => s.status === 'ACTIVE').length;
  const totalRevenueInRange = filteredPayments
    .filter((p) => p.status === 'SUCCESS')
    .reduce((a, b) => a + b.amountInr, 0);
  const latestBatch = generationBatches[0];

  const buildUsersLink = (preset: DateFilterPreset, extra?: Record<string, string>) => {
    const qs = new URLSearchParams();
    qs.set('preset', preset);
    if (preset === 'custom' && appliedDate.from) qs.set('from', appliedDate.from);
    if (preset === 'custom' && appliedDate.to) qs.set('to', appliedDate.to);
    if (extra) {
      Object.entries(extra).forEach(([k, v]) => qs.set(k, v));
    }
    return `/users?${qs.toString()}`;
  };

  // Clickable User & Registration KPIs (Click navigates directly to filtered Users list!)
  const userKpis = [
    { label: 'Total Registered Users', value: filteredUsers.length, sub: `${users.length} all-time`, to: buildUsersLink(appliedDate.preset), icon: Users },
    { label: "Today's New Registrations", value: todayCount, sub: todayRange.from ?? '', to: buildUsersLink('today'), icon: Users },
    { label: "Yesterday's Registrations", value: yesterdayCount, sub: yesterdayRange.from ?? '', to: buildUsersLink('yesterday'), icon: Calendar },
    { label: 'Last 7 Days Registrations', value: last7Count, sub: 'Inclusive 7-day IST', to: buildUsersLink('last_7_days'), icon: Activity },
    { label: 'This Month Registrations', value: thisMonthCount, sub: 'Current IST month', to: buildUsersLink('this_month'), icon: Calendar },
    { label: 'Last Month Registrations', value: lastMonthCount, sub: 'Previous IST month', to: buildUsersLink('last_month'), icon: Calendar },
    { label: 'Active Users (In Range)', value: activeUsersInRange, sub: 'Click to view active', to: buildUsersLink(appliedDate.preset, { status: 'ACTIVE' }), icon: UserCheck },
    { label: 'Inactive Users (In Range)', value: inactiveUsersInRange, sub: 'Click to view inactive', to: buildUsersLink(appliedDate.preset, { status: 'INACTIVE' }), icon: Users },
    { label: 'Daily Active Users (DAU)', value: dauToday, sub: 'Active today (IST)', to: '/users?tab=activity&preset=today', icon: Activity },
  ];

  // Chart 1 & 3: Daily Registration Bar & Trend (last 7 days or filtered range dates)
  const dailyRegData = useMemo(() => {
    const today = getTodayIst();
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = shiftIstDate(today, -(6 - idx));
      const count = filteredUsers.filter((u) => extractIstDate(u.createdAt) === d).length;
      const dau = new Set(userActivities.filter((a) => extractIstDate(a.activityDate) === d).map((a) => a.userId)).size;
      return { date: d.slice(5), registrations: count, active: dau };
    });
  }, [filteredUsers, userActivities]);

  // Chart 2: Monthly User Growth
  const monthlyGrowthData = useMemo(() => {
    const buckets: Record<string, number> = {};
    filteredUsers.forEach((u) => {
      const ym = (extractIstDate(u.createdAt) ?? '2026-12').slice(0, 7);
      buckets[ym] = (buckets[ym] ?? 0) + 1;
    });
    const keys = Object.keys(buckets).sort();
    let cumulative = 0;
    return keys.map((k) => {
      cumulative += buckets[k];
      return { month: k, newUsers: buckets[k], cumulative };
    });
  }, [filteredUsers]);

  // Chart 4: Location-wise Registration Statistics
  const locationStats = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredUsers.forEach((u) => {
      const label = u.district || u.city || 'Unknown';
      counts[label] = (counts[label] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredUsers]);

  const activeChips: ActiveFilterChip[] =
    appliedDate.preset !== defaultDate.preset
      ? [{ key: 'date', label: activeRange.label, onRemove: () => { setDraftDate(defaultDate); setAppliedDate(defaultDate); } }]
      : [];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="1. Admin Executive Dashboard"
        subtitle="Click any registration or activity metric to jump directly to the matching filtered User List (IST)"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        allowAllDates
        onApply={() => setAppliedDate(draftDate)}
        onReset={() => {
          setDraftDate(defaultDate);
          setAppliedDate(defaultDate);
        }}
        activeChips={activeChips}
        totalCount={users.length}
        filteredCount={filteredUsers.length}
      />

      {/* 9 Clickable User Registration & Activity KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {userKpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => navigate(k.to)}
              className="group rounded-2xl border border-[#C59B27]/40 bg-gradient-to-b from-white to-[#FDFBF4] p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#0F3D2E] hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#5C665E]">{k.label}</div>
                  <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                    {k.value}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#7A5B0B] group-hover:underline">
                    {k.sub} →
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F3D2E] text-[#E5C76B]">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Commercial Summary Strip (Synced with Dashboard Date Filter) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
        <MithraCard className="p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[#5C665E]">Revenue in Selected Range</div>
            <div className="font-serif text-lg font-extrabold text-[#0F3D2E]">
              ₹{totalRevenueInRange.toLocaleString('en-IN')}
            </div>
          </div>
          <IndianRupee className="h-5 w-5 text-[#C59B27]" />
        </MithraCard>
        <MithraCard className="p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[#5C665E]">Active ₹30 Subscribers</div>
            <div className="font-serif text-lg font-extrabold text-[#0F3D2E]">{activeSubs}</div>
          </div>
          <Crown className="h-5 w-5 text-[#C59B27]" />
        </MithraCard>
        <MithraCard className="p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[#5C665E]">Pending Astrologer Approvals</div>
            <div className="font-serif text-lg font-extrabold text-[#0F3D2E]">{pendingAstrologers}</div>
          </div>
          <FileText className="h-5 w-5 text-[#C59B27]" />
        </MithraCard>
      </div>

      {/* 4 Required User Registration & Growth Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <MithraCard className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Daily User Registration Chart (7-Day Window)</h3>
            <PillBadge tone="green">IST Dates</PillBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyRegData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="registrations" fill="#0F3D2E" radius={[6, 6, 0, 0]} name="New Registrations" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </MithraCard>

        <MithraCard className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Monthly User Growth Chart</h3>
            <PillBadge tone="gold">{activeRange.preset.replace('_', ' ')}</PillBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyGrowthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="cumulative" stroke="#0F3D2E" fill="#0F3D2E" fillOpacity={0.25} name="Cumulative Users" />
                <Area type="monotone" dataKey="newUsers" stroke="#C59B27" fill="#C59B27" fillOpacity={0.6} name="New Users" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </MithraCard>

        <MithraCard className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">User Registration & DAU Trend</h3>
            <PillBadge tone="blue">Daily Trend</PillBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyRegData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="registrations" stroke="#0F3D2E" strokeWidth={2.5} name="Registrations" />
                <Line type="monotone" dataKey="active" stroke="#C59B27" strokeWidth={2.5} name="Daily Active Users" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </MithraCard>

        <MithraCard className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Location-wise Registration Statistics</h3>
            <PillBadge tone="gold">District Breakdown</PillBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={locationStats} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="district" width={95} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#C59B27" radius={[0, 6, 6, 0]} name="Registered Users" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </MithraCard>
      </div>

      {/* Pending Tasks & Recent Audit Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <MithraCard className="p-4 space-y-2.5 text-xs">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Pending Operational Tasks</h3>
          <div className="flex items-center justify-between rounded-xl border border-[#C59B27]/40 bg-[#FFFDF6] p-3">
            <span><b>{pendingAstrologers}</b> Astrologer certificate approval(s) waiting review</span>
            <Link to="/astrologers" className="font-bold text-[#0F3D2E] hover:underline">Review →</Link>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
            <span>Daily Horoscope Batch ({latestBatch?.targetDate}): <b>{latestBatch?.status}</b></span>
            <Link to="/subscriptions" className="font-bold text-[#0F3D2E] hover:underline">Approve →</Link>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#B91C1C]/25 bg-[#FFF6F6] p-3">
            <span><b>{users.filter((u) => u.deletionRequested).length}</b> User account deletion request(s)</span>
            <Link to="/users?status=DELETION" className="font-bold text-[#991B1B] hover:underline">Inspect →</Link>
          </div>
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Recent Admin Activity Logs</h3>
            <Link to="/staff-permissions" className="font-bold text-[#7A5B0B] hover:underline">Filter All Logs →</Link>
          </div>
          {auditLogs.slice(0, 4).map((log) => (
            <div key={log.id} className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-2.5">
              <div className="flex items-center justify-between font-bold text-[#0F3D2E]">
                <span>{log.actorName} · {log.action}</span>
                <span className="text-[10px] font-normal text-[#6A746D]">{log.timestamp}</span>
              </div>
              <div className="mt-0.5 text-[#4A564E]">{log.summary}</div>
            </div>
          ))}
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 2: USER MANAGEMENT + DAILY ACTIVE USERS & ACTIVITY + FEEDBACK MANAGEMENT
// ============================================================================
export function UsersAdminPage() {
  if (isAdminProdHost()) return <LiveUsersView />;
  const [searchParams, setSearchParams] = useSearchParams();
  const { users, userActivities, feedbacks, subscribers, hasPermission, processUserDeletion, updateFeedbackStatus } =
    useAdminStore();

  const initialTab = (searchParams.get('tab') as 'users' | 'activity' | 'feedback') || 'users';
  const [activeTab, setActiveTab] = useState<'users' | 'activity' | 'feedback'>(initialTab);

  // --- USERS DIRECTORY FILTERS (Synced with Dashboard URL Params) ---
  const urlPreset = (searchParams.get('preset') as DateFilterPreset) || 'all';
  const urlStatus = searchParams.get('status') || 'ALL';

  const [uDraftDate, setUDraftDate] = useState<DateFilterValue>({
    preset: urlPreset,
    from: searchParams.get('from') || undefined,
    to: searchParams.get('to') || undefined,
  });
  const [uAppliedDate, setUAppliedDate] = useState<DateFilterValue>(uDraftDate);
  const [uDraftSearch, setUDraftSearch] = useState('');
  const [uSearch, setUSearch] = useState('');
  const [uDraftStatus, setUDraftStatus] = useState(urlStatus);
  const [uStatus, setUStatus] = useState(urlStatus);
  const [uDraftSource, setUDraftSource] = useState('ALL');
  const [uSource, setUSource] = useState('ALL');
  const [uDraftState, setUDraftState] = useState('ALL');
  const [uState, setUState] = useState('ALL');
  const [uDraftDistrict, setUDraftDistrict] = useState('ALL');
  const [uDistrict, setUDistrict] = useState('ALL');
  const [uDraftCity, setUDraftCity] = useState('ALL');
  const [uCity, setUCity] = useState('ALL');
  const [uDraftDevice, setUDraftDevice] = useState('ALL');
  const [uDevice, setUDevice] = useState('ALL');
  const [uSortBy, setUSortBy] = useState('createdAt');
  const [uSortDir, setUSortDir] = useState<'asc' | 'desc'>('desc');
  const [uPage, setUPage] = useState(1);
  const [uPageSize, setUPageSize] = useState(5);
  const [inspectUser, setInspectUser] = useState<UserProfile | null>(null);

  // Sync URL params if navigating from Dashboard KPIs
  useEffect(() => {
    const tParam = (searchParams.get('tab') as 'users' | 'activity' | 'feedback') || 'users';
    const pParam = (searchParams.get('preset') as DateFilterPreset) || 'all';
    const sParam = searchParams.get('status') || 'ALL';
    setActiveTab(tParam);
    const nextDate: DateFilterValue = {
      preset: pParam,
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
    };
    setUDraftDate(nextDate);
    setUAppliedDate(nextDate);
    setUDraftStatus(sParam);
    setUStatus(sParam);
    setUPage(1);
  }, [searchParams]);

  const uRange = useMemo(() => resolveIstDateRange(uAppliedDate), [uAppliedDate]);
  const canViewPhone = hasPermission('users', 'edit');

  const distinctStates = Array.from(new Set(users.map((u) => u.state).filter(Boolean))) as string[];
  const distinctDistricts = Array.from(new Set(users.map((u) => u.district).filter(Boolean))) as string[];
  const distinctCities = Array.from(new Set(users.map((u) => u.city).filter(Boolean))) as string[];

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => isTimestampInIstRange(u.createdAt, uRange))
      .filter((u) => {
        if (uStatus === 'ALL') return true;
        if (uStatus === 'DELETION') return Boolean(u.deletionRequested);
        return (u.accountStatus ?? 'ACTIVE') === uStatus;
      })
      .filter((u) => uSource === 'ALL' || u.registrationSource === uSource)
      .filter((u) => uState === 'ALL' || u.state === uState)
      .filter((u) => uDistrict === 'ALL' || u.district === uDistrict)
      .filter((u) => uCity === 'ALL' || u.city === uCity)
      .filter((u) => uDevice === 'ALL' || u.deviceType === uDevice)
      .filter(
        (u) =>
          !uSearch.trim() ||
          u.name.toLowerCase().includes(uSearch.toLowerCase()) ||
          u.id.toLowerCase().includes(uSearch.toLowerCase()) ||
          u.mobile.includes(uSearch)
      )
      .sort((a, b) => {
        const dir = uSortDir === 'asc' ? 1 : -1;
        const valA = String((a as unknown as Record<string, unknown>)[uSortBy] ?? '');
        const valB = String((b as unknown as Record<string, unknown>)[uSortBy] ?? '');
        return valA.localeCompare(valB) * dir;
      });
  }, [users, uRange, uStatus, uSource, uState, uDistrict, uCity, uDevice, uSearch, uSortBy, uSortDir]);

  const pagedUsers = filteredUsers.slice((uPage - 1) * uPageSize, uPage * uPageSize);

  const resetUserFilters = () => {
    const def: DateFilterValue = { preset: 'all' };
    setUDraftDate(def);
    setUAppliedDate(def);
    setUDraftSearch('');
    setUSearch('');
    setUDraftStatus('ALL');
    setUStatus('ALL');
    setUDraftSource('ALL');
    setUSource('ALL');
    setUDraftState('ALL');
    setUState('ALL');
    setUDraftDistrict('ALL');
    setUDistrict('ALL');
    setUDraftCity('ALL');
    setUCity('ALL');
    setUDraftDevice('ALL');
    setUDevice('ALL');
    setUPage(1);
    setSearchParams({});
  };

  const userChips: ActiveFilterChip[] = [];
  if (uAppliedDate.preset !== 'all') userChips.push({ key: 'date', label: uRange.label });
  if (uStatus !== 'ALL') userChips.push({ key: 'status', label: `Status: ${uStatus}` });
  if (uSource !== 'ALL') userChips.push({ key: 'src', label: `Source: ${uSource}` });
  if (uState !== 'ALL') userChips.push({ key: 'st', label: `State: ${uState}` });
  if (uDistrict !== 'ALL') userChips.push({ key: 'dist', label: `District: ${uDistrict}` });
  if (uCity !== 'ALL') userChips.push({ key: 'city', label: `City: ${uCity}` });
  if (uDevice !== 'ALL') userChips.push({ key: 'dev', label: `Device: ${uDevice}` });
  if (uSearch) userChips.push({ key: 'q', label: `Search: ${uSearch}` });

  // --- ACTIVITY TAB STATE (DAU / WAU / MAU + Activity Filters) ---
  const [aDraftDate, setADraftDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const [aAppliedDate, setAAppliedDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const [aDraftUser, setADraftUser] = useState('');
  const [aUser, setAUser] = useState('');
  const [aDraftDevice, setADraftDevice] = useState('ALL');
  const [aDevice, setADevice] = useState('ALL');
  const [aDraftType, setADraftType] = useState('ALL');
  const [aType, setAType] = useState('ALL');
  const [aPage, setAPage] = useState(1);
  const [aPageSize, setAPageSize] = useState(5);

  const aRange = useMemo(() => resolveIstDateRange(aAppliedDate), [aAppliedDate]);
  const dauCount = new Set(userActivities.filter((x) => isTimestampInIstRange(x.activityDate, resolveIstDateRange({ preset: 'today' }))).map((x) => x.userId)).size;
  const wauCount = new Set(userActivities.filter((x) => isTimestampInIstRange(x.activityDate, resolveIstDateRange({ preset: 'last_7_days' }))).map((x) => x.userId)).size;
  const mauCount = new Set(userActivities.filter((x) => isTimestampInIstRange(x.activityDate, resolveIstDateRange({ preset: 'this_month' }))).map((x) => x.userId)).size;

  const filteredActivities = useMemo(() => {
    return userActivities
      .filter((a) => isTimestampInIstRange(a.activityDate, aRange))
      .filter((a) => aDevice === 'ALL' || a.deviceType === aDevice)
      .filter((a) => aType === 'ALL' || a.activityType === aType)
      .filter((a) => !aUser.trim() || a.userName.toLowerCase().includes(aUser.toLowerCase()) || a.userId.includes(aUser));
  }, [userActivities, aRange, aDevice, aType, aUser]);
  const pagedActivities = filteredActivities.slice((aPage - 1) * aPageSize, aPage * aPageSize);

  // --- FEEDBACK TAB STATE ---
  const [fDraftDate, setFDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [fAppliedDate, setFAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [fDraftSearch, setFDraftSearch] = useState('');
  const [fSearch, setFSearch] = useState('');
  const [fDraftCat, setFDraftCat] = useState('ALL');
  const [fCat, setFCat] = useState('ALL');
  const [fDraftStatus, setFDraftStatus] = useState('ALL');
  const [fStatus, setFStatus] = useState('ALL');
  const [fPage, setFPage] = useState(1);
  const [fPageSize, setFPageSize] = useState(5);

  const fRange = useMemo(() => resolveIstDateRange(fAppliedDate), [fAppliedDate]);
  const filteredFeedbacks = useMemo(() => {
    return feedbacks
      .filter((f) => isTimestampInIstRange(f.submittedAt, fRange))
      .filter((f) => fCat === 'ALL' || f.category === fCat)
      .filter((f) => fStatus === 'ALL' || f.status === fStatus)
      .filter(
        (f) =>
          !fSearch.trim() ||
          f.userName.toLowerCase().includes(fSearch.toLowerCase()) ||
          f.subject.toLowerCase().includes(fSearch.toLowerCase()) ||
          f.id.toLowerCase().includes(fSearch.toLowerCase())
      );
  }, [feedbacks, fRange, fCat, fStatus, fSearch]);
  const pagedFeedbacks = filteredFeedbacks.slice((fPage - 1) * fPageSize, fPage * fPageSize);

  const maskPhone = (m: string) => (canViewPhone ? `+91 ${m}` : `+91 ••••••${m.slice(-4)}`);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="2. User Management, Activity & Feedback"
        subtitle="Filter registered users, Daily/Weekly/Monthly active telemetry, and user feedback (Asia/Kolkata IST)"
      />

      {/* Sub-Tabs inside Module 2 (Zero duplicate sidebar modules) */}
      <div className="inline-flex flex-wrap rounded-xl border border-[#E6DEC8] bg-white p-1 text-xs font-bold gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
            activeTab === 'users' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'
          }`}
        >
          <Users className="h-3.5 w-3.5" /> Users Directory ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('activity')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
            activeTab === 'activity' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'
          }`}
        >
          <Activity className="h-3.5 w-3.5" /> Daily Active Users & Activity
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('feedback')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
            activeTab === 'feedback' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" /> Feedback ({feedbacks.length})
        </button>
      </div>

      {/* TAB 1: USERS DIRECTORY */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <AdminFilterBar
            dateValue={uDraftDate}
            onDateChange={setUDraftDate}
            searchValue={uDraftSearch}
            onSearchChange={setUDraftSearch}
            searchPlaceholder="Name, User ID, Mobile..."
            onApply={() => {
              setUAppliedDate(uDraftDate);
              setUSearch(uDraftSearch);
              setUStatus(uDraftStatus);
              setUSource(uDraftSource);
              setUState(uDraftState);
              setUDistrict(uDraftDistrict);
              setUCity(uDraftCity);
              setUDevice(uDraftDevice);
              setUPage(1);
            }}
            onReset={resetUserFilters}
            activeChips={userChips}
            totalCount={users.length}
            filteredCount={filteredUsers.length}
          >
            <FilterSelect
              label="Account Status"
              value={uDraftStatus}
              onChange={setUDraftStatus}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'DELETION', label: 'Deletion Requested' },
              ]}
            />
            <FilterSelect
              label="Registration Source"
              value={uDraftSource}
              onChange={setUDraftSource}
              options={[
                { value: 'ALL', label: 'All Sources' },
                { value: 'Android App', label: 'Android App' },
                { value: 'Mobile Web', label: 'Mobile Web' },
                { value: 'Desktop Web', label: 'Desktop Web' },
              ]}
            />
            <FilterSelect
              label="State"
              value={uDraftState}
              onChange={setUDraftState}
              options={[{ value: 'ALL', label: 'All States' }, ...distinctStates.map((s) => ({ value: s, label: s }))]}
            />
            <FilterSelect
              label="District"
              value={uDraftDistrict}
              onChange={setUDraftDistrict}
              options={[{ value: 'ALL', label: 'All Districts' }, ...distinctDistricts.map((d) => ({ value: d, label: d }))]}
            />
            <FilterSelect
              label="City"
              value={uDraftCity}
              onChange={setUDraftCity}
              options={[{ value: 'ALL', label: 'All Cities' }, ...distinctCities.map((c) => ({ value: c, label: c }))]}
            />
            <FilterSelect
              label="Device Type"
              value={uDraftDevice}
              onChange={setUDraftDevice}
              options={[
                { value: 'ALL', label: 'All Devices' },
                { value: 'Android', label: 'Android' },
                { value: 'iOS', label: 'iOS' },
                { value: 'Web', label: 'Web' },
              ]}
            />
          </AdminFilterBar>

          <MithraCard className="p-4 space-y-3">
            {pagedUsers.length === 0 ? (
              <TableEmptyState onReset={resetUserFilters} />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                      <tr>
                        <SortableTh label="User ID" column="id" sortBy={uSortBy} sortDir={uSortDir} onSort={(c) => { setUSortDir(uSortBy === c && uSortDir === 'asc' ? 'desc' : 'asc'); setUSortBy(c); }} />
                        <SortableTh label="Name" column="name" sortBy={uSortBy} sortDir={uSortDir} onSort={(c) => { setUSortDir(uSortBy === c && uSortDir === 'asc' ? 'desc' : 'asc'); setUSortBy(c); }} />
                        <th className="p-2.5">Mobile Number</th>
                        <SortableTh label="Registration Date" column="createdAt" sortBy={uSortBy} sortDir={uSortDir} onSort={(c) => { setUSortDir(uSortBy === c && uSortDir === 'asc' ? 'desc' : 'asc'); setUSortBy(c); }} />
                        <th className="p-2.5">Location</th>
                        <th className="p-2.5">Account Status</th>
                        <th className="p-2.5">Last Active</th>
                        <th className="p-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9D6]">
                      {pagedUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#FDFBF4]/70">
                          <td className="p-2.5 font-mono text-[11px] font-semibold text-[#5C665E]">{u.id}</td>
                          <td className="p-2.5">
                            <div className="font-bold text-[#0F3D2E]">{u.name}</div>
                            <div className="text-[10px] text-[#7A5B0B]">
                              {u.registrationSource ?? 'N/A'} · {u.deviceType ?? 'N/A'}
                            </div>
                          </td>
                          <td className="p-2.5 tabular-nums">{maskPhone(u.mobile)}</td>
                          <td className="p-2.5 tabular-nums font-semibold">{u.createdAt}</td>
                          <td className="p-2.5">
                            <div>{u.city ?? '—'}, {u.district ?? '—'}</div>
                            <div className="text-[10px] text-[#6A746D]">{u.state ?? '—'}</div>
                          </td>
                          <td className="p-2.5">
                            {u.deletionRequested ? (
                              <PillBadge tone="red">Deletion Req</PillBadge>
                            ) : (
                              <PillBadge tone={(u.accountStatus ?? 'ACTIVE') === 'ACTIVE' ? 'green' : 'neutral'}>
                                {u.accountStatus ?? 'ACTIVE'}
                              </PillBadge>
                            )}
                          </td>
                          <td className="p-2.5 tabular-nums text-[11px] text-[#5C665E]">
                            {u.lastActiveAt ?? 'Not tracked'}
                          </td>
                          <td className="p-2.5 text-right">
                            <div className="flex justify-end gap-1.5">
                              <MithraButton variant="outline" size="sm" onClick={() => setInspectUser(u)}>
                                <Eye className="h-3.5 w-3.5" /> View
                              </MithraButton>
                              {u.deletionRequested && (
                                <MithraButton variant="danger" size="sm" onClick={() => processUserDeletion(u.id)}>
                                  <Trash2 className="h-3.5 w-3.5" /> Purge
                                </MithraButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePaginationBar
                  page={uPage}
                  pageSize={uPageSize}
                  totalItems={filteredUsers.length}
                  onPageChange={setUPage}
                  onPageSizeChange={setUPageSize}
                />
              </>
            )}
          </MithraCard>
        </div>
      )}

      {/* TAB 2: DAILY ACTIVE USERS & USER ACTIVITY */}
      {activeTab === 'activity' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <MithraCard ornate className="p-4">
              <div className="text-[#5C665E]">Daily Active Users (Today IST)</div>
              <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E]">{dauCount}</div>
            </MithraCard>
            <MithraCard ornate className="p-4">
              <div className="text-[#5C665E]">Weekly Active Users (Last 7 Days)</div>
              <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E]">{wauCount}</div>
            </MithraCard>
            <MithraCard ornate className="p-4">
              <div className="text-[#5C665E]">Monthly Active Users (This Month)</div>
              <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E]">{mauCount}</div>
            </MithraCard>
          </div>

          <AdminFilterBar
            dateValue={aDraftDate}
            onDateChange={setADraftDate}
            searchValue={aDraftUser}
            onSearchChange={setADraftUser}
            searchPlaceholder="Filter by User name or ID..."
            onApply={() => {
              setAAppliedDate(aDraftDate);
              setAUser(aDraftUser);
              setADevice(aDraftDevice);
              setAType(aDraftType);
              setAPage(1);
            }}
            onReset={() => {
              const def: DateFilterValue = { preset: 'last_7_days' };
              setADraftDate(def);
              setAAppliedDate(def);
              setADraftUser('');
              setAUser('');
              setADraftDevice('ALL');
              setADevice('ALL');
              setADraftType('ALL');
              setAType('ALL');
              setAPage(1);
            }}
            totalCount={userActivities.length}
            filteredCount={filteredActivities.length}
          >
            <FilterSelect
              label="Device Type"
              value={aDraftDevice}
              onChange={setADraftDevice}
              options={[
                { value: 'ALL', label: 'All Devices' },
                { value: 'Android', label: 'Android' },
                { value: 'iOS', label: 'iOS' },
                { value: 'Web', label: 'Web' },
              ]}
            />
            <FilterSelect
              label="Activity Type"
              value={aDraftType}
              onChange={setADraftType}
              options={[
                { value: 'ALL', label: 'All Activities' },
                { value: 'LOGIN', label: 'Login' },
                { value: 'CALENDAR_VIEW', label: 'Calendar View' },
                { value: 'PANCHANGAM_VIEW', label: 'Panchangam View' },
                { value: 'HOROSCOPE_READ', label: 'Horoscope Read' },
                { value: 'BIODATA_DRAFT', label: 'Biodata Draft' },
              ]}
            />
          </AdminFilterBar>

          <MithraCard className="p-4 space-y-3 text-xs">
            <div className="rounded-xl border border-[#C59B27]/40 bg-[#FFFDF7] px-3 py-2 text-[11px] text-[#5C4408]">
              Note: <b>Total Sessions</b> is marked <i>"Not tracked yet"</i> until backend event telemetry is connected in Phase 3 (no fabricated session numbers).
            </div>
            {pagedActivities.length === 0 ? (
              <TableEmptyState />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                      <tr>
                        <th className="p-2.5">User</th>
                        <th className="p-2.5">Activity Type</th>
                        <th className="p-2.5">Device</th>
                        <th className="p-2.5">Last Login (IST)</th>
                        <th className="p-2.5">Last Activity (IST)</th>
                        <th className="p-2.5">Total Sessions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9D6]">
                      {pagedActivities.map((act) => (
                        <tr key={act.id}>
                          <td className="p-2.5">
                            <div className="font-bold text-[#0F3D2E]">{act.userName}</div>
                            <div className="text-[10px] font-mono text-[#6A746D]">{act.userId}</div>
                          </td>
                          <td className="p-2.5"><PillBadge tone="green">{act.activityType.replace('_', ' ')}</PillBadge></td>
                          <td className="p-2.5">{act.deviceType}</td>
                          <td className="p-2.5 tabular-nums">{act.lastLoginAt}</td>
                          <td className="p-2.5 tabular-nums font-semibold">{act.activityDate}</td>
                          <td className="p-2.5 text-[#6A746D] italic">
                            {act.sessionsTracked === null ? 'Not tracked yet' : act.sessionsTracked}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePaginationBar
                  page={aPage}
                  pageSize={aPageSize}
                  totalItems={filteredActivities.length}
                  onPageChange={setAPage}
                  onPageSizeChange={setAPageSize}
                />
              </>
            )}
          </MithraCard>
        </div>
      )}

      {/* TAB 3: FEEDBACK MANAGEMENT */}
      {activeTab === 'feedback' && (
        <div className="space-y-4">
          <AdminFilterBar
            dateValue={fDraftDate}
            onDateChange={setFDraftDate}
            searchValue={fDraftSearch}
            onSearchChange={setFDraftSearch}
            searchPlaceholder="Feedback ID, User, Subject..."
            onApply={() => {
              setFAppliedDate(fDraftDate);
              setFSearch(fDraftSearch);
              setFCat(fDraftCat);
              setFStatus(fDraftStatus);
              setFPage(1);
            }}
            onReset={() => {
              const def: DateFilterValue = { preset: 'all' };
              setFDraftDate(def);
              setFAppliedDate(def);
              setFDraftSearch('');
              setFSearch('');
              setFDraftCat('ALL');
              setFCat('ALL');
              setFDraftStatus('ALL');
              setFStatus('ALL');
              setFPage(1);
            }}
            totalCount={feedbacks.length}
            filteredCount={filteredFeedbacks.length}
          >
            <FilterSelect
              label="Feedback Category"
              value={fDraftCat}
              onChange={setFDraftCat}
              options={[
                { value: 'ALL', label: 'All Categories' },
                { value: 'CALENDAR_ACCURACY', label: 'Calendar Accuracy' },
                { value: 'PANCHANGAM_TIMING', label: 'Panchangam Timing' },
                { value: 'BIODATA_PDF', label: 'Biodata PDF' },
                { value: 'APP_BUG', label: 'App Bug' },
                { value: 'FEATURE_REQUEST', label: 'Feature Request' },
              ]}
            />
            <FilterSelect
              label="Status"
              value={fDraftStatus}
              onChange={setFDraftStatus}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'REVIEWED', label: 'Reviewed' },
                { value: 'RESOLVED', label: 'Resolved' },
              ]}
            />
          </AdminFilterBar>

          <MithraCard className="p-4 space-y-3 text-xs">
            {pagedFeedbacks.length === 0 ? (
              <TableEmptyState />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                      <tr>
                        <th className="p-2.5">Feedback ID</th>
                        <th className="p-2.5">User</th>
                        <th className="p-2.5">Subject & Category</th>
                        <th className="p-2.5">Submitted Date (IST)</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5 text-right">Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9D6]">
                      {pagedFeedbacks.map((fb) => (
                        <tr key={fb.id}>
                          <td className="p-2.5 font-mono font-bold text-[#0F3D2E]">{fb.id}</td>
                          <td className="p-2.5 font-semibold">{fb.userName}</td>
                          <td className="p-2.5">
                            <div className="font-bold text-[#0F3D2E]">{fb.subject}</div>
                            <div className="text-[11px] text-[#5C665E]">{fb.category.replace('_', ' ')} — {fb.message}</div>
                          </td>
                          <td className="p-2.5 tabular-nums">{fb.submittedAt}</td>
                          <td className="p-2.5">
                            <PillBadge tone={fb.status === 'RESOLVED' ? 'green' : fb.status === 'REVIEWED' ? 'blue' : 'gold'}>
                              {fb.status}
                            </PillBadge>
                          </td>
                          <td className="p-2.5 text-right">
                            <select
                              value={fb.status}
                              onChange={(e) => updateFeedbackStatus(fb.id, e.target.value as FeedbackRecord['status'])}
                              className="rounded-lg border border-[#DED6C1] bg-white px-2 py-1 text-[11px] font-bold text-[#0F3D2E]"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="REVIEWED">Reviewed</option>
                              <option value="RESOLVED">Resolved</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePaginationBar
                  page={fPage}
                  pageSize={fPageSize}
                  totalItems={filteredFeedbacks.length}
                  onPageChange={setFPage}
                  onPageSizeChange={setFPageSize}
                />
              </>
            )}
          </MithraCard>
        </div>
      )}

      {/* Complete User Details Modal (Respects RBAC privacy masking) */}
      <MithraModal
        open={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={inspectUser ? `User Profile — ${inspectUser.name}` : ''}
        subtitle={inspectUser ? `ID: ${inspectUser.id} · Registered ${inspectUser.createdAt}` : ''}
      >
        {inspectUser && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Mobile (RBAC Protected)</div>
                <div className="font-bold text-[#0F3D2E]">{maskPhone(inspectUser.mobile)}</div>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Account Status</div>
                <div className="font-bold text-[#0F3D2E]">{inspectUser.accountStatus ?? 'ACTIVE'}</div>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Location</div>
                <div className="font-bold text-[#0F3D2E]">
                  {inspectUser.city}, {inspectUser.district}, {inspectUser.state}
                </div>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Source / Device</div>
                <div className="font-bold text-[#0F3D2E]">
                  {inspectUser.registrationSource} · {inspectUser.deviceType}
                </div>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Rasi / Nakshatra</div>
                <div className="font-bold text-[#0F3D2E]">
                  {RASIS.find((r) => r.code === inspectUser.rasiCode)?.name.ta ?? '—'} /{' '}
                  {NAKSHATRAS.find((n) => n.code === inspectUser.nakshatraCode)?.name.ta ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
                <div className="text-[#6A746D]">Subscription Status</div>
                <div className="font-bold text-[#0F3D2E]">
                  {subscribers.find((s) => s.userId === inspectUser.id)?.status ?? 'FREE USER'}
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[#C59B27]/40 bg-[#FFFDF7] p-3 text-[11px] text-[#5C4408]">
              Privacy Notice: Private birth time & birth place remain encrypted/isolated and are not exposed in standard directory views.
            </div>
          </div>
        )}
      </MithraModal>
    </div>
  );
}

// ============================================================================
// MODULE 3: MULTI-YEAR CALENDAR LIFECYCLE & HOLIDAY MANAGEMENT
// ============================================================================
export function CalendarAdminPage() {
  const {
    calendarYears,
    holidays,
    addHoliday,
    createCalendarYear,
    generateYearCalculations,
    validateCalendarYear,
    publishCalendarYear,
    archiveCalendarYear,
  } = useAdminStore();

  const [newYearInput, setNewYearInput] = useState('2031');
  const [selectedHolidayYear, setSelectedHolidayYear] = useState<number>(2027);
  const [date, setDate] = useState('2027-06-15');
  const [type, setType] = useState<HolidayType>('GOVT');
  const [nameEn, setNameEn] = useState('');
  const [nameTa, setNameTa] = useState('');

  const dynamicYearHolidays = getDemoHolidaysForYear(selectedHolidayYear);
  const customForYear = holidays.filter(
    (h) => h.date.startsWith(String(selectedHolidayYear)) && !dynamicYearHolidays.some((d) => d.id === h.id)
  );
  const combinedHolidays = [...customForYear, ...dynamicYearHolidays];

  const statusTone = (st: string) => {
    if (st === 'PUBLISHED') return 'green' as const;
    if (st === 'VALIDATED') return 'blue' as const;
    if (st === 'CALCULATED') return 'gold' as const;
    if (st === 'ARCHIVED') return 'neutral' as const;
    return 'red' as const;
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="3. Permanent Multi-Year Calendar Management"
        subtitle="Create unlimited future years, run Thirukanitham + Lahiri calculations, validate, publish (gated) & archive historical years"
      />

      <MithraCard ornate className="p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Calendar Year Lifecycle Pipeline</h3>
            <p className="text-[11px] text-[#5C665E]">
              Rule: Future years start in <b>DRAFT</b> and can NEVER be published until both Thirukanitham Calculations & Validation pass.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={2020}
              max={2100}
              value={newYearInput}
              onChange={(e) => setNewYearInput(e.target.value)}
              className="w-24 rounded-xl border border-[#C59B27] bg-white px-3 py-1.5 font-bold text-[#0F3D2E]"
              aria-label="New Calendar Year"
            />
            <MithraButton
              variant="gold"
              size="sm"
              onClick={() => {
                const yr = Number(newYearInput);
                if (yr >= 2020 && yr <= 2100) {
                  createCalendarYear(yr);
                  setNewYearInput(String(yr + 1));
                }
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Create Year (Draft)
            </MithraButton>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2.5">Year & Tamil Samvatsara</th>
                <th className="p-2.5">Days</th>
                <th className="p-2.5">Calculations</th>
                <th className="p-2.5">Validation</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Lifecycle Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {[...calendarYears].sort((a, b) => b.year - a.year).map((cy) => {
                const canPublish = cy.calculationCompleted && cy.validationCompleted && cy.status !== 'PUBLISHED';
                return (
                  <tr key={cy.year}>
                    <td className="p-2.5">
                      <div className="font-serif text-sm font-extrabold text-[#0F3D2E]">{cy.year}</div>
                      <div className="text-[11px] text-[#7A5B0B]">
                        {cy.tamilYearSpan.en} ({cy.tamilYearSpan.ta})
                      </div>
                    </td>
                    <td className="p-2.5 font-semibold tabular-nums">{cy.daysCount}</td>
                    <td className="p-2.5">
                      <PillBadge tone={cy.calculationCompleted ? 'green' : 'neutral'}>
                        {cy.calculationCompleted ? '✓ Calculated' : 'Pending'}
                      </PillBadge>
                    </td>
                    <td className="p-2.5">
                      <PillBadge tone={cy.validationCompleted ? 'green' : 'neutral'}>
                        {cy.validationCompleted ? '✓ Validated' : 'Pending'}
                      </PillBadge>
                    </td>
                    <td className="p-2.5">
                      <PillBadge tone={statusTone(cy.status)}>{cy.status}</PillBadge>
                    </td>
                    <td className="p-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {cy.status !== 'ARCHIVED' && (
                          <MithraButton variant="outline" size="sm" onClick={() => generateYearCalculations(cy.year)}>
                            <Play className="h-3 w-3" /> {cy.calculationCompleted ? 'Recalc' : 'Generate'}
                          </MithraButton>
                        )}
                        {cy.calculationCompleted && !cy.validationCompleted && cy.status !== 'ARCHIVED' && (
                          <MithraButton variant="outline" size="sm" onClick={() => validateCalendarYear(cy.year)}>
                            <ShieldCheck className="h-3 w-3" /> Validate
                          </MithraButton>
                        )}
                        {cy.status !== 'PUBLISHED' && cy.status !== 'ARCHIVED' && (
                          <MithraButton variant="primary" size="sm" disabled={!canPublish} onClick={() => publishCalendarYear(cy.year)}>
                            <Globe className="h-3 w-3" /> Publish
                          </MithraButton>
                        )}
                        {cy.status === 'PUBLISHED' && (
                          <MithraButton variant="outline" size="sm" onClick={() => archiveCalendarYear(cy.year)}>
                            <Archive className="h-3 w-3" /> Archive
                          </MithraButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </MithraCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <MithraCard className="p-4 lg:col-span-5 space-y-3 text-xs">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Add Holiday Record</h3>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
          <select value={type} onChange={(e) => setType(e.target.value as HolidayType)} className="w-full rounded-xl border border-[#DED6C1] px-3 py-2">
            <option value="GOVT">Government Holiday</option>
            <option value="BANK">Bank Holiday</option>
            <option value="SCHOOL">School Holiday</option>
          </select>
          <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Holiday Name (English)" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
          <input value={nameTa} onChange={(e) => setNameTa(e.target.value)} placeholder="விடுமுறை பெயர் (தமிழ்)" className="w-full rounded-xl border border-[#DED6C1] px-3 py-2" />
          <MithraButton
            variant="primary"
            className="w-full"
            onClick={() => {
              if (!nameEn.trim()) return;
              addHoliday({
                id: `hol-${Date.now()}`,
                date,
                type,
                name: { en: nameEn.trim(), ta: nameTa.trim() || nameEn.trim() },
                region: { ta: 'தமிழ்நாடு', en: 'Tamil Nadu' },
                isDemoData: true,
              });
              setSelectedHolidayYear(Number(date.slice(0, 4)) || selectedHolidayYear);
              setNameEn('');
              setNameTa('');
            }}
          >
            <Plus className="h-4 w-4" /> Add Holiday
          </MithraButton>

          <div className="border-t border-[#E6DEC8] pt-3">
            <h4 className="font-bold text-[#0F3D2E] mb-2">Tamil Month Solar Boundary Reference</h4>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {TAMIL_MONTHS.map((m) => (
                <div key={m.index} className="flex justify-between rounded bg-[#FDFBF4] px-2.5 py-1.5">
                  <span className="font-semibold text-[#0F3D2E]">{m.name.ta} ({m.name.en})</span>
                  <span className="text-[#5C665E]">{m.gregorianSpan.en}</span>
                </div>
              ))}
            </div>
          </div>
        </MithraCard>

        <MithraCard className="p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">
              Year-Scoped Holidays ({combinedHolidays.length})
            </h3>
            <select
              value={selectedHolidayYear}
              onChange={(e) => setSelectedHolidayYear(Number(e.target.value))}
              className="rounded-lg border border-[#C59B27] bg-[#FDFBF4] px-2.5 py-1 text-xs font-bold text-[#0F3D2E]"
            >
              {[...calendarYears].sort((a, b) => a.year - b.year).map((y) => (
                <option key={y.year} value={y.year}>{y.year} ({y.status})</option>
              ))}
            </select>
          </div>
          <div className="max-h-[420px] overflow-y-auto divide-y divide-[#F0E9D6] text-xs">
            {combinedHolidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-bold text-[#0F3D2E]">{h.name.en} · {h.name.ta}</div>
                  <div className="text-[11px] text-[#5C665E]">{h.region.en}</div>
                </div>
                <div className="flex items-center gap-2">
                  <PillBadge tone={h.type === 'GOVT' ? 'red' : h.type === 'BANK' ? 'gold' : 'blue'}>{h.type}</PillBadge>
                  <span className="font-bold tabular-nums">{h.date}</span>
                </div>
              </div>
            ))}
          </div>
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 4: PANCHANGAM MANAGEMENT (Date, Month, Year, Published/Draft, Festival Type)
// ============================================================================
export function PanchangamAdminPage() {
  const { calendarYears } = useAdminStore();
  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'all' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'all' });
  const [draftYear, setDraftYear] = useState('2027');
  const [year, setYear] = useState('2027');
  const [draftMonth, setDraftMonth] = useState('1');
  const [month, setMonth] = useState('1');
  const [draftStatus, setDraftStatus] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [draftFestType, setDraftFestType] = useState('ALL');
  const [festType, setFestType] = useState('ALL');
  const [draftLoc, setDraftLoc] = useState('pollachi');
  const [locId, setLocId] = useState('pollachi');
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const rows = useMemo(() => {
    const yearMeta = calendarYears.find((y) => y.year === Number(year));
    const pubStatus = yearMeta?.status === 'PUBLISHED' || yearMeta?.status === 'ARCHIVED' ? 'PUBLISHED' : 'DRAFT';
    const monthDays = getDemoCalendarMonth(Number(year), Number(month));

    return monthDays
      .map((d) => {
        const p = getDemoPanchangam(d.date, locId);
        return { day: d, panchangam: p, pubStatus };
      })
      .filter((r) => isTimestampInIstRange(r.day.date, range))
      .filter((r) => status === 'ALL' || r.pubStatus === status)
      .filter((r) => {
        if (festType === 'ALL') return true;
        if (festType === 'FESTIVAL') return r.day.festivals.length > 0;
        if (festType === 'VRATHAM') return r.day.vrathams.length > 0;
        if (festType === 'MUHURTHAM') return r.day.isMuhurtham;
        if (festType === 'KARINAAL') return r.day.isKarinaal;
        return true;
      })
      .filter(
        (r) =>
          !search.trim() ||
          r.day.date.includes(search) ||
          r.day.tithi.ta.includes(search) ||
          r.day.tithi.en.toLowerCase().includes(search.toLowerCase()) ||
          r.day.nakshatra.ta.includes(search) ||
          r.day.nakshatra.en.toLowerCase().includes(search.toLowerCase())
      );
  }, [calendarYears, year, month, locId, range, status, festType, search]);

  const paged = rows.slice((page - 1) * pageSize, page * pageSize);

  const resetAll = () => {
    setDraftDate({ preset: 'all' });
    setAppliedDate({ preset: 'all' });
    setDraftYear('2027');
    setYear('2027');
    setDraftMonth('1');
    setMonth('1');
    setDraftStatus('ALL');
    setStatus('ALL');
    setDraftFestType('ALL');
    setFestType('ALL');
    setDraftLoc('pollachi');
    setLocId('pollachi');
    setDraftSearch('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="4. Panchangam Management"
        subtitle="Filter daily Panchangam entries by Date, Month, Year, Published/Draft status, Festival Type & Location"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        searchValue={draftSearch}
        onSearchChange={setDraftSearch}
        searchPlaceholder="Search Tithi, Star, Date..."
        onApply={() => {
          setAppliedDate(draftDate);
          setYear(draftYear);
          setMonth(draftMonth);
          setStatus(draftStatus);
          setFestType(draftFestType);
          setLocId(draftLoc);
          setSearch(draftSearch);
          setPage(1);
        }}
        onReset={resetAll}
        filteredCount={rows.length}
      >
        <FilterSelect
          label="Year"
          value={draftYear}
          onChange={setDraftYear}
          options={calendarYears.map((y) => ({ value: String(y.year), label: `${y.year} (${y.status})` }))}
        />
        <FilterSelect
          label="Month"
          value={draftMonth}
          onChange={setDraftMonth}
          options={Array.from({ length: 12 }).map((_, i) => ({ value: String(i + 1), label: `Month ${i + 1}` }))}
        />
        <FilterSelect
          label="Status"
          value={draftStatus}
          onChange={setDraftStatus}
          options={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'PUBLISHED', label: 'Published' },
            { value: 'DRAFT', label: 'Draft' },
          ]}
        />
        <FilterSelect
          label="Festival / Event Type"
          value={draftFestType}
          onChange={setDraftFestType}
          options={[
            { value: 'ALL', label: 'All Days' },
            { value: 'FESTIVAL', label: 'Festivals Only' },
            { value: 'VRATHAM', label: 'Vratham Days' },
            { value: 'MUHURTHAM', label: 'Subha Muhurtham' },
            { value: 'KARINAAL', label: 'Karinaal' },
          ]}
        />
        <FilterSelect
          label="Location"
          value={draftLoc}
          onChange={setDraftLoc}
          options={LOCATIONS.map((l) => ({ value: l.id, label: l.name.en }))}
        />
      </AdminFilterBar>

      <MithraCard className="p-4 space-y-3 text-xs">
        {paged.length === 0 ? (
          <TableEmptyState onReset={resetAll} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                  <tr>
                    <th className="p-2.5">Date & Tamil Date</th>
                    <th className="p-2.5">Tithi / Nakshatra</th>
                    <th className="p-2.5">Sunrise / Sunset</th>
                    <th className="p-2.5">Rahu / Nalla Neram</th>
                    <th className="p-2.5">Events</th>
                    <th className="p-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {paged.map(({ day, panchangam, pubStatus }) => (
                    <tr key={day.date}>
                      <td className="p-2.5">
                        <div className="font-bold tabular-nums text-[#0F3D2E]">{day.date}</div>
                        <div className="text-[11px] text-[#7A5B0B]">{panchangam.tamilDateLabel.ta} ({panchangam.tamilDateLabel.en})</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-semibold">{day.tithi.ta} / {day.nakshatra.ta}</div>
                        <div className="text-[10px] text-[#5C665E]">{day.tithi.en} · {day.nakshatra.en}</div>
                      </td>
                      <td className="p-2.5 tabular-nums">{panchangam.sunrise} / {panchangam.sunset}</td>
                      <td className="p-2.5 tabular-nums text-[11px]">
                        <div className="text-[#991B1B]">{panchangam.rahuKalam}</div>
                        <div className="text-[#0F3D2E]">{panchangam.nallaNeramMorning}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="flex flex-wrap gap-1">
                          {day.festivals.map((f, i) => <PillBadge key={i} tone="green">{f.ta}</PillBadge>)}
                          {day.isMuhurtham && <PillBadge tone="gold">சுப முகூர்த்தம்</PillBadge>}
                          {day.isKarinaal && <PillBadge tone="red">கரிநாள்</PillBadge>}
                          {day.festivals.length === 0 && !day.isMuhurtham && !day.isKarinaal && <span className="text-[#6A746D]">—</span>}
                        </div>
                      </td>
                      <td className="p-2.5 text-right">
                        <PillBadge tone={pubStatus === 'PUBLISHED' ? 'green' : 'gold'}>{pubStatus}</PillBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TablePaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={rows.length}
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
// MODULE 5: ASTROLOGY ENGINE MANAGEMENT (Permission-Restricted)
// ============================================================================
export function AstrologyEngineAdminPage() {
  const { engineConfig, hasPermission, showToast, logAction } = useAdminStore();
  const canEditEngine = hasPermission('astrology_engine', 'edit');
  const [testDate, setTestDate] = useState('2027-04-14');
  const [testLat, setTestLat] = useState(String(engineConfig.defaultLat));
  const [testLon, setTestLon] = useState(String(engineConfig.defaultLon));
  const [testOutput, setTestOutput] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="5. Own Astrology Engine Console"
        subtitle="Thirukanitham · Lahiri (Chitrapaksha) Ayanamsa — Critical Astronomical Configuration"
      />

      {!canEditEngine && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/40 bg-[#FEE2E2]/70 p-4 text-xs font-semibold text-[#991B1B]">
          <Lock className="h-4 w-4 shrink-0" />
          Restricted Access: Your current staff role does NOT have permission (`astrology_engine:edit`) to modify critical astronomical parameters.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <MithraCard className="p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#C59B27]" /> Engine Parameters
            </h3>
            <PillBadge tone="gold">{engineConfig.engineVersion}</PillBadge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-3">
              <div className="text-[#5C665E]">Calculation Method</div>
              <div className="font-bold text-[#0F3D2E]">{engineConfig.method}</div>
            </div>
            <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-3">
              <div className="text-[#5C665E]">Ayanamsa Convention</div>
              <div className="font-bold text-[#0F3D2E]">{engineConfig.ayanamsa}</div>
            </div>
            <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-3">
              <div className="text-[#5C665E]">2027 Lahiri Ayanamsa</div>
              <div className="font-bold tabular-nums text-[#0F3D2E]">{engineConfig.ayanamsaValue2027}</div>
            </div>
            <div className="rounded-xl bg-[#FDFBF4] border border-[#E6DEC8] p-3">
              <div className="text-[#5C665E]">Last Almanac Benchmark</div>
              <div className="font-bold text-[#0F3D2E]">{engineConfig.lastValidatedAt}</div>
            </div>
          </div>
        </MithraCard>

        <MithraCard className="p-5 space-y-3 text-xs">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Interactive Coordinate Validation Sandbox (Demo)</h3>
          <div className="grid grid-cols-3 gap-2">
            <input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className="rounded-xl border border-[#DED6C1] px-2.5 py-2" />
            <input value={testLat} onChange={(e) => setTestLat(e.target.value)} placeholder="Lat" className="rounded-xl border border-[#DED6C1] px-2.5 py-2" />
            <input value={testLon} onChange={(e) => setTestLon(e.target.value)} placeholder="Lon" className="rounded-xl border border-[#DED6C1] px-2.5 py-2" />
          </div>
          <MithraButton
            variant="primary"
            disabled={!canEditEngine}
            onClick={() => {
              setTestOutput(
                `[DEMO SANDBOX] Date=${testDate} | Coords=(${testLat}, ${testLon}) | Sun Nirayana=0°02'14" (Mesham Sankranti) | Lahiri=24°14'28" | Status=PASS`
              );
              logAction('astrology_engine', 'RUN_TEST_CALC', `Ran coordinate test for ${testDate}`);
              showToast('Validation test run completed (Demo)');
            }}
          >
            Run Thirukanitham Validation Test
          </MithraButton>
          {testOutput && (
            <pre className="whitespace-pre-wrap rounded-xl bg-[#08241B] p-3 font-mono text-[11px] text-[#E5C76B]">
              {testOutput}
            </pre>
          )}
        </MithraCard>
      </div>

      <MithraCard className="p-4 text-xs">
        <h3 className="mb-2 font-serif text-sm font-bold text-[#0F3D2E]">Almanac Benchmark Validation Checklist (Phase 5 Gate)</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[
            { label: 'Pollachi Sunrise & Tithi Transition', status: 'Target ±1 min' },
            { label: 'Thai 1 & Chithirai 1 Sankranti Rule', status: 'Target 100% Match' },
            { label: 'Vimshottari Dasha & Navamsa D9', status: 'Target 0 Arcsec Drift' },
          ].map((b, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
              <span className="font-semibold text-[#0F3D2E]">{b.label}</span>
              <PillBadge tone="gold"><AlertCircle className="h-3 w-3" /> {b.status}</PillBadge>
            </div>
          ))}
        </div>
      </MithraCard>
    </div>
  );
}
