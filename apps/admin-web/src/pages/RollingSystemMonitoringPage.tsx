import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MithraApi } from '@mithra/api-client';
import { MithraButton, MithraCard, PillBadge } from '@mithra/ui';
import { useAdminStore } from '../store/useAdminStore';

type RollingJobType =
  | 'DAILY_PREDICTION'
  | 'WEEKLY_PREDICTION'
  | 'MONTHLY_PREDICTION'
  | 'YEARLY_PREDICTION'
  | 'CALENDAR_MAINTENANCE'
  | 'VALIDATION_AUDIT';

interface RollingStatusPayload {
  referenceDateIst: string;
  overallStatus: 'HEALTHY' | 'DEGRADED' | 'ATTENTION_REQUIRED';
  rollingWindow: {
    windowYears: number;
    startYear: number;
    endYear: number;
    label: string;
    nextYearToAdd: number;
    allowLifetimeOnDemandCalendar: boolean;
    historicalYearsPreserved: number;
    schedulerConfig: Record<string, string>;
  };
  calendarStatus: {
    readyYears: number;
    expectedYears: number;
    years: Array<{
      year: number;
      isLeapYear: boolean;
      expectedDays: number;
      actualDays: number;
      status: string;
      validationCompleted: boolean;
      engineVersion: string | null;
      publishedAt: string | null;
      ready: boolean;
    }>;
  };
  predictionStatus: {
    daily: {
      weekKey: string;
      weekStart: string;
      weekEnd: string;
      readyDays: number;
      expectedDays: number;
      futureDaysOutsideCurrentWeek: number;
      complete: boolean;
    };
    weekly: {
      currentWeekKey: string;
      readyWeeks: number;
      expectedWeeks: number;
      complete: boolean;
    };
    monthly: {
      currentMonthKey: string;
      readyMonths: number;
      expectedMonths: number;
      complete: boolean;
    };
    yearly: {
      currentEnglishYearKey: string;
      currentTamilYearKey: string;
      readyEnglishYears: number;
      readyTamilYears: number;
      expectedYears: number;
      complete: boolean;
    };
  };
  coverage: {
    rasiReady: number;
    rasiExpected: number;
    rasiComplete: boolean;
    nakshatraReady: number;
    nakshatraExpected: number;
    nakshatraComplete: boolean;
  };
  versions: {
    engineVersion: string;
    rulesVersion: string;
  };
  lastSuccessfulRunByType: Record<string, string | null>;
  failedRollingRuns: Array<{
    id: string;
    job_type: RollingJobType;
    reference_date_ist: string;
    attempt_count: number;
    error_message: string | null;
    created_at: string;
  }>;
  failedPredictionJobs: Array<{
    id: string;
    job_key: string;
    period: string;
    period_key: string;
    attempt_count: number;
    error_message: string | null;
    created_at: string;
  }>;
  recentRuns: Array<{
    id: string;
    job_type: RollingJobType;
    trigger_source: string;
    reference_date_ist: string;
    window_start_year: number;
    window_end_year: number;
    status: string;
    items_checked: number;
    items_generated: number;
    items_skipped: number;
    items_failed: number;
    completed_at: string | null;
  }>;
}

const JOB_LABELS: Array<{ key: RollingJobType; label: string; desc: string }> = [
  { key: 'DAILY_PREDICTION', label: 'Daily (Current Week)', desc: 'Mon–Sun 7 days only' },
  { key: 'WEEKLY_PREDICTION', label: 'Weekly (10-Yr)', desc: 'All rolling ISO weeks' },
  { key: 'MONTHLY_PREDICTION', label: 'Monthly (10-Yr)', desc: 'All rolling months' },
  { key: 'YEARLY_PREDICTION', label: 'Yearly (10-Yr)', desc: 'English + Tamil years' },
  { key: 'CALENDAR_MAINTENANCE', label: 'Calendar (10-Yr)', desc: 'Generate & validate years' },
  { key: 'VALIDATION_AUDIT', label: 'Health Audit', desc: 'Verify coverage & integrity' },
];

export function RollingSystemMonitoringPage() {
  const { currentStaffId, hasPermission, showToast } = useAdminStore();
  const canPublish = hasPermission('calendar', 'publish');
  const canEditSettings = hasPermission('settings', 'edit');

  const [status, setStatus] = useState<RollingStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyJob, setBusyJob] = useState<string | null>(null);
  const [windowInput, setWindowInput] = useState<number>(10);
  const [lifetimeOnDemand, setLifetimeOnDemand] = useState<boolean>(true);
  const [savingConfig, setSavingConfig] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = (await MithraApi.getAdminRollingStatus(
        currentStaffId
      )) as unknown as RollingStatusPayload;
      setStatus(data);
      setWindowInput(data.rollingWindow.windowYears);
      setLifetimeOnDemand(data.rollingWindow.allowLifetimeOnDemandCalendar);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load rolling 10-year status');
    } finally {
      setLoading(false);
    }
  }, [currentStaffId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const triggerJob = async (jobType: RollingJobType) => {
    if (!canPublish) {
      showToast('Permission Denied: calendar:publish required.');
      return;
    }
    setBusyJob(jobType);
    try {
      const res = await MithraApi.runAdminRollingJob(currentStaffId, jobType, {});
      showToast(
        `${jobType} → ${String(res.status)} (generated: ${String(res.itemsGenerated ?? 0)}, skipped: ${String(res.itemsSkipped ?? 0)})`
      );
      await loadStatus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : `Failed to run ${jobType}`);
    } finally {
      setBusyJob(null);
    }
  };

  const retryRun = async (runId: string) => {
    if (!canPublish) return;
    setBusyJob(runId);
    try {
      await MithraApi.retryAdminRollingRun(currentStaffId, runId);
      showToast('Rolling job retried successfully.');
      await loadStatus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyJob(null);
    }
  };

  const retryPredictionJob = async (jobId: string) => {
    if (!canPublish) return;
    setBusyJob(jobId);
    try {
      await MithraApi.retryAdminPredictionJob(currentStaffId, jobId);
      showToast('Prediction job retried successfully.');
      await loadStatus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyJob(null);
    }
  };

  const saveRollingConfig = async () => {
    if (!canEditSettings) {
      showToast('Permission Denied: settings:edit required.');
      return;
    }
    setSavingConfig(true);
    try {
      await MithraApi.adminUpdateSettings(currentStaffId, {
        rollingWindowYears: windowInput,
        allowLifetimeOnDemandCalendar: lifetimeOnDemand,
      });
      showToast(`Saved rolling window (${windowInput} years) and lifetime on-demand setting.`);
      await loadStatus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save rolling settings');
    } finally {
      setSavingConfig(false);
    }
  };

  const statusTone =
    status?.overallStatus === 'HEALTHY'
      ? 'green'
      : status?.overallStatus === 'DEGRADED'
        ? 'gold'
        : 'red';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-xl font-extrabold text-[#0F3D2E]">
            Rolling 10-Year Lifetime System &amp; Prediction Monitor
          </h1>
          <p className="text-xs text-[#5C665E]">
            Automatic rolling multi-year calendar, current-week daily predictions, 10-year weekly/monthly/yearly coverage &amp; job retries (IST)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status && <PillBadge tone={statusTone}>{status.overallStatus}</PillBadge>}
          <MithraButton variant="outline" size="sm" onClick={() => void loadStatus()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </MithraButton>
        </div>
      </div>

      {error && (
        <MithraCard className="border-[#B91C1C]/40 bg-[#FFF5F5] p-4 text-xs font-semibold text-[#991B1B]">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          {error}
        </MithraCard>
      )}

      {status && (
        <>
          {/* TOP 4 SUMMARY KPIS */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MithraCard className="p-4">
              <div className="text-xs font-semibold text-[#5C665E]">Current Rolling Window</div>
              <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                {status.rollingWindow.label}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#7A5B0B]">
                Next year to add: <b>{status.rollingWindow.nextYearToAdd}</b> · Historical preserved:{' '}
                <b>{status.rollingWindow.historicalYearsPreserved}</b>
              </div>
            </MithraCard>

            <MithraCard className="p-4">
              <div className="text-xs font-semibold text-[#5C665E]">Calendar Window Readiness</div>
              <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
                {status.calendarStatus.readyYears} / {status.calendarStatus.expectedYears} Years
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#5C665E]">
                Lifetime beyond window:{' '}
                <b>{status.rollingWindow.allowLifetimeOnDemandCalendar ? 'ON-DEMAND DE440s' : 'DISABLED'}</b>
              </div>
            </MithraCard>

            <MithraCard className="p-4">
              <div className="text-xs font-semibold text-[#5C665E]">Rasi &amp; Nakshatra Coverage</div>
              <div className="mt-1 flex items-baseline gap-3 font-serif text-xl font-extrabold text-[#0F3D2E] tabular-nums">
                <span>Rasi {status.coverage.rasiReady}/{status.coverage.rasiExpected}</span>
                <span>Star {status.coverage.nakshatraReady}/{status.coverage.nakshatraExpected}</span>
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#15803D]">
                Reference IST Date: {status.referenceDateIst}
              </div>
            </MithraCard>

            <MithraCard className="p-4">
              <div className="text-xs font-semibold text-[#5C665E]">Engine &amp; Rules Versions</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-bold text-[#0F3D2E]">
                <Cpu className="h-3.5 w-3.5 text-[#C59B27]" />
                {status.versions.engineVersion}
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-bold text-[#7A5B0B]">
                <Sparkles className="h-3.5 w-3.5 text-[#C59B27]" />
                {status.versions.rulesVersion}
              </div>
            </MithraCard>
          </div>

          {/* PREDICTION HORIZON STATUS CARDS */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <MithraCard className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E]">Daily (Current Week Only)</span>
                <PillBadge tone={status.predictionStatus.daily.complete ? 'green' : 'gold'}>
                  {status.predictionStatus.daily.readyDays}/{status.predictionStatus.daily.expectedDays}d
                </PillBadge>
              </div>
              <div className="text-[#5C665E]">
                {status.predictionStatus.daily.weekStart} → {status.predictionStatus.daily.weekEnd}
              </div>
              <div className="text-[11px] text-[#15803D]">
                Future-week daily rows: <b>{status.predictionStatus.daily.futureDaysOutsideCurrentWeek}</b> (must be 0)
              </div>
            </MithraCard>

            <MithraCard className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E]">Weekly (10-Yr Rolling)</span>
                <PillBadge tone={status.predictionStatus.weekly.complete ? 'green' : 'gold'}>
                  {status.predictionStatus.weekly.readyWeeks}/{status.predictionStatus.weekly.expectedWeeks}
                </PillBadge>
              </div>
              <div className="text-[#5C665E]">Current Week: {status.predictionStatus.weekly.currentWeekKey}</div>
              <div className="text-[11px] text-[#5C665E]">12 Rasis + 27 Nakshatras per week</div>
            </MithraCard>

            <MithraCard className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E]">Monthly (10-Yr Rolling)</span>
                <PillBadge tone={status.predictionStatus.monthly.complete ? 'green' : 'gold'}>
                  {status.predictionStatus.monthly.readyMonths}/{status.predictionStatus.monthly.expectedMonths}
                </PillBadge>
              </div>
              <div className="text-[#5C665E]">Current Month: {status.predictionStatus.monthly.currentMonthKey}</div>
              <div className="text-[11px] text-[#5C665E]">Independent monthly transit analysis</div>
            </MithraCard>

            <MithraCard className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F3D2E]">Yearly (English &amp; Tamil)</span>
                <PillBadge tone={status.predictionStatus.yearly.complete ? 'green' : 'gold'}>
                  EN {status.predictionStatus.yearly.readyEnglishYears}/{status.predictionStatus.yearly.expectedYears} · TA{' '}
                  {status.predictionStatus.yearly.readyTamilYears}/{status.predictionStatus.yearly.expectedYears}
                </PillBadge>
              </div>
              <div className="text-[#5C665E]">
                Current: {status.predictionStatus.yearly.currentEnglishYearKey} /{' '}
                {status.predictionStatus.yearly.currentTamilYearKey}
              </div>
              <div className="text-[11px] text-[#5C665E]">Multi-phase Jupiter/Saturn/Rahu-Ketu</div>
            </MithraCard>
          </div>

          {/* 10-YEAR CALENDAR WINDOW GRID */}
          <MithraCard className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#C59B27]" /> Rolling Calendar Years ({status.rollingWindow.label})
              </h2>
              <span className="text-[11px] text-[#5C665E]">Validated against Thirukanitham + DE440s</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {status.calendarStatus.years.map((cy) => (
                <div
                  key={cy.year}
                  className={`rounded-xl border p-3 ${
                    cy.ready
                      ? 'border-[#15803D]/35 bg-[#F2FBF4]'
                      : 'border-[#C59B27]/50 bg-[#FFFDF4]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-base font-extrabold text-[#0F3D2E]">{cy.year}</span>
                    {cy.ready ? (
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    ) : (
                      <Clock className="h-4 w-4 text-[#B45309]" />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-[#5C665E]">
                    {cy.actualDays}/{cy.expectedDays}d {cy.isLeapYear ? '(Leap)' : ''}
                  </div>
                  <div className="mt-1">
                    <PillBadge tone={cy.ready ? 'green' : 'gold'}>{cy.status}</PillBadge>
                  </div>
                </div>
              ))}
            </div>
          </MithraCard>

          {/* 6 SCHEDULER JOBS CONTROL + CONFIGURABLE ROLLING WINDOW */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 text-xs">
            <MithraCard className="p-4 space-y-3 lg:col-span-2">
              <h2 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#C59B27]" /> Automated Maintenance Jobs (Advisory-Locked)
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {JOB_LABELS.map((j) => {
                  const lastOk = status.lastSuccessfulRunByType[j.key];
                  return (
                    <div
                      key={j.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F3D2E]">{j.label}</div>
                        <div className="text-[11px] text-[#5C665E]">{j.desc}</div>
                        <div className="mt-0.5 truncate text-[10px] text-[#7A5B0B]">
                          Last OK: {lastOk ? new Date(lastOk).toLocaleString() : 'Never'}
                        </div>
                      </div>
                      <MithraButton
                        size="sm"
                        variant="outline"
                        disabled={!canPublish || busyJob !== null}
                        onClick={() => void triggerJob(j.key)}
                      >
                        <Play className="h-3 w-3" /> {busyJob === j.key ? 'Running…' : 'Run'}
                      </MithraButton>
                    </div>
                  );
                })}
              </div>
            </MithraCard>

            <MithraCard className="p-4 space-y-3">
              <h2 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-[#C59B27]" /> Rolling Window Config
              </h2>
              <div>
                <label className="mb-1 block font-semibold text-[#0F3D2E]">
                  Rolling Window Size (Years: 1–30)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={windowInput}
                  onChange={(e) => setWindowInput(Math.max(1, Math.min(30, Number(e.target.value) || 10)))}
                  className="w-full rounded-xl border border-[#DED6C1] px-3 py-2 font-bold text-[#0F3D2E]"
                />
              </div>
              <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 cursor-pointer">
                <span className="font-semibold text-[#0F3D2E]">
                  Allow On-Demand Lifetime Calculation Beyond Window
                </span>
                <input
                  type="checkbox"
                  checked={lifetimeOnDemand}
                  onChange={(e) => setLifetimeOnDemand(e.target.checked)}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
              </label>
              <MithraButton
                size="sm"
                className="w-full"
                disabled={!canEditSettings || savingConfig}
                onClick={() => void saveRollingConfig()}
              >
                {savingConfig ? 'Saving…' : 'Save Rolling Configuration'}
              </MithraButton>
            </MithraCard>
          </div>

          {/* FAILED JOBS & RETRY QUEUE */}
          <MithraCard className="p-4 space-y-3 text-xs">
            <h2 className="font-serif text-base font-bold text-[#0F3D2E]">
              Failed Jobs &amp; Retry Controls ({status.failedRollingRuns.length + status.failedPredictionJobs.length})
            </h2>
            {status.failedRollingRuns.length === 0 && status.failedPredictionJobs.length === 0 ? (
              <div className="rounded-xl border border-[#15803D]/25 bg-[#F2FBF4] p-3 font-semibold text-[#15803D]">
                Zero failed rolling maintenance runs or failed prediction jobs.
              </div>
            ) : (
              <div className="space-y-2">
                {status.failedRollingRuns.map((fr) => (
                  <div
                    key={fr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B91C1C]/30 bg-[#FFF5F5] p-3"
                  >
                    <div>
                      <div className="font-bold text-[#991B1B]">
                        {fr.job_type} ({fr.reference_date_ist}) · Attempts: {fr.attempt_count}
                      </div>
                      <div className="text-[11px] text-[#7F1D1D]">{fr.error_message}</div>
                    </div>
                    <MithraButton
                      size="sm"
                      variant="outline"
                      disabled={!canPublish || busyJob !== null}
                      onClick={() => void retryRun(fr.id)}
                    >
                      <RotateCcw className="h-3 w-3" /> Retry Run
                    </MithraButton>
                  </div>
                ))}
                {status.failedPredictionJobs.map((fj) => (
                  <div
                    key={fj.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B91C1C]/30 bg-[#FFF5F5] p-3"
                  >
                    <div>
                      <div className="font-bold text-[#991B1B]">
                        {fj.job_key} · Attempts: {fj.attempt_count}
                      </div>
                      <div className="text-[11px] text-[#7F1D1D]">{fj.error_message}</div>
                    </div>
                    <MithraButton
                      size="sm"
                      variant="outline"
                      disabled={!canPublish || busyJob !== null}
                      onClick={() => void retryPredictionJob(fj.id)}
                    >
                      <RotateCcw className="h-3 w-3" /> Retry Job
                    </MithraButton>
                  </div>
                ))}
              </div>
            )}
          </MithraCard>

          {/* RECENT EXECUTION HISTORY */}
          <MithraCard className="p-4 space-y-3 text-xs">
            <h2 className="font-serif text-base font-bold text-[#0F3D2E]">Recent Maintenance Runs</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4]">
                  <tr>
                    <th className="p-2">Job</th>
                    <th className="p-2">Source</th>
                    <th className="p-2">Window</th>
                    <th className="p-2">Status</th>
                    <th className="p-2">Gen / Skip / Fail</th>
                    <th className="p-2">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {status.recentRuns.map((r) => (
                    <tr key={r.id}>
                      <td className="p-2 font-bold text-[#0F3D2E]">{r.job_type}</td>
                      <td className="p-2">{r.trigger_source}</td>
                      <td className="p-2 tabular-nums">
                        {r.window_start_year}–{r.window_end_year}
                      </td>
                      <td className="p-2">
                        <PillBadge
                          tone={
                            r.status === 'COMPLETED'
                              ? 'green'
                              : r.status === 'FAILED'
                                ? 'red'
                                : 'gold'
                          }
                        >
                          {r.status}
                        </PillBadge>
                      </td>
                      <td className="p-2 tabular-nums">
                        {r.items_generated} / {r.items_skipped} / {r.items_failed}
                      </td>
                      <td className="p-2 text-[#5C665E]">
                        {r.completed_at ? new Date(r.completed_at).toLocaleString() : 'Running…'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </MithraCard>
        </>
      )}
    </div>
  );
}
