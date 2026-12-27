import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Globe,
  Info,
  LayoutGrid,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  AdvertisementConfigService,
  buildOfficialAdSenseScriptUrl,
  GOOGLE_OFFICIAL_ADMOB_TEST_UNITS,
  resolveIstDateRange,
} from '@mithra/shared-utils';
import type { DateFilterValue } from '@mithra/shared-utils';
import {
  isValidAdMobAppId,
  isValidAdMobUnitId,
  isValidAdSensePublisherId,
  isValidAdSenseSlotId,
  validateAdsTxtContent,
} from '@mithra/validation';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import { AdminFilterBar } from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';

function ReadOnlyBanner() {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/35 bg-[#FEE2E2]/70 p-3.5 text-xs font-semibold text-[#991B1B]">
      <Lock className="h-4 w-4 shrink-0" />
      Read-Only Mode: Your current staff role does not have `ad_management:edit` permission. Switch to Super Admin to modify production advertising configuration.
    </div>
  );
}

// ============================================================================
// SUBMENU 1: ADVERTISEMENT OVERVIEW
// ============================================================================
export function AdOverviewPage() {
  const { adConfig, hasPermission, toggleDevAdPlaceholders } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');
  const warnings = AdvertisementConfigService.getSetupWarnings(adConfig);

  const webPlacements = adConfig.placements.filter((p) => p.platform === 'WEBSITE');
  const androidPlacements = adConfig.placements.filter((p) => p.platform === 'ANDROID');
  const enabledCount = adConfig.placements.filter((p) => p.enabled).length;
  const disabledCount = adConfig.placements.length - enabledCount;
  const isConfigured = warnings.length === 0;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Advertisement Management — Overview"
        subtitle="Centralized Google AdSense (Website) & Google AdMob (Android) configuration status (Zero fake earnings/impressions)"
      />

      {!canEdit && <ReadOnlyBanner />}

      {/* Status Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <MithraCard ornate className="p-4">
          <div className="flex items-center justify-between text-[#5C665E]">
            <span>Website AdSense Status</span>
            <Globe className="h-4 w-4 text-[#C59B27]" />
          </div>
          <div className="mt-2">
            <PillBadge tone={adConfig.adsense.enabled ? 'green' : 'neutral'}>
              {adConfig.adsense.enabled ? 'ENABLED' : 'DISABLED (SAFE DEFAULT)'}
            </PillBadge>
          </div>
          <div className="mt-1.5 text-[11px] text-[#5C665E]">
            Publisher ID: {adConfig.adsense.publisherId || 'Not configured'}
          </div>
        </MithraCard>

        <MithraCard ornate className="p-4">
          <div className="flex items-center justify-between text-[#5C665E]">
            <span>Android AdMob Status</span>
            <Smartphone className="h-4 w-4 text-[#C59B27]" />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <PillBadge tone={adConfig.admob.enabled ? 'green' : 'neutral'}>
              {adConfig.admob.enabled ? 'ENABLED' : 'DISABLED'}
            </PillBadge>
            <PillBadge tone={adConfig.admob.testMode ? 'gold' : 'red'}>
              {adConfig.admob.testMode ? 'TEST MODE ON' : 'PRODUCTION MODE'}
            </PillBadge>
          </div>
          <div className="mt-1.5 text-[11px] text-[#5C665E]">
            App ID: {adConfig.admob.androidAppId || 'Not configured'}
          </div>
        </MithraCard>

        <MithraCard ornate className="p-4">
          <div className="text-[#5C665E]">Placements (Website / Android)</div>
          <div className="mt-1 font-serif text-2xl font-extrabold text-[#0F3D2E] tabular-nums">
            {webPlacements.length} / {androidPlacements.length}
          </div>
          <div className="mt-1 text-[11px] text-[#7A5B0B]">
            Enabled Ads: <b>{enabledCount}</b> · Disabled Ads: <b>{disabledCount}</b>
          </div>
        </MithraCard>

        <MithraCard ornate className="p-4">
          <div className="text-[#5C665E]">Configuration Status</div>
          <div className="mt-2">
            <PillBadge tone={isConfigured ? 'green' : 'gold'}>
              {isConfigured ? 'READY FOR VERIFICATION' : `SETUP REQUIRED (${warnings.length})`}
            </PillBadge>
          </div>
          <div className="mt-1.5 text-[11px] text-[#5C665E]">
            UMP Consent: {adConfig.privacy.umpStatus.replace('_', ' ')}
          </div>
        </MithraCard>
      </div>

      {/* Setup Warnings Panel */}
      {warnings.length > 0 && (
        <MithraCard className="border-[#C59B27]/60 bg-[#FFFDF5] p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-serif text-sm font-bold text-[#7A5B0B]">
            <AlertTriangle className="h-4 w-4 text-[#B45309]" />
            Setup Warnings ({warnings.length} item{warnings.length > 1 ? 's' : ''} require real Google account configuration)
          </div>
          <ul className="space-y-1.5 text-[#5C4408]">
            {warnings.map((w, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B45309]" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </MithraCard>
      )}

      {/* Quick Navigation + Dev Placeholder Toggle */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <MithraCard className="p-4 space-y-3">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Development Layout Safety Control</h3>
          <p className="text-[#5C665E]">
            While live advertisements remain disabled during development, you may toggle safe visual layout placeholders on the Website to inspect spacing without loading Google scripts or generating impressions.
          </p>
          <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 cursor-pointer">
            <span className="font-semibold text-[#0F3D2E]">Show Safe Website Ad Layout Placeholders (Dev Only)</span>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={adConfig.showDevPlaceholders}
              onChange={(e) => toggleDevAdPlaceholders(e.target.checked)}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
          </label>
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E]">Quick Setup Modules</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { to: '/advertisement/adsense', label: 'Google AdSense Settings' },
              { to: '/advertisement/admob', label: 'Google AdMob Settings' },
              { to: '/advertisement/placements', label: 'Ad Placements (Web/Android)' },
              { to: '/advertisement/privacy', label: 'Privacy & UMP Consent' },
              { to: '/advertisement/ads-txt', label: 'ads.txt & app-ads.txt' },
              { to: '/advertisement/reports', label: 'Advertisement Reports' },
            ].map((lnk) => (
              <Link
                key={lnk.to}
                to={lnk.to}
                className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] px-3 py-2 font-semibold text-[#0F3D2E] transition hover:border-[#C59B27]"
              >
                {lnk.label} →
              </Link>
            ))}
          </div>
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 2: GOOGLE ADSENSE SETTINGS (Website Only)
// ============================================================================
export function AdSenseSettingsPage() {
  const { adConfig, hasPermission, saveAdSenseConfig, resetAdSenseConfig } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');

  const [form, setForm] = useState(adConfig.adsense);
  const [error, setError] = useState<string | null>(null);

  const officialScriptPreview = buildOfficialAdSenseScriptUrl(form.publisherId);
  const pubValid = isValidAdSensePublisherId(form.publisherId);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidAdSensePublisherId(form.publisherId)) {
      setError('Invalid Publisher ID format. Expected Google AdSense format: ca-pub-XXXXXXXXXXXXXXXX (16 digits).');
      return;
    }
    if (form.enabled && !form.publisherId.trim()) {
      setError('Enter a valid Google AdSense Publisher ID before enabling AdSense.');
      return;
    }
    const unitEntries = Object.entries(form.units);
    for (const [key, val] of unitEntries) {
      if (!isValidAdSenseSlotId(val)) {
        setError(`Invalid Ad Unit ID for "${key}". Expected 10-digit AdSense slot ID (or leave empty).`);
        return;
      }
    }
    saveAdSenseConfig(form);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Google AdSense Settings (Website Only)"
        subtitle="Publisher ID & individual Website Ad Unit IDs stored separately. Never injected inside Android Capacitor app."
      />

      {!canEdit && <ReadOnlyBanner />}

      <form onSubmit={handleSave} className="space-y-5 text-xs">
        <MithraCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Core AdSense Configuration</h3>
              <p className="text-[11px] text-[#5C665E]">Last updated: {adConfig.adsense.updatedAt ?? 'Never configured'}</p>
            </div>
            <PillBadge tone={form.enabled ? 'green' : 'neutral'}>
              {form.enabled ? 'ADSENSE ENABLED' : 'DISABLED'}
            </PillBadge>
          </div>

          {error && (
            <div className="rounded-xl border border-[#B91C1C]/40 bg-[#FEE2E2]/80 p-3 font-semibold text-[#991B1B]">
              {error}
            </div>
          )}

          <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0F3D2E]">Enable Google AdSense on Website</div>
              <div className="text-[11px] text-[#5C665E]">Keep disabled until your Google AdSense account & domain are approved.</div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#0F3D2E]">Google AdSense Publisher ID</label>
              <input
                disabled={!canEdit}
                value={form.publisherId}
                onChange={(e) => setForm({ ...form, publisherId: e.target.value.trim() })}
                placeholder="ca-pub-XXXXXXXXXXXXXXXX"
                className={`w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs outline-none ${
                  pubValid ? 'border-[#DED6C1] focus:border-[#0F3D2E]' : 'border-[#B91C1C]'
                }`}
              />
              <p className="mt-1 text-[10px] text-[#5C665E]">
                Format: <code>ca-pub-</code> followed by 16 digits. Stored separately from Ad Unit IDs.
              </p>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F3D2E]">AdSense Script Configuration (Hardened)</label>
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-2.5 font-mono text-[11px] text-[#35443C] break-all">
                {officialScriptPreview
                  ? `<script async src="${officialScriptPreview}" crossorigin="anonymous"></script>`
                  : 'Enter a valid Publisher ID to auto-derive the official Google AdSense script URL.'}
              </div>
              <p className="mt-1 text-[10px] text-[#166534]">
                Security: Arbitrary untrusted scripts are blocked. AdSenseLoader injects this official URL once via singleton DOM ID.
              </p>
            </div>
          </div>

          <div className="border-t border-[#E6DEC8] pt-4 space-y-3">
            <h4 className="font-serif text-sm font-bold text-[#0F3D2E]">Individual Website Ad Unit Slot IDs (10-digit Slot IDs)</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['homePage', 'Home Page Ad Unit ID'],
                  ['monthlyCalendar', 'Monthly Calendar Ad Unit ID'],
                  ['dailyCalendar', 'Daily Calendar Ad Unit ID'],
                  ['panchangam', 'Panchangam Ad Unit ID'],
                  ['rasiPalan', 'Rasi Palan Ad Unit ID'],
                  ['footer', 'Footer Ad Unit ID'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{label}</label>
                  <input
                    disabled={!canEdit}
                    value={form.units[key]}
                    onChange={(e) =>
                      setForm({ ...form, units: { ...form.units, [key]: e.target.value.replace(/\D/g, '').slice(0, 10) } })
                    }
                    placeholder="10-digit Ad Unit Slot ID"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E6DEC8] pt-4">
            <MithraButton
              type="button"
              variant="outline"
              disabled={!canEdit}
              onClick={() => {
                resetAdSenseConfig();
                setForm(AdvertisementConfigService.getConfig().adsense);
                setError(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </MithraButton>
            <MithraButton type="submit" variant="primary" disabled={!canEdit}>
              <Save className="h-3.5 w-3.5" /> Save AdSense Configuration
            </MithraButton>
          </div>
        </MithraCard>
      </form>
    </div>
  );
}

// ============================================================================
// SUBMENU 3: GOOGLE ADMOB SETTINGS (Android Capacitor App Only)
// ============================================================================
export function AdMobSettingsPage() {
  const { adConfig, hasPermission, saveAdMobConfig, resetAdMobConfig } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');

  const [form, setForm] = useState(adConfig.admob);
  const [error, setError] = useState<string | null>(null);

  const appIdValid = isValidAdMobAppId(form.androidAppId);
  const rebuildRequired =
    Boolean(form.androidAppId) &&
    form.androidAppId !== adConfig.admob.lastBuiltAndroidAppId;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidAdMobAppId(form.androidAppId)) {
      setError('Invalid Android App ID format. Expected: ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY');
      return;
    }
    if (form.enabled && !form.testMode && !form.androidAppId.trim()) {
      setError('Enter a valid Google AdMob Android App ID before enabling production AdMob.');
      return;
    }
    for (const [key, val] of Object.entries(form.units)) {
      if (!isValidAdMobUnitId(val)) {
        setError(`Invalid AdMob Unit ID for "${key}". Expected: ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ`);
        return;
      }
    }
    saveAdMobConfig(form);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Google AdMob Settings (Android App Only)"
        subtitle="Capacitor-compatible (@capacitor-community/admob) configuration. AdSense code is never loaded inside Android."
      />

      {!canEdit && <ReadOnlyBanner />}

      <form onSubmit={handleSave} className="space-y-5 text-xs">
        <MithraCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-base font-bold text-[#0F3D2E]">Android AdMob SDK Configuration</h3>
              <p className="text-[11px] text-[#5C665E]">
                Native SDK Adapter: <code>@capacitor-community/admob</code> · Updated: {adConfig.admob.updatedAt ?? 'Never'}
              </p>
            </div>
            <div className="flex gap-1.5">
              <PillBadge tone={form.testMode ? 'gold' : 'red'}>
                {form.testMode ? 'TEST MODE (GOOGLE TEST ADS)' : 'LIVE PRODUCTION ADS'}
              </PillBadge>
              <PillBadge tone={form.enabled ? 'green' : 'neutral'}>
                {form.enabled ? 'ENABLED' : 'DISABLED'}
              </PillBadge>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#B91C1C]/40 bg-[#FEE2E2]/80 p-3 font-semibold text-[#991B1B]">
              {error}
            </div>
          )}

          {rebuildRequired && (
            <div className="flex items-start gap-2 rounded-xl border border-[#C59B27] bg-[#FBF3DC] p-3 text-[#5C4408]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div>
                <b>Native Android Build Notice:</b> Changing the <code>Android App ID</code> requires updating{' '}
                <code>AndroidManifest.xml</code> (<code>com.google.android.gms.ads.APPLICATION_ID</code>) and generating a new Capacitor Android build before Play Store release. Ad Unit IDs below remain remotely configurable.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 cursor-pointer">
              <div>
                <div className="font-bold text-[#0F3D2E]">Enable Google AdMob on Android</div>
                <div className="text-[11px] text-[#5C665E]">Master kill-switch for all Android native ads.</div>
              </div>
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                className="h-4 w-4 accent-[#0F3D2E]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#C59B27]/50 bg-[#FFFDF5] p-3 cursor-pointer">
              <div>
                <div className="font-bold text-[#7A5B0B]">Test Mode (Recommended During Development)</div>
                <div className="text-[11px] text-[#5C4408]">Forces official Google Test Ad Unit IDs; prevents invalid clicks.</div>
              </div>
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={form.testMode}
                onChange={(e) => setForm({ ...form, testMode: e.target.checked })}
                className="h-4 w-4 accent-[#0F3D2E]"
              />
            </label>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#0F3D2E]">Android App ID (Required in Native AndroidManifest.xml)</label>
            <input
              disabled={!canEdit}
              value={form.androidAppId}
              onChange={(e) => setForm({ ...form, androidAppId: e.target.value.trim() })}
              placeholder="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"
              className={`w-full rounded-xl border bg-white px-3 py-2 font-mono text-xs outline-none ${
                appIdValid ? 'border-[#DED6C1] focus:border-[#0F3D2E]' : 'border-[#B91C1C]'
              }`}
            />
          </div>

          <div className="border-t border-[#E6DEC8] pt-4 space-y-3">
            <h4 className="font-serif text-sm font-bold text-[#0F3D2E]">Individual Android Ad Unit IDs (Remotely Configurable)</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ['homeBanner', 'Home Banner Ad Unit ID'],
                  ['monthlyCalendarBanner', 'Monthly Calendar Banner Ad Unit ID'],
                  ['dailyCalendarBanner', 'Daily Calendar Banner Ad Unit ID'],
                  ['interstitial', 'Interstitial Ad Unit ID'],
                  ['rewarded', 'Rewarded Ad Unit ID'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block font-semibold text-[#0F3D2E]">{label}</label>
                  <input
                    disabled={!canEdit}
                    value={form.units[key]}
                    onChange={(e) => setForm({ ...form, units: { ...form.units, [key]: e.target.value.trim() } })}
                    placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ"
                    className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 text-[11px] text-[#4A564E]">
            <b>Google Official Test Unit IDs used automatically when Test Mode is ON:</b>{' '}
            Banner <code>{GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.banner}</code> · Interstitial{' '}
            <code>{GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.interstitial}</code> · Rewarded{' '}
            <code>{GOOGLE_OFFICIAL_ADMOB_TEST_UNITS.rewarded}</code>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E6DEC8] pt-4">
            <MithraButton
              type="button"
              variant="outline"
              disabled={!canEdit}
              onClick={() => {
                resetAdMobConfig();
                setForm(AdvertisementConfigService.getConfig().admob);
                setError(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </MithraButton>
            <MithraButton type="submit" variant="primary" disabled={!canEdit}>
              <Save className="h-3.5 w-3.5" /> Save AdMob Configuration
            </MithraButton>
          </div>
        </MithraCard>
      </form>
    </div>
  );
}

// ============================================================================
// SUBMENU 4: AD PLACEMENT MANAGEMENT (Website Tab + Android Tab)
// ============================================================================
export function AdPlacementsPage() {
  const { adConfig, hasPermission, updateAdPlacement } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');
  const [tab, setTab] = useState<'WEBSITE' | 'ANDROID'>('WEBSITE');

  const items = useMemo(
    () =>
      adConfig.placements
        .filter((p) => p.platform === tab)
        .sort((a, b) => a.priority - b.priority),
    [adConfig.placements, tab]
  );

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Ad Placement Management"
        subtitle="Individual ON/OFF controls, priority & frequency capping for Website (6 slots) and Android (5 slots)"
      />

      {!canEdit && <ReadOnlyBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#E6DEC8] bg-white p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('WEBSITE')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              tab === 'WEBSITE' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" /> Website Placements (6)
          </button>
          <button
            type="button"
            onClick={() => setTab('ANDROID')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 transition ${
              tab === 'ANDROID' ? 'bg-[#0F3D2E] text-[#FBF3DC]' : 'text-[#5C665E]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> Android Placements (5)
          </button>
        </div>

        <PillBadge tone="green">
          <LayoutGrid className="h-3 w-3" /> Safe Placement Policy: Never overlaps calendar dates or nav buttons
        </PillBadge>
      </div>

      <div className="space-y-3 text-xs">
        {items.map((p) => (
          <MithraCard key={p.key} className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif text-base font-bold text-[#0F3D2E]">{p.name}</span>
                  <PillBadge tone="gold">{p.adType}</PillBadge>
                  <PillBadge tone={p.platform === 'WEBSITE' ? 'blue' : 'green'}>{p.platform}</PillBadge>
                </div>
                <div className="mt-0.5 text-[11px] font-mono text-[#6A746D]">Key: {p.key}</div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] px-3 py-1.5 font-bold text-[#0F3D2E] cursor-pointer">
                <span>{p.enabled ? 'ON' : 'OFF'}</span>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={p.enabled}
                  onChange={(e) => updateAdPlacement(p.key, { enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#0F3D2E]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#5C665E]">Ad Unit ID</label>
                <input
                  disabled={!canEdit}
                  value={p.adUnitId}
                  onChange={(e) => updateAdPlacement(p.key, { adUnitId: e.target.value.trim() })}
                  placeholder={tab === 'WEBSITE' ? '10-digit AdSense Slot ID' : 'ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ'}
                  className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5 font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#5C665E]">Display Priority (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!canEdit}
                  value={p.priority}
                  onChange={(e) => updateAdPlacement(p.key, { priority: Math.max(1, Math.min(100, Number(e.target.value) || 10)) })}
                  className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-1.5 font-bold"
                />
              </div>

              {(p.adType === 'INTERSTITIAL' || p.adType === 'REWARDED') && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-[#5C665E]">Cap (Min)</label>
                    <input
                      type="number"
                      min={1}
                      disabled={!canEdit}
                      value={p.frequencyCapMinutes ?? 15}
                      onChange={(e) => updateAdPlacement(p.key, { frequencyCapMinutes: Math.max(1, Number(e.target.value) || 15) })}
                      className="w-full rounded-xl border border-[#DED6C1] bg-white px-2 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-[#5C665E]">Max/Sess</label>
                    <input
                      type="number"
                      min={1}
                      disabled={!canEdit}
                      value={p.maxImpressionsPerSession ?? 2}
                      onChange={(e) => updateAdPlacement(p.key, { maxImpressionsPerSession: Math.max(1, Number(e.target.value) || 2) })}
                      className="w-full rounded-xl border border-[#DED6C1] bg-white px-2 py-1.5 font-bold"
                    />
                  </div>
                </div>
              )}
            </div>
          </MithraCard>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 5: PRIVACY & CONSENT (Google UMP)
// ============================================================================
export function AdPrivacyConsentPage() {
  const { adConfig, hasPermission, saveAdPrivacyConfig } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');
  const [form, setForm] = useState(adConfig.privacy);

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Privacy & Consent (Google UMP)"
        subtitle="Manage Privacy Policy URL, Google User Messaging Platform (UMP) consent status & personalized vs non-personalized ad policy"
      />

      {!canEdit && <ReadOnlyBanner />}

      <MithraCard className="p-5 space-y-4 text-xs">
        <div className="flex items-start gap-2 rounded-xl border border-[#C59B27]/60 bg-[#FFFDF5] p-3.5 text-[#5C4408]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <div>
            <b>Consent Compliance Rule:</b> Do not claim user consent is collected until the live Google UMP SDK (Website Funding Choices & Android UMP SDK) is integrated and verified in production. Currently marked: <b>{form.umpStatus.replace('_', ' ')}</b>.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-bold text-[#0F3D2E]">Public Privacy Policy URL</label>
            <input
              type="url"
              disabled={!canEdit}
              value={form.privacyPolicyUrl}
              onChange={(e) => setForm({ ...form, privacyPolicyUrl: e.target.value })}
              placeholder="https://yourdomain.com/privacy-policy"
              className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#0F3D2E]">Google UMP Consent Integration Status</label>
            <select
              disabled={!canEdit}
              value={form.umpStatus}
              onChange={(e) =>
                setForm({
                  ...form,
                  umpStatus: e.target.value as typeof form.umpStatus,
                  consentManagementStatus:
                    e.target.value === 'VERIFIED_ACTIVE'
                      ? 'ACTIVE'
                      : e.target.value === 'TESTING'
                        ? 'CONFIGURED'
                        : 'PENDING_UMP_SDK',
                })
              }
              className="w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2 font-semibold"
            >
              <option value="NOT_INTEGRATED">Not Integrated Yet (Accurate Default)</option>
              <option value="TESTING">UMP SDK Integrated — In Testing</option>
              <option value="VERIFIED_ACTIVE">UMP Consent Verified & Live</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0F3D2E]">Allow Personalized Advertising (Requires UMP Consent)</div>
              <div className="text-[11px] text-[#5C665E]">Disabled until Google UMP consent collection is active.</div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.personalizedAdsEnabled}
              onChange={(e) => setForm({ ...form, personalizedAdsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0F3D2E]">Non-Personalized Advertising Fallback</div>
              <div className="text-[11px] text-[#5C665E]">Serve contextual non-personalized ads when users decline consent.</div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.nonPersonalizedAdsEnabled}
              onChange={(e) => setForm({ ...form, nonPersonalizedAdsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] pt-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F3D2E]" />
            <span>Consent Management Status:</span>
            <PillBadge tone={form.consentManagementStatus === 'ACTIVE' ? 'green' : 'gold'}>
              {form.consentManagementStatus.replace(/_/g, ' ')}
            </PillBadge>
          </div>
          <MithraButton variant="primary" disabled={!canEdit} onClick={() => saveAdPrivacyConfig(form)}>
            <Save className="h-3.5 w-3.5" /> Save Privacy & Consent Settings
          </MithraButton>
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 6: ADS.TXT & APP-ADS.TXT MANAGEMENT
// ============================================================================
export function AdsTxtManagementPage() {
  const { adConfig, hasPermission, saveAdsTxtConfig, showToast } = useAdminStore();
  const canEdit = hasPermission('ad_management', 'edit');
  const [form, setForm] = useState(adConfig.adsTxt);
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    setError(null);
    const webVal = validateAdsTxtContent(form.websiteAdsTxt);
    if (!webVal.valid) {
      setError(`ads.txt error: ${webVal.error}`);
      return;
    }
    const appVal = validateAdsTxtContent(form.androidAppAdsTxt);
    if (!appVal.valid) {
      setError(`app-ads.txt error: ${appVal.error}`);
      return;
    }
    saveAdsTxtConfig({
      ...form,
      websiteVerificationStatus: form.websiteAdsTxt.trim() ? 'PENDING_HOSTING_PUBLISH' : 'NOT_CONFIGURED',
      androidVerificationStatus: form.androidAppAdsTxt.trim() ? 'PENDING_HOSTING_PUBLISH' : 'NOT_CONFIGURED',
    });
  };

  const downloadFile = (filename: string, content: string) => {
    if (!content.trim()) {
      showToast(`Paste your official Google ${filename} record first.`);
      return;
    }
    const blob = new Blob([content.trim() + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename} — place in apps/user-web/public/${filename} before Firebase Hosting deploy.`);
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Ads.txt & App-Ads.txt Management"
        subtitle="Paste exact Authorized Digital Sellers records supplied by Google AdSense and Google AdMob (never invent records)"
      />

      {!canEdit && <ReadOnlyBanner />}

      {error && (
        <div className="rounded-xl border border-[#B91C1C]/40 bg-[#FEE2E2]/80 p-3 text-xs font-semibold text-[#991B1B]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 text-xs">
        {/* Website ads.txt */}
        <MithraCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-[#C59B27]" /> Website ads.txt
            </h3>
            <PillBadge tone={form.websiteVerificationStatus === 'VERIFIED' ? 'green' : 'gold'}>
              {form.websiteVerificationStatus.replace(/_/g, ' ')}
            </PillBadge>
          </div>
          <div className="text-[11px] text-[#5C665E]">
            Last updated: {adConfig.adsTxt.websiteLastUpdated ?? 'Not configured'}
          </div>
          <textarea
            rows={5}
            disabled={!canEdit}
            value={form.websiteAdsTxt}
            onChange={(e) => setForm({ ...form, websiteAdsTxt: e.target.value })}
            placeholder="Paste exact record supplied by Google AdSense (e.g., google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0)"
            className="w-full rounded-xl border border-[#DED6C1] bg-[#FDFBF4] p-3 font-mono text-xs outline-none focus:border-[#0F3D2E]"
          />
          <div className="flex gap-2">
            <MithraButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(form.websiteAdsTxt).catch(() => {});
                showToast('Copied ads.txt content');
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </MithraButton>
            <MithraButton type="button" variant="outline" size="sm" onClick={() => downloadFile('ads.txt', form.websiteAdsTxt)}>
              <Download className="h-3.5 w-3.5" /> Download ads.txt
            </MithraButton>
          </div>
        </MithraCard>

        {/* Android app-ads.txt */}
        <MithraCard className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-[#C59B27]" /> Android app-ads.txt
            </h3>
            <PillBadge tone={form.androidVerificationStatus === 'VERIFIED' ? 'green' : 'gold'}>
              {form.androidVerificationStatus.replace(/_/g, ' ')}
            </PillBadge>
          </div>
          <div className="text-[11px] text-[#5C665E]">
            Last updated: {adConfig.adsTxt.androidLastUpdated ?? 'Not configured'}
          </div>
          <textarea
            rows={5}
            disabled={!canEdit}
            value={form.androidAppAdsTxt}
            onChange={(e) => setForm({ ...form, androidAppAdsTxt: e.target.value })}
            placeholder="Paste exact record supplied by Google AdMob Console"
            className="w-full rounded-xl border border-[#DED6C1] bg-[#FDFBF4] p-3 font-mono text-xs outline-none focus:border-[#0F3D2E]"
          />
          <div className="flex gap-2">
            <MithraButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(form.androidAppAdsTxt).catch(() => {});
                showToast('Copied app-ads.txt content');
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </MithraButton>
            <MithraButton type="button" variant="outline" size="sm" onClick={() => downloadFile('app-ads.txt', form.androidAppAdsTxt)}>
              <Download className="h-3.5 w-3.5" /> Download app-ads.txt
            </MithraButton>
          </div>
        </MithraCard>
      </div>

      <div className="flex justify-end">
        <MithraButton variant="primary" disabled={!canEdit} onClick={handleSave}>
          <Save className="h-4 w-4" /> Save Authorized Sellers Records
        </MithraButton>
      </div>

      {/* Static Hosting Domain Root Publishing Instructions */}
      <MithraCard className="border-[#0F3D2E]/25 bg-[#F4FBF7] p-4 text-xs space-y-2">
        <div className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-2">
          <Info className="h-4 w-4" /> Domain Root Publishing Instructions (Firebase Hosting / Static Root)
        </div>
        <ol className="list-decimal space-y-1 pl-5 text-[#24322A]">
          <li>Because the frontend is deployed as a static bundle on Firebase Hosting, download <code>ads.txt</code> and <code>app-ads.txt</code> above and commit them into <code>apps/user-web/public/ads.txt</code> and <code>apps/user-web/public/app-ads.txt</code> (or configure Cloud Run rewrite routes for dynamic serving in Phase 12).</li>
          <li>Deploy the root domain so both files return HTTP <code>200 text/plain</code> at <code>https://yourdomain.com/ads.txt</code> and <code>https://yourdomain.com/app-ads.txt</code>.</li>
          <li>Ensure the developer website URL in Google Play Console matches your exact root domain for Google AdMob <code>app-ads.txt</code> crawler verification.</li>
        </ol>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 7: ADVERTISEMENT REPORTS (Real Verified Metrics Only — ZERO Fake Earnings)
// ============================================================================
export function AdReportsPage() {
  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const metricSlots = [
    { label: 'Impressions', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'Clicks', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'Estimated Revenue', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'eCPM', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'Ad Requests', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'Match Rate', value: '—', note: 'Awaiting Google Reporting API' },
    { label: 'Website Revenue (AdSense)', value: '—', note: 'AdSense Management API' },
    { label: 'Android Revenue (AdMob)', value: '—', note: 'AdMob Reporting API' },
  ];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Advertisement Performance Reports"
        subtitle="Verified Google AdSense & Google AdMob reporting metrics (Asia/Kolkata IST)"
      />

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        allowAllDates={false}
        onApply={() => setAppliedDate(draftDate)}
        onReset={() => {
          const def: DateFilterValue = { preset: 'last_7_days' };
          setDraftDate(def);
          setAppliedDate(def);
        }}
      />

      <MithraCard className="border-[#C59B27]/60 bg-[#FFFDF5] p-4 text-xs flex items-start gap-2.5 text-[#5C4408]">
        <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
        <div>
          <div className="font-bold text-[#0F3D2E]">No Verified Google Reporting Connection Yet ({range.label})</div>
          <p className="mt-1">
            Per Mithra data integrity policy, <b>no mock earnings, impressions, or clicks are fabricated here</b>. Once Google AdSense Management API and Google AdMob Reporting API OAuth/Service Account credentials are configured on the backend (Phase 12), real verified metrics for the selected IST date range will populate automatically.
          </p>
        </div>
      </MithraCard>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 text-xs">
        {metricSlots.map((m) => (
          <MithraCard key={m.label} className="p-4">
            <div className="font-semibold text-[#5C665E]">{m.label}</div>
            <div className="mt-2 font-serif text-2xl font-extrabold text-[#7A6F58]">{m.value}</div>
            <div className="mt-1 text-[10px] text-[#7A5B0B]">{m.note}</div>
          </MithraCard>
        ))}
      </div>

      <MithraCard className="p-4 text-xs flex items-center gap-2 text-[#166534] bg-[#F4FBF7] border-[#0F3D2E]/20">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Date range query contract ready: <code>GET /api/v1/admin/advertisements/reports?date_from={range.from}&amp;date_to={range.to}&amp;tz=Asia/Kolkata</code></span>
      </MithraCard>
    </div>
  );
}
