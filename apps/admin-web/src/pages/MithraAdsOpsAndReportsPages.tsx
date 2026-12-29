import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Globe,
  Info,
  Lock,
  MapPin,
  MousePointerClick,
  Phone,
  Plus,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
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
import {
  computeAdvertiserPerformanceRows,
  computeCampaignPerformanceRows,
  computeCtr,
  computeLocationPerformanceRows,
  computePlacementPerformanceRows,
  computePlatformPerformanceRows,
  getNowIstDisplay,
  MITHRA_ADS_STAFF_PERMISSIONS,
  resolveIstDateRange,
  selectEligibleMithraAd,
  TAMIL_NADU_LOCATIONS_PRESET,
} from '@mithra/shared-utils';
import type { DateFilterValue } from '@mithra/shared-utils';
import type {
  MithraAdLocationScope,
  MithraAdPlacementKey,
  MithraAdPlatform,
} from '@mithra/types';
import { MithraButton, MithraCard, PillBadge, SectionTitle } from '@mithra/ui';
import { AdminFilterBar, TableEmptyState } from '../components/AdminFilterBar';
import { useAdminStore } from '../store/useAdminStore';
import { VaishyuLiveAdsReports } from '../components/VaishyuLiveAdsPanel';
import { MithraAdsAccessDenied } from './MithraAdsCorePages';

function exportMithraAdsCsv(
  reportTitle: string,
  dateRangeLabel: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    `# VAISHYU ADS MANAGER Report: ${reportTitle}`,
    `# Date Range (IST): ${dateRangeLabel}`,
    `# Generated At: ${getNowIstDisplay()}`,
    headers.map(esc).join(','),
    ...rows.map((r) => r.map(esc).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${reportTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// SUBMENU 6: LOCATION & AUDIENCE TARGETING + LIVE DELIVERY SIMULATOR
// ============================================================================
export function MithraTargetingPage() {
  const { mithraAds, hasMithraAdsPerm, updateMithraCampaignTargeting } = useAdminStore();
  const canView = hasMithraAdsPerm('view_dashboard');
  const canManage = hasMithraAdsPerm('manage_location_rules');

  const [selectedCampaignId, setSelectedCampaignId] = useState(mithraAds.campaigns[0]?.id ?? '');
  const [simPlatform, setSimPlatform] = useState<MithraAdPlatform>('WEBSITE');
  const [simPlacement, setSimPlacement] = useState<MithraAdPlacementKey>('mithra_web_home_banner');
  const [simCity, setSimCity] = useState('Pollachi');
  const [simDistrict, setSimDistrict] = useState('Coimbatore');
  const [simState, setSimState] = useState('Tamil Nadu');
  const [simUnknownLocation, setSimUnknownLocation] = useState(false);

  const selectedCampaign = mithraAds.campaigns.find((c) => c.id === selectedCampaignId) ?? mithraAds.campaigns[0];

  const [scope, setScope] = useState<MithraAdLocationScope>(selectedCampaign?.targeting.scope ?? 'ALL_USERS');
  const [statesCsv, setStatesCsv] = useState(selectedCampaign?.targeting.states.join(', ') ?? 'Tamil Nadu');
  const [districtsCsv, setDistrictsCsv] = useState(selectedCampaign?.targeting.districts.join(', ') ?? 'Coimbatore');
  const [citiesCsv, setCitiesCsv] = useState(selectedCampaign?.targeting.cities.join(', ') ?? 'Pollachi, Udumalpet');

  if (!canView) return <MithraAdsAccessDenied permLabel="view_dashboard" />;

  const simResult = selectEligibleMithraAd(mithraAds, {
    platform: simPlatform,
    placementKey: simPlacement,
    visitorLocation: simUnknownLocation
      ? null
      : { countryCode: 'IN', state: simState, district: simDistrict, city: simCity },
    rotationSeed: 0,
  });

  const handleLoadCampaign = (id: string) => {
    setSelectedCampaignId(id);
    const c = mithraAds.campaigns.find((item) => item.id === id);
    if (c) {
      setScope(c.targeting.scope);
      setStatesCsv(c.targeting.states.join(', '));
      setDistrictsCsv(c.targeting.districts.join(', '));
      setCitiesCsv(c.targeting.cities.join(', '));
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Location & Audience Targeting"
        subtitle="Multi-location targeting (All Users, All India, State, District, City/Town, Multiple Locations) with automatic All Users fallback"
      />

      <div className="flex items-start gap-2 rounded-2xl border border-[#0F3D2E]/25 bg-[#E6F2ED]/60 p-3 text-xs text-[#0F3D2E]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#166534] mt-0.5" />
        <span>
          <b>Location Privacy Policy:</b> Precise device GPS is <b>never</b> collected silently.
          Delivery uses the user&apos;s explicitly selected calendar city (e.g., Pollachi) or
          approximate location when available. If location cannot be determined, only eligible{' '}
          <b>All Users</b> campaigns are served.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 text-xs">
        {/* Campaign Targeting Rule Editor */}
        <MithraCard ornate className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#C59B27]" /> Configure Campaign Location Rules
            </h3>
            {!canManage && <PillBadge tone="red">Admin Only</PillBadge>}
          </div>

          {mithraAds.campaigns.length === 0 ? (
            <TableEmptyState description="Create a campaign first to assign location targeting rules." />
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-[#0F3D2E]">Select Campaign</label>
                <select
                  value={selectedCampaign?.id ?? ''}
                  onChange={(e) => handleLoadCampaign(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  {mithraAds.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.campaignName} ({c.targeting.scope})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F3D2E]">Targeting Scope</label>
                <select
                  disabled={!canManage}
                  value={scope}
                  onChange={(e) => setScope(e.target.value as MithraAdLocationScope)}
                  className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                >
                  <option value="ALL_USERS">All Users (Default fallback when location unknown)</option>
                  <option value="ALL_INDIA">All India</option>
                  <option value="STATE">Selected State(s)</option>
                  <option value="DISTRICT">Selected District(s)</option>
                  <option value="CITY">Selected City / Town(s)</option>
                  <option value="MULTI_LOCATION">Multiple Selected Locations (e.g., Pollachi + Nearby)</option>
                </select>
              </div>

              {scope !== 'ALL_USERS' && scope !== 'ALL_INDIA' && (
                <div className="space-y-2.5">
                  <div>
                    <label className="block font-semibold text-[#0F3D2E]">States (comma-separated)</label>
                    <input
                      disabled={!canManage}
                      value={statesCsv}
                      onChange={(e) => setStatesCsv(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F3D2E]">Districts (comma-separated)</label>
                    <input
                      disabled={!canManage}
                      value={districtsCsv}
                      onChange={(e) => setDistrictsCsv(e.target.value)}
                      placeholder="Coimbatore, Tiruppur, Erode"
                      className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F3D2E]">Cities / Towns (comma-separated)</label>
                    <input
                      disabled={!canManage}
                      value={citiesCsv}
                      onChange={(e) => setCitiesCsv(e.target.value)}
                      placeholder="Pollachi, Udumalpet, Kinathukadavu"
                      className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {Object.entries(TAMIL_NADU_LOCATIONS_PRESET).slice(0, 4).map(([dist, towns]) => (
                      <button
                        key={dist}
                        type="button"
                        disabled={!canManage}
                        onClick={() => {
                          setScope('MULTI_LOCATION');
                          setDistrictsCsv(dist);
                          setCitiesCsv(towns.join(', '));
                        }}
                        className="rounded-full border border-[#C59B27]/50 bg-[#FDFBF4] px-2.5 py-1 text-[10px] font-bold text-[#0F3D2E] hover:bg-[#FEF9E7]"
                      >
                        Preset: {dist} ({towns.length} towns)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {canManage && selectedCampaign && (
                <MithraButton
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    updateMithraCampaignTargeting(selectedCampaign.id, {
                      scope,
                      states: statesCsv.split(',').map((s) => s.trim()).filter(Boolean),
                      districts: districtsCsv.split(',').map((s) => s.trim()).filter(Boolean),
                      cities: citiesCsv.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                >
                  <Save className="h-3.5 w-3.5" /> Save Location Targeting Rule
                </MithraButton>
              )}
            </div>
          )}
        </MithraCard>

        {/* Ad Delivery & Location Matching Tester */}
        <MithraCard className="p-4 space-y-3">
          <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
            Live Delivery Engine & Targeting Verification
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Platform</label>
              <select
                value={simPlatform}
                onChange={(e) => {
                  const p = e.target.value as MithraAdPlatform;
                  setSimPlatform(p);
                  setSimPlacement(p === 'WEBSITE' ? 'mithra_web_home_banner' : 'mithra_app_home_banner');
                }}
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
              >
                <option value="WEBSITE">Website</option>
                <option value="ANDROID_APP">Android App</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F3D2E]">Placement</label>
              <select
                value={simPlacement}
                onChange={(e) => setSimPlacement(e.target.value as MithraAdPlacementKey)}
                className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
              >
                {mithraAds.placements
                  .filter((p) => p.platform === simPlatform)
                  .map((p) => (
                    <option key={p.key} value={p.key}>{p.name}</option>
                  ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 font-semibold text-[#0F3D2E]">
            <input
              type="checkbox"
              checked={simUnknownLocation}
              onChange={(e) => setSimUnknownLocation(e.target.checked)}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Simulate Undetermined Location (Tests All Users fallback)
          </label>

          {!simUnknownLocation && (
            <div className="grid grid-cols-3 gap-2">
              <input value={simCity} onChange={(e) => setSimCity(e.target.value)} placeholder="City" className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5" />
              <input value={simDistrict} onChange={(e) => setSimDistrict(e.target.value)} placeholder="District" className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5" />
              <input value={simState} onChange={(e) => setSimState(e.target.value)} placeholder="State" className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5" />
            </div>
          )}

          <div className="rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3 space-y-1">
            <div className="text-[11px] font-bold uppercase text-[#5C665E]">Delivery Engine Result</div>
            {!mithraAds.settings.mithraAdsEnabled ? (
              <div className="text-[#991B1B] font-semibold">
                Mithra Ads is currently DISABLED in Ad Settings — no ads delivered.
              </div>
            ) : simResult ? (
              <div className="space-y-1 text-[#0F3D2E]">
                <div className="font-bold text-sm">✓ Eligible Ad Selected: {simResult.campaign.campaignName}</div>
                <div>Advertiser: <b>{simResult.advertiserName}</b> · Ref: <code>{simResult.trackingRef}</code></div>
                <div>Targeting Scope: <b>{simResult.campaign.targeting.scope}</b> · Priority: {simResult.campaign.priority}</div>
              </div>
            ) : (
              <div className="text-[#5C665E]">
                No eligible active campaign matches this platform, placement, IST date, and location.
              </div>
            )}
          </div>
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 7: CLICKS & LEADS (SEPARATES TRACKED CLICKS FROM CONFIRMED LEADS)
// ============================================================================
export function MithraClicksLeadsPage() {
  const { mithraAds, hasMithraAdsPerm, addMithraConfirmedLead } = useAdminStore();
  const canView = hasMithraAdsPerm('view_reports');

  const [leadCampaignId, setLeadCampaignId] = useState(mithraAds.campaigns[0]?.id ?? '');
  const [leadType, setLeadType] = useState<'CONFIRMED_WHATSAPP_ENQUIRY' | 'CONFIRMED_CALL_LEAD' | 'WALK_IN' | 'ORDER_BOOKED'>('CONFIRMED_WHATSAPP_ENQUIRY');
  const [leadNotes, setLeadNotes] = useState('');

  if (!canView) return <MithraAdsAccessDenied permLabel="view_reports" />;

  const totalImp = mithraAds.impressions.length;
  const totalClicks = mithraAds.clicks.length;
  const waClicks = mithraAds.clicks.filter((c) => c.clickType === 'WHATSAPP_CLICK').length;
  const callClicks = mithraAds.clicks.filter((c) => c.clickType === 'CALL_CLICK').length;
  const webClicks = mithraAds.clicks.filter(
    (c) => c.clickType === 'WEBSITE_CLICK' || c.clickType === 'CUSTOM_URL_CLICK'
  ).length;
  const dirClicks = mithraAds.clicks.filter((c) => c.clickType === 'DIRECTIONS_CLICK').length;
  const ctr = computeCtr(totalClicks, totalImp);

  const campMap = new Map(mithraAds.campaigns.map((c) => [c.id, c.campaignName]));
  const advMap = new Map(mithraAds.advertisers.map((a) => [a.id, a.businessName]));

  const handleLogConfirmedLead = (e: React.FormEvent) => {
    e.preventDefault();
    const camp = mithraAds.campaigns.find((c) => c.id === leadCampaignId);
    if (!camp) return;
    addMithraConfirmedLead({
      campaignId: camp.id,
      advertiserId: camp.advertiserId,
      conversionType: leadType,
      notes: leadNotes.trim(),
    });
    setLeadNotes('');
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Clicks & Leads"
        subtitle="Validated click redirects, deduplicated impressions, CTR, and verified advertiser leads (clearly separated)"
      />

      <div className="flex items-start gap-2 rounded-2xl border border-[#C59B27]/60 bg-[#FEF9E7] p-3 text-xs text-[#6B500B]">
        <Info className="h-4 w-4 shrink-0 text-[#B45309] mt-0.5" />
        <div>
          <b>Important Tracking Integrity Distinction:</b> A <b>WhatsApp Click</b> only proves the
          user tapped the WhatsApp button — it does <b>not</b> prove a message was sent. A{' '}
          <b>Call Click</b> does <b>not</b> prove a call was completed. Always distinguish{' '}
          <b>Tracked Clicks</b> from <b>Confirmed Leads</b> below.
        </div>
      </div>

      {/* Tracked Clicks Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 text-xs">
        {[
          { label: 'Impressions', val: totalImp },
          { label: 'Total Clicks', val: totalClicks },
          { label: 'WhatsApp Clicks', val: waClicks },
          { label: 'Call Clicks', val: callClicks },
          { label: 'Website Clicks', val: webClicks },
          { label: 'Directions Clicks', val: dirClicks },
          { label: 'CTR (%)', val: `${ctr}%` },
        ].map((k) => (
          <MithraCard key={k.label} className="p-3">
            <div className="text-[10px] font-bold uppercase text-[#5C665E]">{k.label}</div>
            <div className="mt-1 font-serif text-xl font-extrabold tabular-nums text-[#0F3D2E]">
              {k.val}
            </div>
          </MithraCard>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 text-xs">
        {/* Tracked Click Redirects Log */}
        <MithraCard className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <MousePointerClick className="h-4 w-4 text-[#C59B27]" /> Tracked Clicks Log ({totalClicks})
            </h3>
            <PillBadge tone="neutral">Clicks ≠ Confirmed Leads</PillBadge>
          </div>
          {mithraAds.clicks.length === 0 ? (
            <TableEmptyState description="No validated ad clicks tracked yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                  <tr>
                    <th className="p-2">Campaign</th>
                    <th className="p-2">Click Type</th>
                    <th className="p-2">Platform</th>
                    <th className="p-2">Ref / Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D6]">
                  {mithraAds.clicks.slice(0, 20).map((cl) => (
                    <tr key={cl.id}>
                      <td className="p-2 font-bold text-[#0F3D2E]">{campMap.get(cl.campaignId) ?? cl.campaignId}</td>
                      <td className="p-2"><PillBadge tone="gold">{cl.clickType}</PillBadge></td>
                      <td className="p-2">{cl.platform === 'WEBSITE' ? 'Web' : 'App'}</td>
                      <td className="p-2 tabular-nums text-[#5C665E]">
                        <div className="font-mono text-[10px]">{cl.trackingRef}</div>
                        <div className="text-[10px]">{cl.clickedDateIst}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </MithraCard>

        {/* Confirmed Leads Ledger */}
        <MithraCard ornate className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#166534]" /> Confirmed Advertiser Leads ({mithraAds.confirmedLeads.length})
            </h3>
            <PillBadge tone="green">Verified Separately</PillBadge>
          </div>

          {mithraAds.campaigns.length > 0 && (
            <form onSubmit={handleLogConfirmedLead} className="space-y-2 rounded-xl border border-[#E6DEC8] bg-[#FDFBF4] p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={leadCampaignId}
                  onChange={(e) => setLeadCampaignId(e.target.value)}
                  className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                >
                  <option value="">-- Select Campaign --</option>
                  {mithraAds.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>{c.campaignName}</option>
                  ))}
                </select>
                <select
                  value={leadType}
                  onChange={(e) =>
                    setLeadType(
                      e.target.value as 'CONFIRMED_WHATSAPP_ENQUIRY' | 'CONFIRMED_CALL_LEAD' | 'WALK_IN' | 'ORDER_BOOKED'
                    )
                  }
                  className="rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                >
                  <option value="CONFIRMED_WHATSAPP_ENQUIRY">Confirmed WhatsApp Enquiry</option>
                  <option value="CONFIRMED_CALL_LEAD">Confirmed Call Lead</option>
                  <option value="WALK_IN">Shop Walk-in</option>
                  <option value="ORDER_BOOKED">Order / Booking Confirmed</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  placeholder="Verification remarks from advertiser..."
                  className="flex-1 rounded-xl border border-[#DED6C1] bg-white px-2.5 py-1.5"
                />
                <MithraButton type="submit" variant="primary" size="sm">
                  <Plus className="h-3.5 w-3.5" /> Log Lead
                </MithraButton>
              </div>
            </form>
          )}

          {mithraAds.confirmedLeads.length === 0 ? (
            <TableEmptyState description="No confirmed advertiser leads logged yet." />
          ) : (
            <div className="divide-y divide-[#F0E9D6]">
              {mithraAds.confirmedLeads.map((l) => (
                <div key={l.id} className="py-2 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#0F3D2E]">{campMap.get(l.campaignId) ?? l.campaignId}</div>
                    <div className="text-[10px] text-[#5C665E]">
                      {advMap.get(l.advertiserId)} · {l.notes || 'Verified by staff'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <PillBadge tone="green">{l.conversionType.replace(/_/g, ' ')}</PillBadge>
                    <div className="text-[10px] text-[#5C665E] mt-0.5">{l.confirmedAt}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </MithraCard>
      </div>
    </div>
  );
}

// ============================================================================
// SUBMENU 8: AD REPORTS (IST DATE FILTERS + 5 BREAKDOWNS + CSV EXPORT)
// ============================================================================
export function MithraAdReportsPage() {
  const { hasMithraAdsPerm } = useAdminStore();
  if (!hasMithraAdsPerm('view_reports')) return <MithraAdsAccessDenied permLabel="view_reports" />;
  return <VaishyuLiveAdsReports />;
}

function LegacyMithraAdReportsPage() {
  const { mithraAds, hasMithraAdsPerm } = useAdminStore();
  const canView = hasMithraAdsPerm('view_reports');
  const canExport = hasMithraAdsPerm('export_reports');

  const [draftDate, setDraftDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const [appliedDate, setAppliedDate] = useState<DateFilterValue>({ preset: 'last_7_days' });
  const [tab, setTab] = useState<'campaign' | 'advertiser' | 'placement' | 'platform' | 'location'>('campaign');

  const range = useMemo(() => resolveIstDateRange(appliedDate), [appliedDate]);

  const campaignRows = useMemo(
    () => computeCampaignPerformanceRows(mithraAds, range.from, range.to),
    [mithraAds, range.from, range.to]
  );
  const advertiserRows = useMemo(
    () => computeAdvertiserPerformanceRows(mithraAds, range.from, range.to),
    [mithraAds, range.from, range.to]
  );
  const placementRows = useMemo(
    () => computePlacementPerformanceRows(mithraAds, range.from, range.to),
    [mithraAds, range.from, range.to]
  );
  const platformRows = useMemo(
    () => computePlatformPerformanceRows(mithraAds, range.from, range.to),
    [mithraAds, range.from, range.to]
  );
  const locationRows = useMemo(
    () => computeLocationPerformanceRows(mithraAds, range.from, range.to),
    [mithraAds, range.from, range.to]
  );

  if (!canView) return <MithraAdsAccessDenied permLabel="view_reports" />;

  const handleExport = () => {
    if (tab === 'campaign') {
      exportMithraAdsCsv(
        'Campaign-Performance',
        range.label,
        ['Campaign', 'Advertiser', 'Status', 'Platform', 'Impressions', 'Clicks', 'WhatsApp', 'Calls', 'Website', 'CTR %'],
        campaignRows.map((r) => [r.campaignName, r.advertiserName, r.status, r.platform, r.impressions, r.clicks, r.whatsappClicks, r.callClicks, r.websiteVisits, `${r.ctr}%`])
      );
    } else if (tab === 'advertiser') {
      exportMithraAdsCsv(
        'Advertiser-Performance',
        range.label,
        ['Advertiser', 'Category', 'City', 'Campaigns', 'Impressions', 'Clicks', 'WhatsApp', 'Calls', 'Website', 'CTR %'],
        advertiserRows.map((r) => [r.businessName, r.category, r.cityTown, r.campaignsCount, r.impressions, r.clicks, r.whatsappClicks, r.callClicks, r.websiteVisits, `${r.ctr}%`])
      );
    } else if (tab === 'placement') {
      exportMithraAdsCsv(
        'Placement-Performance',
        range.label,
        ['Placement', 'Platform', 'Impressions', 'Clicks', 'WhatsApp', 'Calls', 'Website', 'CTR %'],
        placementRows.map((r) => [r.placementName, r.platform, r.impressions, r.clicks, r.whatsappClicks, r.callClicks, r.websiteVisits, `${r.ctr}%`])
      );
    } else if (tab === 'platform') {
      exportMithraAdsCsv(
        'Platform-Performance',
        range.label,
        ['Platform', 'Impressions', 'Clicks', 'WhatsApp', 'Calls', 'Website', 'CTR %'],
        platformRows.map((r) => [r.label, r.impressions, r.clicks, r.whatsappClicks, r.callClicks, r.websiteVisits, `${r.ctr}%`])
      );
    } else {
      exportMithraAdsCsv(
        'Location-Performance',
        range.label,
        ['Region', 'City', 'Impressions', 'Clicks', 'WhatsApp', 'Calls', 'Website', 'CTR %'],
        locationRows.map((r) => [r.region, r.city, r.impressions, r.clicks, r.whatsappClicks, r.callClicks, r.websiteVisits, `${r.ctr}%`])
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <SectionTitle
          title="VAISHYU ADS MANAGER — Performance Reports"
          subtitle="Actual tracked Impressions, Clicks, WhatsApp Clicks, Call Clicks, Website Visits & CTR filtered by Asia/Kolkata (IST)"
        />
        {canExport && (
          <MithraButton variant="gold" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export Filtered CSV
          </MithraButton>
        )}
      </div>

      <AdminFilterBar
        dateValue={draftDate}
        onDateChange={setDraftDate}
        allowAllDates={false}
        onApply={() => setAppliedDate(draftDate)}
        onReset={() => {
          setDraftDate({ preset: 'last_7_days' });
          setAppliedDate({ preset: 'last_7_days' });
        }}
      />

      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ['campaign', 'Campaign Performance'],
            ['advertiser', 'Advertiser Performance'],
            ['placement', 'Placement Performance'],
            ['platform', 'Platform Performance'],
            ['location', 'Location Performance'],
          ] as const
        ).map(([k, lbl]) => (
          <MithraButton key={k} variant={tab === k ? 'primary' : 'outline'} size="sm" onClick={() => setTab(k)}>
            {lbl}
          </MithraButton>
        ))}
      </div>

      {/* Platform Comparison Visual Chart */}
      <MithraCard className="p-4 text-xs space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-sm font-bold text-[#0F3D2E] flex items-center gap-1.5">
            <BarChart3 className="h-4 w-4 text-[#C59B27]" /> Website vs Android App Delivery ({range.label})
          </h3>
          <PillBadge tone="neutral">Actual Tracked Events Only</PillBadge>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={platformRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC8" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="impressions" name="Impressions" fill="#0F3D2E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="clicks" name="Total Clicks" fill="#C59B27" radius={[4, 4, 0, 0]} />
              <Bar dataKey="whatsappClicks" name="WhatsApp Clicks" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </MithraCard>

      {/* Active Report Tab Table */}
      <MithraCard className="p-4 text-xs overflow-x-auto">
        {tab === 'campaign' && (
          campaignRows.length === 0 ? (
            <TableEmptyState description="No campaigns found for this IST date range." />
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2">Campaign</th>
                  <th className="p-2">Advertiser</th>
                  <th className="p-2 text-right">Impressions</th>
                  <th className="p-2 text-right">Clicks</th>
                  <th className="p-2 text-right">WhatsApp</th>
                  <th className="p-2 text-right">Calls</th>
                  <th className="p-2 text-right">Website</th>
                  <th className="p-2 text-right">CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {campaignRows.map((r) => (
                  <tr key={r.campaignId}>
                    <td className="p-2 font-bold text-[#0F3D2E]">{r.campaignName}</td>
                    <td className="p-2 text-[#5C665E]">{r.advertiserName}</td>
                    <td className="p-2 text-right tabular-nums">{r.impressions}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.clicks}</td>
                    <td className="p-2 text-right tabular-nums text-[#166534]">{r.whatsappClicks}</td>
                    <td className="p-2 text-right tabular-nums">{r.callClicks}</td>
                    <td className="p-2 text-right tabular-nums">{r.websiteVisits}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.ctr}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}

        {tab === 'advertiser' && (
          advertiserRows.length === 0 ? (
            <TableEmptyState description="No advertisers recorded yet." />
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2">Advertiser</th>
                  <th className="p-2">Location</th>
                  <th className="p-2 text-right">Campaigns</th>
                  <th className="p-2 text-right">Impressions</th>
                  <th className="p-2 text-right">Clicks</th>
                  <th className="p-2 text-right">WhatsApp</th>
                  <th className="p-2 text-right">Calls</th>
                  <th className="p-2 text-right">CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {advertiserRows.map((r) => (
                  <tr key={r.advertiserId}>
                    <td className="p-2 font-bold text-[#0F3D2E]">{r.businessName}</td>
                    <td className="p-2 text-[#5C665E]">{r.cityTown}</td>
                    <td className="p-2 text-right tabular-nums">{r.campaignsCount}</td>
                    <td className="p-2 text-right tabular-nums">{r.impressions}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.clicks}</td>
                    <td className="p-2 text-right tabular-nums text-[#166534]">{r.whatsappClicks}</td>
                    <td className="p-2 text-right tabular-nums">{r.callClicks}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.ctr}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}

        {tab === 'placement' && (
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2">Placement</th>
                <th className="p-2">Platform</th>
                <th className="p-2 text-right">Impressions</th>
                <th className="p-2 text-right">Clicks</th>
                <th className="p-2 text-right">WhatsApp</th>
                <th className="p-2 text-right">Calls</th>
                <th className="p-2 text-right">Website</th>
                <th className="p-2 text-right">CTR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {placementRows.map((r) => (
                <tr key={r.placementKey}>
                  <td className="p-2 font-bold text-[#0F3D2E]">{r.placementName}</td>
                  <td className="p-2">{r.platform === 'WEBSITE' ? 'Website' : 'Android App'}</td>
                  <td className="p-2 text-right tabular-nums">{r.impressions}</td>
                  <td className="p-2 text-right tabular-nums font-bold">{r.clicks}</td>
                  <td className="p-2 text-right tabular-nums text-[#166534]">{r.whatsappClicks}</td>
                  <td className="p-2 text-right tabular-nums">{r.callClicks}</td>
                  <td className="p-2 text-right tabular-nums">{r.websiteVisits}</td>
                  <td className="p-2 text-right tabular-nums font-bold">{r.ctr}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'platform' && (
          <table className="w-full text-left">
            <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
              <tr>
                <th className="p-2">Platform</th>
                <th className="p-2 text-right">Impressions</th>
                <th className="p-2 text-right">Clicks</th>
                <th className="p-2 text-right">WhatsApp</th>
                <th className="p-2 text-right">Calls</th>
                <th className="p-2 text-right">Website</th>
                <th className="p-2 text-right">CTR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E9D6]">
              {platformRows.map((r) => (
                <tr key={r.platform}>
                  <td className="p-2 font-bold text-[#0F3D2E]">{r.label}</td>
                  <td className="p-2 text-right tabular-nums">{r.impressions}</td>
                  <td className="p-2 text-right tabular-nums font-bold">{r.clicks}</td>
                  <td className="p-2 text-right tabular-nums text-[#166534]">{r.whatsappClicks}</td>
                  <td className="p-2 text-right tabular-nums">{r.callClicks}</td>
                  <td className="p-2 text-right tabular-nums">{r.websiteVisits}</td>
                  <td className="p-2 text-right tabular-nums font-bold">{r.ctr}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'location' && (
          locationRows.length === 0 ? (
            <TableEmptyState description="No location-tagged ad impressions or clicks recorded in this IST date range." />
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                <tr>
                  <th className="p-2">Region / State</th>
                  <th className="p-2">City / Town</th>
                  <th className="p-2 text-right">Impressions</th>
                  <th className="p-2 text-right">Clicks</th>
                  <th className="p-2 text-right">WhatsApp</th>
                  <th className="p-2 text-right">Calls</th>
                  <th className="p-2 text-right">CTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9D6]">
                {locationRows.map((r) => (
                  <tr key={`${r.region}-${r.city}`}>
                    <td className="p-2 font-bold text-[#0F3D2E]">{r.region}</td>
                    <td className="p-2">{r.city}</td>
                    <td className="p-2 text-right tabular-nums">{r.impressions}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.clicks}</td>
                    <td className="p-2 text-right tabular-nums text-[#166534]">{r.whatsappClicks}</td>
                    <td className="p-2 text-right tabular-nums">{r.callClicks}</td>
                    <td className="p-2 text-right tabular-nums font-bold">{r.ctr}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 9: STAFF PERMISSIONS (12 STAFF + 5 ADMIN-ONLY GRANULAR MATRIX)
// ============================================================================
export function MithraAdsPermissionsPage() {
  const { roles, mithraAds, hasMithraAdsPerm, toggleMithraAdsRolePermission } = useAdminStore();
  const canManage = hasMithraAdsPerm('manage_staff_permissions');
  const [selectedRoleId, setSelectedRoleId] = useState(roles[1]?.id ?? roles[0].id);

  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }

  const selectedPerms = mithraAds.rolePermissions[selectedRoleId] ?? [];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Staff Permissions & Approval RBAC"
        subtitle="12 Staff Permissions + 5 Admin-Only Controls · Enforced in both Admin UI & PostgreSQL RLS (`mithra_ads_manager.sql`)"
      />

      {!canManage && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/35 bg-[#FEE2E2]/70 p-3 text-xs font-semibold text-[#991B1B]">
          <Lock className="h-4 w-4 shrink-0" />
          Read-Only View: Customizing Staff Permissions requires Admin-only{' '}
          <code className="mx-1">manage_staff_permissions</code>.
        </div>
      )}

      <MithraCard ornate className="p-4 text-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-[#C59B27]" /> Role Permission Assignment
            </h3>
            <p className="text-[11px] text-[#5C665E]">
              Default Workflow: Staff creates campaign → Pending Approval → Admin reviews & approves → Active on IST start date.
            </p>
          </div>
          <select
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="rounded-xl border border-[#C59B27] bg-[#FDFBF4] px-3 py-1.5 font-bold text-[#0F3D2E]"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {MITHRA_ADS_STAFF_PERMISSIONS.map((p) => {
            const checked = selectedPerms.includes(p.key);
            return (
              <label
                key={p.key}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  p.adminOnly
                    ? 'border-[#B91C1C]/30 bg-[#FEF2F2]/60'
                    : 'border-[#E6DEC8] bg-[#FDFBF4]'
                }`}
              >
                <div>
                  <div className="font-bold text-[#0F3D2E]">{p.label}</div>
                  <div className="text-[10px] font-mono text-[#5C665E]">{p.key}</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={checked}
                  onChange={() => toggleMithraAdsRolePermission(selectedRoleId, p.key)}
                  className="h-4 w-4 cursor-pointer accent-[#0F3D2E]"
                />
              </label>
            );
          })}
        </div>
      </MithraCard>
    </div>
  );
}

// ============================================================================
// SUBMENU 10: AD SETTINGS (INDEPENDENT SWITCHES: MITHRA ADS / ADSENSE / ADMOB)
// ============================================================================
export function MithraAdSettingsPage() {
  const {
    mithraAds,
    adConfig,
    hasMithraAdsPerm,
    saveMithraAdSettings,
    toggleGoogleAdSenseQuick,
    toggleGoogleAdMobQuick,
  } = useAdminStore();

  const canManage = hasMithraAdsPerm('manage_delivery_settings');
  const [draft, setDraft] = useState(mithraAds.settings);

  if (!hasMithraAdsPerm('view_dashboard')) {
    return <MithraAdsAccessDenied permLabel="view_dashboard" />;
  }

  return (
    <div className="space-y-5">
      <SectionTitle
        title="VAISHYU ADS MANAGER — Delivery & Network Independence Settings"
        subtitle="Independently enable/disable VAISHYU ADS MANAGER, Google AdSense, and Google AdMob without conflicts"
      />

      {!canManage && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/35 bg-[#FEE2E2]/70 p-3 text-xs font-semibold text-[#991B1B]">
          <Lock className="h-4 w-4 shrink-0" />
          Admin-Only: Modifying delivery settings requires <code>manage_delivery_settings</code>.
        </div>
      )}

      {/* Independent Master Switches for All 3 Ad Systems */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
        <MithraCard ornate className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F3D2E]">1. Mithra Ads (First-Party)</span>
            <PillBadge tone={draft.mithraAdsEnabled ? 'green' : 'neutral'}>
              {draft.mithraAdsEnabled ? 'ON' : 'OFF'}
            </PillBadge>
          </div>
          <p className="text-[11px] text-[#5C665E]">
            Own local business banners on Website & Android App. Completely independent of Google.
          </p>
          <MithraButton
            variant={draft.mithraAdsEnabled ? 'danger' : 'primary'}
            size="sm"
            disabled={!canManage}
            onClick={() => {
              const next = { ...draft, mithraAdsEnabled: !draft.mithraAdsEnabled };
              setDraft(next);
              saveMithraAdSettings(next);
            }}
          >
            {draft.mithraAdsEnabled ? 'Disable Mithra Ads' : 'Enable Mithra Ads'}
          </MithraButton>
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F3D2E] flex items-center gap-1">
              <Globe className="h-3.5 w-3.5 text-[#C59B27]" /> 2. Google AdSense
            </span>
            <PillBadge tone={adConfig.adsense.enabled ? 'green' : 'neutral'}>
              {adConfig.adsense.enabled ? 'ON' : 'OFF'}
            </PillBadge>
          </div>
          <p className="text-[11px] text-[#5C665E]">
            Independent website ad network. Managed separately under Advertisement Management.
          </p>
          <MithraButton
            variant="outline"
            size="sm"
            disabled={!canManage}
            onClick={() => toggleGoogleAdSenseQuick(!adConfig.adsense.enabled)}
          >
            {adConfig.adsense.enabled ? 'Disable Google AdSense' : 'Enable Google AdSense'}
          </MithraButton>
        </MithraCard>

        <MithraCard className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F3D2E] flex items-center gap-1">
              <Smartphone className="h-3.5 w-3.5 text-[#C59B27]" /> 3. Google AdMob
            </span>
            <PillBadge tone={adConfig.admob.enabled ? 'green' : 'neutral'}>
              {adConfig.admob.enabled ? 'ON' : 'OFF'}
            </PillBadge>
          </div>
          <p className="text-[11px] text-[#5C665E]">
            Independent native Android SDK network (Test Mode: {adConfig.admob.testMode ? 'ON' : 'OFF'}).
          </p>
          <MithraButton
            variant="outline"
            size="sm"
            disabled={!canManage}
            onClick={() => toggleGoogleAdMobQuick(!adConfig.admob.enabled)}
          >
            {adConfig.admob.enabled ? 'Disable Google AdMob' : 'Enable Google AdMob'}
          </MithraButton>
        </MithraCard>
      </div>

      {/* Delivery, Disclosure & Anti-Fraud Settings */}
      <MithraCard className="p-4 text-xs space-y-4">
        <h3 className="font-serif text-base font-bold text-[#0F3D2E] flex items-center gap-1.5">
          <Settings className="h-4 w-4 text-[#C59B27]" /> Disclosure, WhatsApp Template & Anti-Fraud Controls
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block font-semibold text-[#0F3D2E]">Tamil Disclosure Label</label>
            <input
              disabled={!canManage}
              value={draft.disclosureLabelTa}
              onChange={(e) => setDraft({ ...draft, disclosureLabelTa: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F3D2E]">English Disclosure Label</label>
            <input
              disabled={!canManage}
              value={draft.disclosureLabelEn}
              onChange={(e) => setDraft({ ...draft, disclosureLabelEn: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F3D2E]">Impression Dedup Window (sec)</label>
            <input
              type="number"
              min={30}
              max={3600}
              disabled={!canManage}
              value={draft.impressionDedupWindowSeconds}
              onChange={(e) => setDraft({ ...draft, impressionDedupWindowSeconds: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#0F3D2E]">Max Mithra Ads Per Page</label>
            <input
              type="number"
              min={1}
              max={5}
              disabled={!canManage}
              value={draft.maxAdsPerPage}
              onChange={(e) => setDraft({ ...draft, maxAdsPerPage: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-[#0F3D2E]">
            Default WhatsApp Pre-Filled Enquiry Template
          </label>
          <input
            disabled={!canManage}
            value={draft.defaultWhatsappTemplate}
            onChange={(e) => setDraft({ ...draft, defaultWhatsappTemplate: e.target.value })}
            className="mt-1 w-full rounded-xl border border-[#DED6C1] bg-white px-3 py-2"
          />
        </div>

        <div className="flex flex-wrap gap-5">
          <label className="inline-flex items-center gap-2 font-semibold text-[#0F3D2E]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={draft.botFilteringEnabled}
              onChange={(e) => setDraft({ ...draft, botFilteringEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Filter Automated Bots & Crawlers from Impressions/Clicks
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#0F3D2E]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={draft.requireExplicitGpsConsent}
              onChange={(e) => setDraft({ ...draft, requireExplicitGpsConsent: e.target.checked })}
              className="h-4 w-4 accent-[#0F3D2E]"
            />
            Require Explicit Consent for Precise Device Location (No Silent GPS)
          </label>
        </div>

        {canManage && (
          <MithraButton variant="primary" size="sm" onClick={() => saveMithraAdSettings(draft)}>
            <Save className="h-3.5 w-3.5" /> Save Delivery Settings
          </MithraButton>
        )}
      </MithraCard>
    </div>
  );
}
