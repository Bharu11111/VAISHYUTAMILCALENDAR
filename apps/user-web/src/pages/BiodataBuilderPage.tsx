import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { MithraApi } from '@mithra/api-client';
import { DEMO_BIODATA_TEMPLATE } from '@mithra/shared-utils';
import {
  MithraButton,
  MithraCard,
  MithraModal,
  MobilePageHeader,
  PillBadge,
  SouthIndianChart,
} from '@mithra/ui';
import type {
  BiodataHoroscopeConfig,
  BiodataTemplateConfig,
  BirthPlaceDetails,
  BirthTimeAccuracy,
  JathagamCalculationResult,
  Language,
  PlanetCode,
  RasiCode,
  SouthIndianChartData,
} from '@mithra/types';
import { BirthplacePicker } from '../components/BirthplacePicker';
import { A4PreviewStage } from '../components/A4PreviewStage';
import { RoyalBiodataSheet } from '../components/RoyalBiodataSheet';
import { useUserStore } from '../store/useUserStore';
import { fetchWithOfflineFallback, getOfflineBiodataTemplateRaw } from '../lib/offlineStore';
import { downloadOnePageBiodataPdf, triggerBiodataPrint } from '../lib/biodataPdfExport';

const STEPS = [
  { id: 1, ta: '1. அடிப்படை & புகைப்படம்', en: '1. Setup & Photo' },
  { id: 2, ta: '2. தனிப்பட்ட & பிறப்பு விவரம்', en: '2. Personal & Birth' },
  { id: 3, ta: '3. ஜாதக & குலதெய்வ விவரம்', en: '3. Horoscope Info' },
  { id: 4, ta: '4. கல்வி & குடும்பம்', en: '4. Career & Family' },
  { id: 5, ta: '5. தானியங்கி ஜாதகம்', en: '5. Auto Jathagam' },
  { id: 6, ta: '6. முன்னோட்டம் & PDF', en: '6. Preview & PDF' },
];

const EMPTY_CHART: SouthIndianChartData = {
  1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
  7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
};

const DEFAULT_HOROSCOPE_CFG: BiodataHoroscopeConfig = {
  autoJathagamEnabled: true,
  showRasiChart: true,
  showNavamsaChart: true,
  showDashaBhukti: true,
  showPlanetaryDetails: true,
  chartStyle: 'classic',
  labelLanguage: 'auto',
};

function normalizeEngineChart(raw: Record<string, string[]> | null | undefined): SouthIndianChartData {
  const out: SouthIndianChartData = {
    1: [], 2: [], 3: [], 4: [], 5: [], 6: [],
    7: [], 8: [], 9: [], 10: [], 11: [], 12: [],
  };
  if (!raw) return out;
  for (let r = 1 as RasiCode; r <= 12; r = (r + 1) as RasiCode) {
    const list = raw[String(r)] ?? (raw as unknown as Record<number, string[]>)[r] ?? [];
    out[r] = Array.isArray(list) ? (list as PlanetCode[]) : [];
  }
  return out;
}

function normalizeBirthTimeTo24h(raw: string): string {
  const s = (raw || '').trim();
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(s)) return s.slice(0, 5);
  const m = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m) {
    let hh = Number(m[1]);
    const mm = m[2];
    const ap = m[3].toUpperCase();
    if (ap === 'PM' && hh < 12) hh += 12;
    if (ap === 'AM' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${mm}`;
  }
  return '';
}

function computeAgeFromDob(dob: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
  const [y, m, d] = dob.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const beforeBirthday = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age >= 0 && age <= 120 ? String(age) : '';
}

function formatDashaDate(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSouthIndianSvgHtml(
  title: string,
  chart: SouthIndianChartData,
  lang: Language,
  retroCodes: Set<string>
): string {
  const labels: Record<number, { ta: string; en: string }> = {
    1: { ta: 'மேஷம்', en: 'Mesham' }, 2: { ta: 'ரிஷபம்', en: 'Rishabam' },
    3: { ta: 'மிதுனம்', en: 'Mithunam' }, 4: { ta: 'கடகம்', en: 'Kadagam' },
    5: { ta: 'சிம்மம்', en: 'Simmam' }, 6: { ta: 'கன்னி', en: 'Kanni' },
    7: { ta: 'துலாம்', en: 'Thulam' }, 8: { ta: 'விருச்சிகம்', en: 'Viruchigam' },
    9: { ta: 'தனுசு', en: 'Dhanusu' }, 10: { ta: 'மகரம்', en: 'Magaram' },
    11: { ta: 'கும்பம்', en: 'Kumbam' }, 12: { ta: 'மீனம்', en: 'Meenam' },
  };
  const pDisp: Record<string, { ta: string; en: string }> = {
    LG: { ta: 'லக்', en: 'Asc' }, SU: { ta: 'சூ', en: 'Su' }, MO: { ta: 'சந்', en: 'Mo' },
    MA: { ta: 'செ', en: 'Ma' }, ME: { ta: 'பு', en: 'Me' }, JU: { ta: 'கு', en: 'Ju' },
    VE: { ta: 'சு', en: 'Ve' }, SA: { ta: 'ச', en: 'Sa' }, RA: { ta: 'ரா', en: 'Ra' },
    KE: { ta: 'கே', en: 'Ke' }, MN: { ta: 'மா', en: 'Mn' },
  };
  const grid = [
    [12, 1, 2, 3],
    [11, 0, 0, 4],
    [10, 0, 0, 5],
    [9, 8, 7, 6],
  ];
  let html = `<table style="width:100%;border-collapse:collapse;border:2px solid #0F3D2E;table-layout:fixed;background:#fff;">`;
  for (let r = 0; r < 4; r++) {
    html += '<tr>';
    for (let c = 0; c < 4; c++) {
      const code = grid[r][c];
      if (r === 1 && c === 1) {
        html += `<td colspan="2" rowspan="2" style="border:1px solid #C59B27;background:#FDFBF4;text-align:center;vertical-align:middle;font-weight:700;color:#0F3D2E;font-size:13px;">${escapeHtml(title)}</td>`;
        continue;
      }
      if (code === 0) continue;
      const planets = chart[code as RasiCode] ?? [];
      const pills = planets
        .map((p) => {
          const txt = (pDisp[p]?.[lang] ?? p) + (retroCodes.has(p) && !['LG', 'SU', 'MO', 'RA', 'KE'].includes(p) ? (lang === 'ta' ? '(வ)' : '(R)') : '');
          const bg = p === 'LG' ? '#B91C1C' : '#E8F2ED';
          const col = p === 'LG' ? '#fff' : '#0F3D2E';
          return `<span style="display:inline-block;margin:1px;padding:1px 4px;border-radius:3px;font-size:10px;font-weight:700;background:${bg};color:${col};">${escapeHtml(txt)}</span>`;
        })
        .join(' ');
      html += `<td style="border:1px solid #C59B27;height:54px;vertical-align:top;padding:3px;"><div style="font-size:8.5px;color:#7A6F58;margin-bottom:2px;">${escapeHtml(labels[code][lang])}</div><div>${pills}</div></td>`;
    }
    html += '</tr>';
  }
  html += '</table>';
  return html;
}

export function BiodataBuilderPage() {
  const {
    lang,
    biodataTemplate: localBiodataTemplate,
    biodataDraft,
    updateBiodataDraft,
    completeBiodataPayment,
    showToast,
  } = useUserStore();

  // Fetch live Admin-configured Matrimonial Biodata PDF template (falls back to bundled offline config)
  const templateQuery = useQuery({
    queryKey: ['vaishyu-public-biodata-template'],
    queryFn: () =>
      fetchWithOfflineFallback({
        cacheKey: 'biodata-template',
        onlineFn: () => MithraApi.getPublicBiodataTemplate(),
        offlineFn: () => getOfflineBiodataTemplateRaw(),
      }),
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    retry: 0,
  });

  const biodataTemplate: BiodataTemplateConfig = useMemo(() => {
    const base = localBiodataTemplate ?? DEMO_BIODATA_TEMPLATE;
    const rawCfg = (templateQuery.data?.configJson ?? {}) as Partial<BiodataTemplateConfig>;
    return {
      ...DEMO_BIODATA_TEMPLATE,
      ...base,
      ...rawCfg,
      priceInr: Number(templateQuery.data?.priceInr ?? rawCfg.priceInr ?? base.priceInr ?? 10),
      fields:
        Array.isArray(rawCfg.fields) && rawCfg.fields.length
          ? rawCfg.fields
          : base.fields ?? DEMO_BIODATA_TEMPLATE.fields,
      footerText: rawCfg.footerText ?? base.footerText ?? DEMO_BIODATA_TEMPLATE.footerText,
      disclaimer: rawCfg.disclaimer ?? base.disclaimer ?? DEMO_BIODATA_TEMPLATE.disclaimer,
      horoscopeConfig: {
        ...DEFAULT_HOROSCOPE_CFG,
        ...(base.horoscopeConfig ?? {}),
        ...(rawCfg.horoscopeConfig ?? {}),
      },
    };
  }, [localBiodataTemplate, templateQuery.data]);

  const horoscopeCfg: BiodataHoroscopeConfig = biodataTemplate.horoscopeConfig ?? DEFAULT_HOROSCOPE_CFG;

  const fieldMetaMap = useMemo(() => {
    const map = new Map<string, { visible: boolean; mandatory: boolean }>();
    for (const f of biodataTemplate.fields) {
      map.set(f.key, { visible: f.visible, mandatory: f.mandatory });
    }
    return map;
  }, [biodataTemplate.fields]);

  const isFieldVisible = (key: string) => fieldMetaMap.get(key)?.visible ?? true;
  const isFieldMandatory = (key: string) => fieldMetaMap.get(key)?.mandatory ?? false;

  const [step, setStep] = useState(1);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [expandedMdIndex, setExpandedMdIndex] = useState<number | null>(null);

  const isPaid = biodataDraft.paymentStatus === 'PAID_DEMO';
  const pdfLang: Language = biodataDraft.language;
  const chartLabelLang: Language =
    horoscopeCfg.labelLanguage === 'auto' ? pdfLang : horoscopeCfg.labelLanguage;

  const birthTimeAccuracy: BirthTimeAccuracy = biodataDraft.birthTimeAccuracy ?? 'EXACT';
  const birthPlaceDetails: BirthPlaceDetails | null = biodataDraft.birthPlaceDetails ?? null;
  const jathagam: JathagamCalculationResult | null = biodataDraft.generatedJathagam ?? null;

  const normalizedBirthTime = normalizeBirthTimeTo24h(biodataDraft.personal.birthTime);

  const retrogradePlanets: PlanetCode[] = useMemo(() => {
    if (!jathagam) return [];
    return jathagam.planetaryPositions
      .filter((p) => p.isRetrograde)
      .map((p) => p.planetCode);
  }, [jathagam]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Photo must be under 4 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateBiodataDraft((prev) => ({ ...prev, photoDataUrl: String(reader.result) }));
      showToast(lang === 'ta' ? 'புகைப்படம் பதிவேற்றப்பட்டது' : 'Profile photo loaded');
    };
    reader.readAsDataURL(file);
  };

  const setPersonal = (field: keyof typeof biodataDraft.personal, val: string) =>
    updateBiodataDraft((p) => ({
      ...p,
      personal: {
        ...p.personal,
        [field]: val,
        ...(field === 'dob' && computeAgeFromDob(val) ? { age: computeAgeFromDob(val) } : {}),
      },
    }));

  const setHoroscope = (field: keyof typeof biodataDraft.horoscope, val: string) =>
    updateBiodataDraft((p) => ({ ...p, horoscope: { ...p.horoscope, [field]: val } }));
  const setEducation = (field: keyof typeof biodataDraft.education, val: string) =>
    updateBiodataDraft((p) => ({ ...p, education: { ...p.education, [field]: val } }));
  const setFamily = (field: keyof typeof biodataDraft.family, val: string) =>
    updateBiodataDraft((p) => ({ ...p, family: { ...p.family, [field]: val } }));

  const handleBirthPlaceChange = (nextPlace: BirthPlaceDetails) => {
    updateBiodataDraft((p) => ({
      ...p,
      birthPlaceDetails: nextPlace,
      personal: {
        ...p.personal,
        birthPlace: nextPlace.displayLabel,
      },
    }));
    setGenError(null);
  };

  const handleAccuracyChange = (acc: BirthTimeAccuracy) => {
    updateBiodataDraft((p) => ({
      ...p,
      birthTimeAccuracy: acc,
    }));
    setGenError(null);
  };

  const handleGenerateJathagam = async () => {
    setGenError(null);
    const dob = (biodataDraft.personal.dob || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      setGenError(
        lang === 'ta'
          ? 'சரியான பிறந்த தேதியை (YYYY-MM-DD) உள்ளிடவும்.'
          : 'Please enter a valid Date of Birth (YYYY-MM-DD).'
      );
      return;
    }
    const yr = Number(dob.slice(0, 4));
    if (yr < 1850 || yr > 2149) {
      setGenError(
        lang === 'ta'
          ? 'பிறந்த ஆண்டு 1850 முதல் 2149 வரை இருக்க வேண்டும்.'
          : 'Birth year must be within 1850–2149 (NASA JPL DE440s range).'
      );
      return;
    }

    const time24 = normalizeBirthTimeTo24h(biodataDraft.personal.birthTime);
    if (birthTimeAccuracy !== 'UNKNOWN' && !time24) {
      setGenError(
        lang === 'ta'
          ? 'துல்லியமான லக்னம் மற்றும் கட்டம் கணிக்க பிறந்த நேரத்தை உள்ளிடவும், அல்லது "நேரம் தெரியாது" என்பதைத் தேர்ந்தெடுக்கவும்.'
          : 'Please enter Birth Time (HH:MM) for Lagna & Navamsa calculation, or select "Birth Time Unknown".'
      );
      return;
    }

    if (!birthPlaceDetails || !Number.isFinite(birthPlaceDetails.latitude) || !Number.isFinite(birthPlaceDetails.longitude)) {
      setGenError(
        lang === 'ta'
          ? 'பிறந்த ஊரைத் தேர்ந்தெடுக்கவும் (ஆயத்தொலைவு மற்றும் நேர மண்டலம் அவசியம்; வேறு ஊருக்கு பொள்ளாச்சி பயன்படுத்தப்படாது).'
          : 'Please select a valid Place of Birth so exact latitude, longitude, and timezone are resolved.'
      );
      return;
    }

    setGenerating(true);
    try {
      const raw = (await MithraApi.calculateJathagam({
        birthDate: dob,
        birthTime: birthTimeAccuracy === 'UNKNOWN' ? null : time24,
        birthTimeAccuracy,
        birthPlaceName: birthPlaceDetails.displayLabel,
        latitude: birthPlaceDetails.latitude,
        longitude: birthPlaceDetails.longitude,
        timezone: birthPlaceDetails.timezone,
        ayanamsaType: 'LAHIRI_CHITRAPAKSHA',
        lunarNodeMode: 'TRUE_NODE',
      })) as unknown as JathagamCalculationResult;

      const d1 = normalizeEngineChart(raw.rasiChartD1 as unknown as Record<string, string[]>);
      const d9 = raw.navamsaChartD9
        ? normalizeEngineChart(raw.navamsaChartD9 as unknown as Record<string, string[]>)
        : null;

      const normalizedResult: JathagamCalculationResult = {
        ...raw,
        rasiChartD1: d1,
        navamsaChartD9: d9,
      };

      const activeMdIdx = normalizedResult.vimshottariDasha.mahadashaTimeline.findIndex(
        (m) => m.lordCode === normalizedResult.vimshottariDasha.activeOnDate.mahadasha.lordCode
      );
      setExpandedMdIndex(activeMdIdx >= 0 ? activeMdIdx : 0);

      updateBiodataDraft((prev) => ({
        ...prev,
        generatedJathagam: normalizedResult,
        rasiChart: d1,
        navamsaChart: d9 ?? EMPTY_CHART,
        horoscope: {
          ...prev.horoscope,
          rasi: `${normalizedResult.moonRasi.rasi.ta} (${normalizedResult.moonRasi.rasi.en})`,
          nakshatra: `${normalizedResult.moonRasi.nakshatra.ta} (${normalizedResult.moonRasi.nakshatra.en})`,
          pada:
            lang === 'ta'
              ? `${normalizedResult.moonRasi.pada}-ம் பாதம் (Pada ${normalizedResult.moonRasi.pada})`
              : `Pada ${normalizedResult.moonRasi.pada} (${normalizedResult.moonRasi.pada}-ம் பாதம்)`,
          lagnam: normalizedResult.lagna
            ? `${normalizedResult.lagna.rasi.ta} (${normalizedResult.lagna.rasi.en})`
            : lang === 'ta'
              ? 'பிறந்த நேரம் தெரியாததால் கணிக்கப்படவில்லை'
              : 'Not computed (birth time unknown)',
        },
      }));

      showToast(
        lang === 'ta'
          ? 'ஜாதகம் வெற்றிகரமாக கணிக்கப்பட்டு பயோடேட்டா PDF-ல் நிரப்பப்பட்டது!'
          : 'Jathagam calculated via Thirukanitham DE440s engine and populated into Biodata PDF!'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isNetErr = msg === 'OFFLINE' || /failed to fetch|networkerror|abort/i.test(msg);
      setGenError(
        isNetErr
          ? lang === 'ta'
            ? 'புதிய ஜாதகம் கணிக்க இணைய இணைப்பு (Internet) தேவை. இணைப்பை இயக்கி மீண்டும் முயற்சிக்கவும்.'
            : 'Internet connection is required to calculate a new live Jathagam. Please reconnect and try again.'
          : msg || 'Unable to calculate Jathagam right now. Please verify inputs and try again.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadRealPdf = async (mode: 'download' | 'share' = 'download') => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const res = await downloadOnePageBiodataPdf({
        personName: biodataDraft.personal.name || 'Vaishyu_Biodata',
        mode,
      });
      showToast(
        res.method === 'android_native'
          ? lang === 'ta'
            ? `1-பக்க A4 PDF சேமிக்கப்பட்டது: Downloads/VaishyuCalendar/${res.fileName}`
            : `1-Page A4 PDF saved to Downloads/VaishyuCalendar/${res.fileName}`
          : lang === 'ta'
            ? `1-பக்க A4 PDF பதிவிறக்கம் செய்யப்பட்டது: ${res.fileName}`
            : `1-Page A4 PDF downloaded: ${res.fileName}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF export failed';
      showToast(
        lang === 'ta'
          ? `PDF பதிவிறக்கத்தில் சிக்கல்: ${msg}`
          : `Unable to export PDF: ${msg}`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleOpenDetailedHoroscopePdf = () => {
    if (!jathagam) {
      showToast(lang === 'ta' ? 'முதலில் படி 5-ல் ஜாதகம் கணிக்கவும்.' : 'Please generate Jathagam in Step 5 first.');
      return;
    }
    const retroSet = new Set<string>(retrogradePlanets);
    const l = chartLabelLang;
    const d1Html = buildSouthIndianSvgHtml(l === 'ta' ? 'ராசி (D1)' : 'Rasi Chart (D1)', jathagam.rasiChartD1, l, retroSet);
    const d9Html = jathagam.navamsaChartD9
      ? buildSouthIndianSvgHtml(l === 'ta' ? 'நவாம்சம் (D9)' : 'Navamsa Chart (D9)', jathagam.navamsaChartD9, l, retroSet)
      : `<div style="border:1px dashed #B45309;background:#FFFBEB;padding:16px;font-size:12px;color:#92400E;">${escapeHtml(jathagam.accuracyWarning?.[l] ?? 'Navamsa withheld (birth time unknown)')}</div>`;

    const planetRows = jathagam.planetaryPositions
      .map(
        (p) =>
          `<tr>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;font-weight:700;">${escapeHtml(p.planet[l])}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;">${escapeHtml(p.rasi[l])}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;font-variant-numeric:tabular-nums;">${escapeHtml(p.degreeInRasiDms)}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;">${escapeHtml(p.nakshatra[l])}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;text-align:center;">${p.pada}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;">${escapeHtml(p.navamsaRasi[l])}</td>
            <td style="padding:5px 8px;border:1px solid #E6DEC8;text-align:center;">${
              p.isRetrograde && !['LG', 'SU', 'MO', 'RA', 'KE'].includes(p.planetCode)
                ? l === 'ta' ? 'வக்ரம்' : 'Retro'
                : '—'
            }</td>
          </tr>`
      )
      .join('');

    const dashaHtml = jathagam.vimshottariDasha.mahadashaTimeline
      .map(
        (md) => `
        <div style="margin-bottom:10px;border:1px solid #DED6C1;border-radius:8px;overflow:hidden;page-break-inside:avoid;">
          <div style="background:#0F3D2E;color:#FBF3DC;padding:5px 10px;font-weight:700;font-size:12px;display:flex;justify-content:space-between;">
            <span>${escapeHtml(md.lord[l])} ${l === 'ta' ? 'மகாதிசை' : 'Mahadasha'} (${md.fullYears} ${l === 'ta' ? 'ஆண்டுகள்' : 'yrs'})</span>
            <span>${formatDashaDate(md.startDate)} → ${formatDashaDate(md.endDate)}</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            <thead><tr style="background:#FDFBF4;"><th style="padding:4px 8px;border-bottom:1px solid #E6DEC8;text-align:left;">${l === 'ta' ? 'புக்தி (Antardasha)' : 'Bhukti / Antardasha'}</th><th style="padding:4px 8px;border-bottom:1px solid #E6DEC8;text-align:left;">${l === 'ta' ? 'தொடக்கம்' : 'Start'}</th><th style="padding:4px 8px;border-bottom:1px solid #E6DEC8;text-align:left;">${l === 'ta' ? 'முடிவு' : 'End'}</th></tr></thead>
            <tbody>
              ${md.bhuktis
                .map(
                  (b) =>
                    `<tr><td style="padding:3px 8px;border-bottom:1px solid #F3EFE2;font-weight:600;">${escapeHtml(b.lord[l])}</td><td style="padding:3px 8px;border-bottom:1px solid #F3EFE2;">${formatDashaDate(b.startDate)}</td><td style="padding:3px 8px;border-bottom:1px solid #F3EFE2;">${formatDashaDate(b.endDate)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      )
      .join('');

    const docHtml = `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><title>${escapeHtml(biodataDraft.personal.name)} - Detailed Horoscope PDF</title>
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: 'Noto Sans Tamil', system-ui, sans-serif; color: #15241E; margin: 0; padding: 14px; background: #fff; }
      h1, h2 { margin: 0; font-family: 'Noto Serif Tamil', Georgia, serif; }
      .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
      .print-btn { background: #0F3D2E; color: #FBF3DC; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
      @media print { .no-print { display: none !important; } body { padding: 0; } }
    </style></head><body>
    <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid #E6DEC8;">
      <span style="font-size:12px;color:#5C665E;">Vaishyu Tamil Calendar — Detailed Horoscope &amp; Full Vimshottari Dasha/Bhukti Schedule</span>
      <button class="print-btn" onclick="window.print()">${l === 'ta' ? 'PDF அச்சிடு / சேமி' : 'Print / Save Detailed PDF'}</button>
    </div>
    <div style="background:${escapeHtml(biodataTemplate.headerBgHex)};color:${escapeHtml(biodataTemplate.headerTextHex)};padding:12px 16px;border-bottom:4px solid #C59B27;border-radius:10px 10px 0 0;">
      <div style="font-size:10px;opacity:0.85;text-transform:uppercase;">${escapeHtml(biodataTemplate.companyName)} · Thirukanitham (${escapeHtml(jathagam.ayanamsaType)} ${escapeHtml(jathagam.ayanamsaDms)})</div>
      <h1 style="font-size:18px;margin-top:2px;">${escapeHtml(biodataDraft.personal.name)} — ${l === 'ta' ? 'விரிவான ஜாதக & தசா புக்தி அறிக்கை' : 'Detailed Horoscope & Vimshottari Dasha Report'}</h1>
    </div>
    <div style="border:1.5px solid #0F3D2E;border-top:none;padding:12px 14px;border-radius:0 0 10px 10px;margin-bottom:14px;font-size:12px;">
      <div class="grid2">
        <div><b>${l === 'ta' ? 'பிறந்த தேதி:' : 'Date of Birth:'}</b> ${escapeHtml(jathagam.birthInput.birthDate)} ${jathagam.tamilBirthDate?.tamilDateLabel ? `(${escapeHtml(jathagam.tamilBirthDate.tamilDateLabel[l])})` : ''}</div>
        <div><b>${l === 'ta' ? 'பிறந்த நேரம்:' : 'Birth Time:'}</b> ${escapeHtml(jathagam.birthInput.birthTime ?? (l === 'ta' ? 'தெரியாது' : 'Unknown'))} (${escapeHtml(jathagam.birthTimeAccuracy)})</div>
        <div><b>${l === 'ta' ? 'பிறந்த ஊர்:' : 'Place of Birth:'}</b> ${escapeHtml(jathagam.birthInput.birthPlaceName || biodataDraft.personal.birthPlace)} (${jathagam.birthInput.latitude.toFixed(4)}°, ${jathagam.birthInput.longitude.toFixed(4)}°, ${escapeHtml(jathagam.birthInput.timezone)})</div>
        <div><b>${l === 'ta' ? 'லக்னம் / ராசி / நட்சத்திரம்:' : 'Lagna / Rasi / Star:'}</b> ${escapeHtml(jathagam.lagna ? jathagam.lagna.rasi[l] : '—')} · ${escapeHtml(jathagam.moonRasi.rasi[l])} · ${escapeHtml(jathagam.moonRasi.nakshatra[l])} (${jathagam.moonRasi.pada})</div>
      </div>
      ${jathagam.accuracyWarning ? `<div style="margin-top:8px;padding:8px;border:1px solid #D97706;background:#FFFBEB;color:#92400E;border-radius:6px;font-size:11px;">${escapeHtml(jathagam.accuracyWarning[l])}</div>` : ''}
    </div>
    <div class="grid2" style="margin-bottom:14px;">${d1Html}${d9Html}</div>
    <h2 style="font-size:14px;color:#0F3D2E;margin-bottom:6px;">${l === 'ta' ? 'கிரக நிலை விவரங்கள் (Planetary Positions)' : 'Planetary Positions (Sidereal Lahiri)'}</h2>
    <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:14px;">
      <thead><tr style="background:#0F3D2E;color:#FBF3DC;">
        <th style="padding:5px 8px;text-align:left;">${l === 'ta' ? 'கிரகம்' : 'Planet'}</th>
        <th style="padding:5px 8px;text-align:left;">${l === 'ta' ? 'ராசி' : 'Rasi'}</th>
        <th style="padding:5px 8px;text-align:left;">${l === 'ta' ? 'பாகை' : 'Degree'}</th>
        <th style="padding:5px 8px;text-align:left;">${l === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}</th>
        <th style="padding:5px 8px;">${l === 'ta' ? 'பாதம்' : 'Pada'}</th>
        <th style="padding:5px 8px;text-align:left;">${l === 'ta' ? 'நவாம்சம்' : 'D9'}</th>
        <th style="padding:5px 8px;">${l === 'ta' ? 'வக்ரம்' : 'Retro'}</th>
      </tr></thead>
      <tbody>${planetRows}</tbody>
    </table>
    <h2 style="font-size:14px;color:#0F3D2E;margin-bottom:4px;">${l === 'ta' ? 'விம்ஷோத்தரி தசா புக்தி அட்டவணை' : 'Complete Vimshottari Dasha & Bhukti Schedule'}</h2>
    <div style="font-size:12px;margin-bottom:10px;padding:8px;background:#FDFBF4;border:1px solid #C59B27;border-radius:6px;">
      <div><b>${escapeHtml(l === 'ta' ? jathagam.vimshottariDasha.birthDashaBalance.labelTa : jathagam.vimshottariDasha.birthDashaBalance.labelEn)}</b></div>
      <div style="margin-top:3px;"><b>${l === 'ta' ? 'நடப்பு திசை / புக்தி:' : 'Current Running Dasha / Bhukti:'}</b> ${escapeHtml(jathagam.vimshottariDasha.activeOnDate.mahadasha.lord[l])} / ${escapeHtml(jathagam.vimshottariDasha.activeOnDate.bhukti.lord[l])} (${formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.startDate)} → ${formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.endDate)})</div>
    </div>
    ${dashaHtml}
    </body></html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(docHtml);
      win.document.close();
    } else {
      const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `detailed_horoscope_${jathagam.birthInput.birthDate}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  };

  const inputCls =
    'h-11 w-full rounded-xl border border-[#EAE3D2] bg-white px-3 text-sm text-[#15241E] outline-none focus:border-[#0F3D2E]';
  const labelCls = 'mb-1 block text-xs font-bold text-[#0F3D2E]';

  return (
    <div className="space-y-4">
      <MobilePageHeader
        title={lang === 'ta' ? 'திருமண சுயவிவரம் (Biodata PDF)' : 'Matrimonial Biodata Studio'}
        subtitle={
          lang === 'ta'
            ? `₹${biodataTemplate.priceInr} மட்டும் · தானியங்கி ஜாதகம் & 1-பக்க PDF`
            : `Only ₹${biodataTemplate.priceInr} · Auto Jathagam & 1-Page Bilingual PDF`
        }
        rightAction={
          <PillBadge tone={isPaid ? 'green' : 'gold'}>
            {isPaid ? `PAID ₹${biodataTemplate.priceInr}` : `₹${biodataTemplate.priceInr} / PDF`}
          </PillBadge>
        }
      />

      {/* Native Step Progress Bar */}
      <MithraCard className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-serif font-bold text-[#0F3D2E]">
            {lang === 'ta' ? STEPS[step - 1].ta : STEPS[step - 1].en}
          </span>
          <PillBadge tone="gold">
            {lang === 'ta' ? `படி ${step} / ${STEPS.length}` : `Step ${step} / ${STEPS.length}`}
          </PillBadge>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE9DA]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0F3D2E] to-[#C59B27] transition-all duration-200"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pt-0.5">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                step === s.id
                  ? 'bg-[#0F3D2E] text-[#FBF5E4]'
                  : s.id < step
                    ? 'bg-[#EAF3EE] text-[#0F3D2E]'
                    : 'bg-[#FAF7F0] text-[#55645C]'
              }`}
            >
              {lang === 'ta' ? s.ta : s.en}
            </button>
          ))}
        </div>
      </MithraCard>

      {/* STEP 1: Language, Bride/Groom & Photo */}
      {step === 1 && (
        <MithraCard className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={labelCls}>
                {lang === 'ta' ? 'PDF மொழியைத் தேர்ந்தெடுக்கவும்' : 'Select Biodata PDF Language'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['ta', 'en'] as Language[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => updateBiodataDraft((p) => ({ ...p, language: l }))}
                    className={`rounded-xl border p-3 text-sm font-bold transition ${
                      biodataDraft.language === l
                        ? 'border-[#0F3D2E] bg-[#E6F2ED] text-[#0F3D2E]'
                        : 'border-[#E6DEC8] bg-white text-[#5C665E]'
                    }`}
                  >
                    {l === 'ta' ? 'தமிழ் (Tamil PDF)' : 'English PDF'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelCls}>{lang === 'ta' ? 'மணமகள் / மணமகன்' : 'Select Bride or Groom'}</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['bride', { ta: 'மணமகள் (Bride)', en: 'Bride (Female)' }, 'Female'],
                    ['groom', { ta: 'மணமகன் (Groom)', en: 'Groom (Male)' }, 'Male'],
                  ] as const
                ).map(([key, lbl, gender]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      updateBiodataDraft((p) => ({
                        ...p,
                        profileFor: key,
                        personal: { ...p.personal, gender },
                      }))
                    }
                    className={`rounded-xl border p-3 text-sm font-bold transition ${
                      biodataDraft.profileFor === key
                        ? 'border-[#0F3D2E] bg-[#E6F2ED] text-[#0F3D2E]'
                        : 'border-[#E6DEC8] bg-white text-[#5C665E]'
                    }`}
                  >
                    {lang === 'ta' ? lbl.ta : lbl.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-dashed border-[#C59B27] bg-[#FDFBF4] p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#C59B27] bg-white">
                {biodataDraft.photoDataUrl ? (
                  <img src={biodataDraft.photoDataUrl} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <UserCircle2 className="h-12 w-12 text-[#C59B27]/70" />
                )}
              </div>
              <div className="space-y-2">
                <div className="text-sm font-bold text-[#0F3D2E]">
                  {lang === 'ta' ? 'சுயவிவரப் புகைப்படம் (PDF மேல் வலது பக்கம்)' : 'Profile Photo (Displayed Top-Right on 1-Page PDF)'}
                </div>
                <p className="text-xs text-[#5C665E]">
                  {lang === 'ta' ? 'JPG/PNG படம் (அதிகபட்சம் 4 MB).' : 'JPG/PNG portrait up to 4 MB.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 py-2 text-xs font-bold text-[#FBF3DC] hover:bg-[#16533F]">
                    <Upload className="h-3.5 w-3.5" />
                    {lang === 'ta' ? 'புகைப்படம் பதிவேற்று' : 'Upload Photo'}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  {biodataDraft.photoDataUrl && (
                    <MithraButton
                      variant="outline"
                      size="sm"
                      onClick={() => updateBiodataDraft((p) => ({ ...p, photoDataUrl: undefined }))}
                    >
                      {lang === 'ta' ? 'நீக்கு' : 'Remove'}
                    </MithraButton>
                  )}
                </div>
              </div>
            </div>
          </div>
        </MithraCard>
      )}

      {/* STEP 2: Personal Details + Mandatory Birth Date, Exact Time & Birthplace Resolver */}
      {step === 2 && (
        <MithraCard className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'தனிப்பட்ட & பிறப்பு விவரங்கள் (Personal & Birth Details)' : 'Personal & Birth Details'}
            </h3>
            <span className="text-[11px] text-[#5C665E]">
              {lang === 'ta' ? 'தானியங்கி ஜாதகத்திற்கு பிறந்த தேதி, நேரம் & ஊர் அவசியம்' : 'Birth Date, Time & Place power automatic Jathagam calculation'}
            </span>
          </div>

          {/* Dedicated Astronomical Birth Inputs Box */}
          <div className="rounded-2xl border-2 border-[#C59B27]/60 bg-[#FFFDF7] p-4 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F3D2E]">
              <Compass className="h-4 w-4 text-[#C59B27]" />
              {lang === 'ta' ? 'ஜாதக கணிப்பிற்கான பிறப்பு விவரங்கள் (கட்டாயம்)' : 'Mandatory Birth Inputs for Automatic Jathagam'}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={labelCls}>
                  <Calendar className="mr-1 inline h-3.5 w-3.5 text-[#C59B27]" />
                  {lang === 'ta' ? 'பிறந்த தேதி *' : 'Date of Birth *'}
                </label>
                <input
                  type="date"
                  required
                  min="1850-01-01"
                  max="2149-12-31"
                  value={biodataDraft.personal.dob}
                  onChange={(e) => setPersonal('dob', e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  <Clock className="mr-1 inline h-3.5 w-3.5 text-[#C59B27]" />
                  {lang === 'ta' ? 'பிறந்த நேரம் (24-மணி) *' : 'Exact Time of Birth *'}
                </label>
                <input
                  type="time"
                  disabled={birthTimeAccuracy === 'UNKNOWN'}
                  value={birthTimeAccuracy === 'UNKNOWN' ? '' : normalizedBirthTime}
                  onChange={(e) => setPersonal('birthTime', e.target.value)}
                  className={`${inputCls} ${birthTimeAccuracy === 'UNKNOWN' ? 'bg-[#F3EFE2] text-[#7A6F58]' : ''}`}
                />
              </div>

              <div>
                <label className={labelCls}>
                  {lang === 'ta' ? 'பிறந்த நேர துல்லியம்' : 'Birth Time Accuracy'}
                </label>
                <select
                  value={birthTimeAccuracy}
                  onChange={(e) => handleAccuracyChange(e.target.value as BirthTimeAccuracy)}
                  className={inputCls}
                >
                  <option value="EXACT">{lang === 'ta' ? 'துல்லியமான நேரம் (Exact)' : 'Exact Time (Full D1 & D9)'}</option>
                  <option value="APPROXIMATE">{lang === 'ta' ? 'தோராயமான நேரம் (Approximate)' : 'Approximate Time (Warning)'}</option>
                  <option value="UNKNOWN">{lang === 'ta' ? 'பிறந்த நேரம் தெரியாது (Unknown)' : 'Birth Time Unknown (No Lagna/D9)'}</option>
                </select>
              </div>
            </div>

            {birthTimeAccuracy !== 'EXACT' && (
              <div className="flex items-start gap-2 rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] p-2.5 text-xs text-[#92400E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                <span>
                  {birthTimeAccuracy === 'UNKNOWN'
                    ? lang === 'ta'
                      ? 'பிறந்த நேரம் தெரியாது எனத் தேர்ந்தெடுக்கப்பட்டுள்ளது. தவறான துல்லியத்தைத் தவிர்க்க லக்னம் மற்றும் நவாம்சம் (D9) கட்டங்கள் கணிக்கப்படாது.'
                      : 'Birth time is marked Unknown. To avoid falsely precise results, Lagna and Navamsa (D9) will NOT be generated.'
                    : lang === 'ta'
                      ? 'தோராயமான நேரம் என்பதால் லக்னம் மற்றும் நவாம்ச கட்டங்களில் மாற்றம் இருக்கலாம்.'
                      : 'Approximate birth time selected: Lagna (~2h) and Navamsa D9 (~13m) may vary.'}
                </span>
              </div>
            )}

            <BirthplacePicker lang={lang} value={birthPlaceDetails} onChange={handleBirthPlaceChange} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['name', { ta: 'முழுப் பெயர் *', en: 'Full Name *' }],
                ['age', { ta: 'வயது', en: 'Age' }],
                ['height', { ta: 'உயரம்', en: 'Height' }],
                ['weight', { ta: 'எடை', en: 'Weight' }],
                ['maritalStatus', { ta: 'திருமண நிலை', en: 'Marital Status' }],
                ['physicalFitness', { ta: 'உடல் ஆரோக்கியம்', en: 'Physical Fitness' }],
                ['religion', { ta: 'மதம்', en: 'Religion' }],
                ['caste', { ta: 'சாதி / வகுப்பு', en: 'Caste' }],
                ['subCaste', { ta: 'உட்பிரிவு / கூட்டம்', en: 'Sub-caste / Kootam' }],
                ['motherTongue', { ta: 'தாய்மொழி', en: 'Mother Tongue' }],
                ['nationality', { ta: 'தேசியம்', en: 'Nationality' }],
                ['currentLocation', { ta: 'தற்போதைய வசிப்பிடம்', en: 'Current Location' }],
                ['displayContactPhone', { ta: 'PDF-ல் காட்ட வேண்டிய எண் (விருப்பம்)', en: 'Optional Display Contact (Opt-in Only)' }],
              ] as [keyof typeof biodataDraft.personal, { ta: string; en: string }][]
            )
              .filter(([key]) => isFieldVisible(key))
              .map(([key, lbl]) => (
                <div key={key}>
                  <label className={labelCls}>
                    {lang === 'ta' ? lbl.ta.replace(/\s*\*$/, '') : lbl.en.replace(/\s*\*$/, '')}
                    {isFieldMandatory(key) ? ' *' : ''}
                  </label>
                  <input
                    required={isFieldMandatory(key)}
                    value={biodataDraft.personal[key] ?? ''}
                    onChange={(e) => setPersonal(key, e.target.value)}
                    className={inputCls}
                  />
                </div>
              ))}
          </div>
        </MithraCard>
      )}

      {/* STEP 3: Horoscope & Ancestral Details (Rasi/Star/Pada/Lagna auto-populated from Step 5 Engine) */}
      {step === 3 && (
        <MithraCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'ஜாதக & குலதெய்வ விவரங்கள்' : 'Horoscope & Family Deity Details'}
            </h3>
            <MithraButton size="sm" variant="gold" onClick={() => setStep(5)}>
              <Sparkles className="h-3.5 w-3.5" />
              {jathagam
                ? lang === 'ta' ? 'கணித்த ஜாதகம் பார்க்க (படி 5)' : 'View Generated Jathagam (Step 5)'
                : lang === 'ta' ? 'தானியங்கி ஜாதகம் கணிக்க (படி 5)' : 'Generate Jathagam Automatically (Step 5)'}
            </MithraButton>
          </div>

          {jathagam && (
            <div className="rounded-xl border border-[#15803D]/35 bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#166534]">
              <b>{lang === 'ta' ? 'தானியங்கி கணிப்பு நிரப்பப்பட்டது:' : 'Auto-populated from Thirukanitham Engine:'}</b>{' '}
              {jathagam.moonRasi.rasi[lang]} · {jathagam.moonRasi.nakshatra[lang]} ({jathagam.moonRasi.pada})
              {jathagam.lagna ? ` · ${lang === 'ta' ? 'லக்னம்' : 'Lagna'}: ${jathagam.lagna.rasi[lang]}` : ''}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['rasi', { ta: 'ராசி (தானியங்கி)', en: 'Rasi (Auto-calculated)' }],
                ['nakshatra', { ta: 'நட்சத்திரம் (தானியங்கி)', en: 'Nakshatra (Auto-calculated)' }],
                ['pada', { ta: 'பாதம் (தானியங்கி)', en: 'Pada (Auto-calculated)' }],
                ['lagnam', { ta: 'லக்னம் (தானியங்கி)', en: 'Lagnam (Auto-calculated)' }],
                ['gothram', { ta: 'கோத்திரம்', en: 'Gothram' }],
                ['kuladeivam', { ta: 'குலதெய்வம்', en: 'Kuladeivam' }],
                ['rahuKetuDosham', { ta: 'ராகு / கேது தோஷம்', en: 'Rahu / Ketu Dosham' }],
                ['saniDosham', { ta: 'சனி தோஷம்', en: 'Sani Dosham' }],
              ] as [keyof typeof biodataDraft.horoscope, { ta: string; en: string }][]
            )
              .filter(([key]) => isFieldVisible(key))
              .map(([key, lbl]) => (
                <div key={key}>
                  <label className={labelCls}>
                    {lang === 'ta' ? lbl.ta : lbl.en}
                    {isFieldMandatory(key) ? ' *' : ''}
                  </label>
                  <input
                    required={isFieldMandatory(key)}
                    value={biodataDraft.horoscope[key]}
                    onChange={(e) => setHoroscope(key, e.target.value)}
                    className={inputCls}
                  />
                </div>
              ))}
          </div>
          <div>
            <label className={labelCls}>
              {lang === 'ta' ? 'பிற ஜாதக குறிப்புகள் (180 எழுத்துக்களுக்குள்)' : 'Other Horoscope Notes (Max 180 chars to preserve 1-page fit)'}
            </label>
            <textarea
              rows={2}
              maxLength={180}
              value={biodataDraft.horoscope.otherNotes}
              onChange={(e) => setHoroscope('otherNotes', e.target.value)}
              className={inputCls}
            />
          </div>
        </MithraCard>
      )}

      {/* STEP 4: Education, Profession & Family */}
      {step === 4 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MithraCard className="p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'கல்வி & தொழில் (Education & Profession)' : 'Education & Profession'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ['education', { ta: 'கல்வி', en: 'Education' }],
                  ['degree', { ta: 'பட்டம் (Degree)', en: 'Degree' }],
                  ['occupation', { ta: 'பணி / தொழில்', en: 'Occupation' }],
                  ['company', { ta: 'நிறுவனம்', en: 'Company / Workplace' }],
                  ['workLocation', { ta: 'பணிபுரியும் இடம்', en: 'Work Location' }],
                  ['monthlyIncome', { ta: 'மாத வருமானம்', en: 'Monthly Income' }],
                ] as [keyof typeof biodataDraft.education, { ta: string; en: string }][]
              ).map(([key, lbl]) => (
                <div key={key}>
                  <label className={labelCls}>{lang === 'ta' ? lbl.ta : lbl.en}</label>
                  <input
                    value={biodataDraft.education[key]}
                    onChange={(e) => setEducation(key, e.target.value)}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </MithraCard>

          <MithraCard className="p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-[#0F3D2E]">
              {lang === 'ta' ? 'குடும்ப விவரங்கள் (Family Details)' : 'Family Details'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ['fatherName', { ta: 'தந்தை பெயர்', en: "Father's Name" }],
                  ['fatherOccupation', { ta: 'தந்தை தொழில்', en: "Father's Occupation" }],
                  ['motherName', { ta: 'தாய் பெயர்', en: "Mother's Name" }],
                  ['motherOccupation', { ta: 'தாய் தொழில்', en: "Mother's Occupation" }],
                  ['siblings', { ta: 'உடன்பிறப்புகள்', en: 'Siblings' }],
                  ['familyStatus', { ta: 'குடும்ப நிலை', en: 'Family Status' }],
                  ['familyType', { ta: 'குடும்ப வகை', en: 'Family Type' }],
                  ['familyLocation', { ta: 'குடும்ப ஊர்', en: 'Family Location' }],
                ] as [keyof typeof biodataDraft.family, { ta: string; en: string }][]
              ).map(([key, lbl]) => (
                <div key={key}>
                  <label className={labelCls}>{lang === 'ta' ? lbl.ta : lbl.en}</label>
                  <input
                    value={biodataDraft.family[key]}
                    onChange={(e) => setFamily(key, e.target.value)}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </MithraCard>
        </div>
      )}

      {/* ==================================================================
          STEP 5: AUTOMATIC JATHAGAM GENERATION (D1, D9, Planets & Dasha/Bhukti)
          Replaces manual chart cell editing — 100% self-owned DE440s engine!
         ================================================================== */}
      {step === 5 && (
        <div className="space-y-4">
          {!horoscopeCfg.autoJathagamEnabled ? (
            <MithraCard className="border-[#D97706]/50 bg-[#FFFBEB] p-5 text-sm text-[#92400E]">
              <AlertTriangle className="mr-2 inline h-5 w-5 text-[#D97706]" />
              {lang === 'ta'
                ? 'தானியங்கி ஜாதக கணிப்பு தற்போது நிர்வாகியால் தற்காலிகமாக நிறுத்தி வைக்கப்பட்டுள்ளது.'
                : 'Automatic Jathagam generation is currently disabled by Admin settings.'}
            </MithraCard>
          ) : (
            <>
              {/* Editable Birth Input Verification + Generate Jathagam Trigger */}
              <MithraCard className="border-2 border-[#C59B27] bg-[#FFFDF7] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-extrabold text-[#0F3D2E] flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#C59B27]" />
                      {lang === 'ta'
                        ? 'தானியங்கி ஜாதகம் கணிப்பு (திருக்கணிதம் · Lahiri DE440s)'
                        : 'Automatic Jathagam Generator (Thirukanitham · Lahiri DE440s)'}
                    </h3>
                    <p className="text-xs text-[#5C665E]">
                      {lang === 'ta'
                        ? 'பிறந்த தேதி, நேரம் மற்றும் ஊரை உறுதிப்படுத்தி "ஜாதகம் கணிக்க" அழுத்தவும் — ராசி (D1), நவாம்சம் (D9), கிரக நிலை மற்றும் தசா புக்தி தானாக கணிக்கப்படும்.'
                        : 'Confirm Date, Time, and Place of Birth below and click Generate Jathagam — D1 Rasi, D9 Navamsa, Planetary Table & Vimshottari Dasha/Bhukti will populate automatically.'}
                    </p>
                  </div>
                  <PillBadge tone="green">Skyfield + NASA JPL DE440s</PillBadge>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelCls}>{lang === 'ta' ? 'பிறந்த தேதி *' : 'Date of Birth *'}</label>
                    <input
                      type="date"
                      min="1850-01-01"
                      max="2149-12-31"
                      value={biodataDraft.personal.dob}
                      onChange={(e) => setPersonal('dob', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{lang === 'ta' ? 'பிறந்த நேரம் *' : 'Exact Birth Time *'}</label>
                    <input
                      type="time"
                      disabled={birthTimeAccuracy === 'UNKNOWN'}
                      value={birthTimeAccuracy === 'UNKNOWN' ? '' : normalizedBirthTime}
                      onChange={(e) => setPersonal('birthTime', e.target.value)}
                      className={`${inputCls} ${birthTimeAccuracy === 'UNKNOWN' ? 'bg-[#F3EFE2] text-[#7A6F58]' : ''}`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{lang === 'ta' ? 'பிறந்த நேர துல்லியம்' : 'Time Accuracy'}</label>
                    <select
                      value={birthTimeAccuracy}
                      onChange={(e) => handleAccuracyChange(e.target.value as BirthTimeAccuracy)}
                      className={inputCls}
                    >
                      <option value="EXACT">{lang === 'ta' ? 'துல்லியமான நேரம் (Exact)' : 'Exact Time'}</option>
                      <option value="APPROXIMATE">{lang === 'ta' ? 'தோராயமான நேரம் (Approx)' : 'Approximate Time'}</option>
                      <option value="UNKNOWN">{lang === 'ta' ? 'நேரம் தெரியாது (Unknown)' : 'Unknown Birth Time'}</option>
                    </select>
                  </div>
                </div>

                <BirthplacePicker lang={lang} value={birthPlaceDetails} onChange={handleBirthPlaceChange} />

                {genError && (
                  <div className="rounded-xl border border-[#B91C1C]/40 bg-[#FFF5F5] p-3 text-xs font-semibold text-[#991B1B]">
                    <AlertTriangle className="mr-1.5 inline h-4 w-4" />
                    {genError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <MithraButton
                    variant="gold"
                    size="lg"
                    disabled={generating}
                    onClick={() => void handleGenerateJathagam()}
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {generating
                      ? lang === 'ta' ? 'ஜாதகம் கணிக்கப்படுகிறது...' : 'Calculating Jathagam…'
                      : jathagam
                        ? lang === 'ta' ? 'ஜாதகத்தை மீண்டும் கணிக்க (Recalculate)' : 'Recalculate Jathagam'
                        : lang === 'ta' ? 'ஜாதகம் கணிக்க (Generate Jathagam)' : 'Generate Jathagam'}
                  </MithraButton>

                  {jathagam && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
                      <CheckCircle2 className="h-4 w-4" />
                      {lang === 'ta'
                        ? 'பயோடேட்டா PDF-ல் தானியங்கியாக இணைக்கப்பட்டது'
                        : 'Automatically populated into Biodata PDF'}
                    </span>
                  )}
                </div>
              </MithraCard>

              {/* GENERATED HOROSCOPE PREVIEW */}
              {jathagam && (
                <div className="space-y-4">
                  {/* Birth Time Accuracy Warning Banner (if APPROXIMATE or UNKNOWN) */}
                  {jathagam.accuracyWarning && (
                    <MithraCard className="border-2 border-[#D97706]/60 bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
                        <div className="space-y-1">
                          <div className="font-bold">
                            {lang === 'ta' ? 'பிறந்த நேர துல்லிய எச்சரிக்கை' : 'Birth Time Accuracy Notice'}
                          </div>
                          <p>{jathagam.accuracyWarning[lang]}</p>
                        </div>
                      </div>
                    </MithraCard>
                  )}

                  {/* A. Birth Details & Astrological Header Summary */}
                  <MithraCard className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] pb-2">
                      <h4 className="font-serif text-sm font-extrabold text-[#0F3D2E]">
                        {lang === 'ta' ? 'பிறப்பு & ஜாதக சுருக்கம் (Birth Details)' : 'Calculated Birth & Horoscope Summary'}
                      </h4>
                      <span className="text-[11px] font-semibold text-[#7A5B0B]">
                        {jathagam.calculationMethod} · {jathagam.ayanamsaType} ({jathagam.ayanamsaDms})
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                      <div className="rounded-xl bg-[#FDFBF4] p-2.5 border border-[#E6DEC8]">
                        <div className="text-[10.5px] text-[#6B726C]">{lang === 'ta' ? 'தமிழ் பிறந்த தேதி' : 'Tamil Birth Date'}</div>
                        <div className="mt-0.5 font-bold text-[#0F3D2E]">
                          {jathagam.tamilBirthDate?.tamilDateLabel
                            ? jathagam.tamilBirthDate.tamilDateLabel[lang]
                            : jathagam.birthInput.birthDate}
                        </div>
                        {jathagam.tamilBirthDate?.tamilYear && (
                          <div className="text-[10px] text-[#7A5B0B]">
                            {jathagam.tamilBirthDate.tamilYear[lang]} · {jathagam.tamilBirthDate.weekday?.[lang]}
                          </div>
                        )}
                      </div>
                      <div className="rounded-xl bg-[#FDFBF4] p-2.5 border border-[#E6DEC8]">
                        <div className="text-[10.5px] text-[#6B726C]">{lang === 'ta' ? 'ஜன்ம ராசி' : 'Janma Rasi'}</div>
                        <div className="mt-0.5 font-bold text-[#0F3D2E]">{jathagam.moonRasi.rasi[lang]}</div>
                        <div className="text-[10px] text-[#5C665E]">{jathagam.moonRasi.rasi.en}</div>
                      </div>
                      <div className="rounded-xl bg-[#FDFBF4] p-2.5 border border-[#E6DEC8]">
                        <div className="text-[10.5px] text-[#6B726C]">{lang === 'ta' ? 'ஜன்ம நட்சத்திரம் & பாதம்' : 'Janma Nakshatra & Pada'}</div>
                        <div className="mt-0.5 font-bold text-[#0F3D2E]">
                          {jathagam.moonRasi.nakshatra[lang]} ({jathagam.moonRasi.pada})
                        </div>
                        <div className="text-[10px] text-[#5C665E]">
                          {jathagam.moonRasi.nakshatra.en} · Pada {jathagam.moonRasi.pada}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FDFBF4] p-2.5 border border-[#E6DEC8]">
                        <div className="text-[10.5px] text-[#6B726C]">{lang === 'ta' ? 'லக்னம் (Ascendant)' : 'Lagna (Ascendant)'}</div>
                        <div className="mt-0.5 font-bold text-[#0F3D2E]">
                          {jathagam.lagna
                            ? `${jathagam.lagna.rasi[lang]} (${jathagam.lagna.degreeInRasiDms})`
                            : lang === 'ta' ? 'கணிக்கப்படவில்லை' : 'Withheld'}
                        </div>
                        <div className="text-[10px] text-[#5C665E] truncate">
                          <MapPin className="mr-0.5 inline h-3 w-3" />
                          {jathagam.birthInput.birthPlaceName || biodataDraft.personal.birthPlace}
                        </div>
                      </div>
                    </div>
                  </MithraCard>

                  {/* B & C. South Indian D1 Rasi & D9 Navamsa Charts (Auto-Populated, Read-Only) */}
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <MithraCard className="p-4">
                      <SouthIndianChart
                        title={chartLabelLang === 'ta' ? 'ராசி' : 'Rasi Chart'}
                        subtitle={chartLabelLang === 'ta' ? 'தென்னிந்திய கட்டம் (D1)' : 'South Indian (D1)'}
                        data={jathagam.rasiChartD1}
                        lang={chartLabelLang}
                        chartStyle={horoscopeCfg.chartStyle}
                        retrogradePlanets={retrogradePlanets}
                        editable={false}
                      />
                    </MithraCard>

                    <MithraCard className="p-4">
                      {jathagam.navamsaChartD9 ? (
                        <SouthIndianChart
                          title={chartLabelLang === 'ta' ? 'நவாம்சம்' : 'Navamsa'}
                          subtitle={chartLabelLang === 'ta' ? 'நவாம்ச கட்டம் (D9)' : 'Navamsa Chart (D9)'}
                          data={jathagam.navamsaChartD9}
                          lang={chartLabelLang}
                          chartStyle={horoscopeCfg.chartStyle}
                          retrogradePlanets={retrogradePlanets}
                          editable={false}
                        />
                      ) : (
                        <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D97706]/50 bg-[#FFFBEB] p-5 text-center text-xs text-[#92400E]">
                          <AlertTriangle className="mb-2 h-7 w-7 text-[#D97706]" />
                          <div className="font-bold">
                            {lang === 'ta' ? 'நவாம்சம் (D9) கட்டம் காட்டப்படவில்லை' : 'Navamsa (D9) Chart Withheld'}
                          </div>
                          <p className="mt-1 max-w-sm">
                            {lang === 'ta'
                              ? 'துல்லியமான பிறந்த நேரம் இல்லாமல் நவாம்சம் கணிப்பது தவறான முடிவுகளைத் தரும். பிறந்த நேரத்தை உள்ளிட்டு மீண்டும் கணிக்கவும்.'
                              : 'Accurate Navamsa (D9) requires exact birth time. Enter birth time above and click Recalculate to generate D9.'}
                          </p>
                        </div>
                      )}
                    </MithraCard>
                  </div>

                  {/* D. Complete Planetary Details Table */}
                  <MithraCard className="p-4 space-y-3">
                    <h4 className="font-serif text-sm font-extrabold text-[#0F3D2E]">
                      {lang === 'ta' ? 'கிரக நிலை அட்டவணை (Planetary Positions)' : 'Planetary Position Table (Sidereal Lahiri)'}
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E6DEC8] bg-[#FDFBF4] text-[#0F3D2E]">
                          <tr>
                            <th className="p-2">{lang === 'ta' ? 'கிரகம்' : 'Planet'}</th>
                            <th className="p-2">{lang === 'ta' ? 'ராசி (D1)' : 'Rasi (D1)'}</th>
                            <th className="p-2">{lang === 'ta' ? 'பாகை' : 'Degree'}</th>
                            <th className="p-2">{lang === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}</th>
                            <th className="p-2 text-center">{lang === 'ta' ? 'பாதம்' : 'Pada'}</th>
                            <th className="p-2">{lang === 'ta' ? 'நவாம்சம் (D9)' : 'Navamsa (D9)'}</th>
                            <th className="p-2 text-center">{lang === 'ta' ? 'நிலை' : 'Motion'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0E9D6] tabular-nums">
                          {jathagam.planetaryPositions.map((p) => {
                            const showRetro =
                              p.isRetrograde && !['LG', 'SU', 'MO', 'RA', 'KE'].includes(p.planetCode);
                            return (
                              <tr key={p.planetCode}>
                                <td className="p-2 font-bold text-[#0F3D2E]">
                                  {p.planet[lang]} <span className="text-[10px] font-normal text-[#6B726C]">({p.planetCode})</span>
                                </td>
                                <td className="p-2">{p.rasi[lang]}</td>
                                <td className="p-2 font-mono text-[11px]">{p.degreeInRasiDms}</td>
                                <td className="p-2">{p.nakshatra[lang]}</td>
                                <td className="p-2 text-center font-bold">{p.pada}</td>
                                <td className="p-2">{jathagam.navamsaChartD9 ? p.navamsaRasi[lang] : '—'}</td>
                                <td className="p-2 text-center">
                                  {showRetro ? (
                                    <PillBadge tone="red">{lang === 'ta' ? 'வக்ரம் (R)' : 'Retrograde'}</PillBadge>
                                  ) : p.planetCode === 'RA' || p.planetCode === 'KE' ? (
                                    <span className="text-[10.5px] text-[#7A5B0B]">{lang === 'ta' ? 'வக்ரம்' : 'Mean/True Retro'}</span>
                                  ) : (
                                    <span className="text-[10.5px] text-[#15803D]">{lang === 'ta' ? 'நேர்' : 'Direct'}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </MithraCard>

                  {/* E. Complete Vimshottari Dasha & Bhukti Schedule */}
                  <MithraCard className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-serif text-sm font-extrabold text-[#0F3D2E]">
                        {lang === 'ta' ? 'விம்ஷோத்தரி தசா புக்தி விவரங்கள்' : 'Vimshottari Dasha & Bhukti Schedule'}
                      </h4>
                      <PillBadge tone="gold">
                        {lang === 'ta'
                          ? jathagam.vimshottariDasha.birthDashaBalance.labelTa
                          : jathagam.vimshottariDasha.birthDashaBalance.labelEn}
                      </PillBadge>
                    </div>

                    {/* Current Running Mahadasha / Bhukti Highlight */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 rounded-xl border border-[#C59B27]/60 bg-[#FFFDF6] p-3 text-xs">
                      <div>
                        <div className="text-[10.5px] font-semibold text-[#7A5B0B]">
                          {lang === 'ta' ? 'நடப்பு மகாதிசை (Current Mahadasha)' : 'Current Mahadasha'}
                        </div>
                        <div className="mt-0.5 font-serif text-sm font-extrabold text-[#0F3D2E]">
                          {jathagam.vimshottariDasha.activeOnDate.mahadasha.lord[lang]}
                        </div>
                        <div className="text-[11px] text-[#5C665E] tabular-nums">
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.mahadasha.startDate)} →{' '}
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.mahadasha.endDate)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-semibold text-[#7A5B0B]">
                          {lang === 'ta' ? 'நடப்பு புக்தி (Current Bhukti)' : 'Current Antardasha / Bhukti'}
                        </div>
                        <div className="mt-0.5 font-serif text-sm font-extrabold text-[#0F3D2E]">
                          {jathagam.vimshottariDasha.activeOnDate.bhukti.lord[lang]}
                        </div>
                        <div className="text-[11px] text-[#5C665E] tabular-nums">
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.startDate)} →{' '}
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.bhukti.endDate)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10.5px] font-semibold text-[#7A5B0B]">
                          {lang === 'ta' ? 'நடப்பு அந்தரம் (Pratyantardasha)' : 'Current Pratyantardasha'}
                        </div>
                        <div className="mt-0.5 font-serif text-sm font-extrabold text-[#0F3D2E]">
                          {jathagam.vimshottariDasha.activeOnDate.pratyantardasha.lord[lang]}
                        </div>
                        <div className="text-[11px] text-[#5C665E] tabular-nums">
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.pratyantardasha.startDate)} →{' '}
                          {formatDashaDate(jathagam.vimshottariDasha.activeOnDate.pratyantardasha.endDate)}
                        </div>
                      </div>
                    </div>

                    {/* Expandable Chronological 9-Mahadasha + Bhukti Schedule */}
                    <div className="space-y-1.5">
                      {jathagam.vimshottariDasha.mahadashaTimeline.map((md, idx) => {
                        const isCurrentMd =
                          md.lordCode === jathagam.vimshottariDasha.activeOnDate.mahadasha.lordCode;
                        const isOpen = expandedMdIndex === idx;
                        return (
                          <div
                            key={`${md.lordCode}-${md.startDate}`}
                            className={`overflow-hidden rounded-xl border text-xs ${
                              isCurrentMd ? 'border-[#0F3D2E] bg-[#F4FAF7]' : 'border-[#E6DEC8] bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setExpandedMdIndex(isOpen ? null : idx)}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#FDFBF4]"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[#0F3D2E]">
                                  {md.lord[lang]} {lang === 'ta' ? 'மகாதிசை' : 'Mahadasha'}
                                </span>
                                <span className="text-[10.5px] text-[#6B726C]">
                                  ({md.fullYears} {lang === 'ta' ? 'ஆண்டுகள்' : 'yrs'})
                                </span>
                                {isCurrentMd && (
                                  <PillBadge tone="green">{lang === 'ta' ? 'நடப்பு' : 'Current'}</PillBadge>
                                )}
                              </div>
                              <div className="flex items-center gap-2 tabular-nums text-[11px] text-[#4A564E]">
                                <span>
                                  {formatDashaDate(md.startDate)} → {formatDashaDate(md.endDate)}
                                </span>
                                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </div>
                            </button>

                            {isOpen && (
                              <div className="border-t border-[#E6DEC8] bg-white px-3 py-2">
                                <table className="w-full text-left text-[11px] tabular-nums">
                                  <thead className="text-[#6B726C]">
                                    <tr>
                                      <th className="py-1">{lang === 'ta' ? 'புக்தி (Antardasha)' : 'Bhukti'}</th>
                                      <th className="py-1">{lang === 'ta' ? 'தொடக்க தேதி' : 'Start Date'}</th>
                                      <th className="py-1">{lang === 'ta' ? 'முடிவு தேதி' : 'End Date'}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#F5F0E3]">
                                    {md.bhuktis.map((b) => {
                                      const isCurrentBhukti =
                                        isCurrentMd &&
                                        b.lordCode === jathagam.vimshottariDasha.activeOnDate.bhukti.lordCode;
                                      return (
                                        <tr
                                          key={`${md.lordCode}-${b.lordCode}-${b.startDate}`}
                                          className={isCurrentBhukti ? 'bg-[#ECFDF5] font-bold text-[#0F3D2E]' : ''}
                                        >
                                          <td className="py-1.5">
                                            {b.lord[lang]} {isCurrentBhukti ? (lang === 'ta' ? '★ நடப்பு' : '★ Running') : ''}
                                          </td>
                                          <td className="py-1.5">{formatDashaDate(b.startDate)}</td>
                                          <td className="py-1.5">{formatDashaDate(b.endDate)}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </MithraCard>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================================================================
          STEP 6: STRICT 1-PAGE BIODATA PDF PREVIEW + OPTIONAL DETAILED PDF
         ================================================================== */}
      {step === 6 && (
        <div className="space-y-4">
          {!jathagam && horoscopeCfg.autoJathagamEnabled && (
            <MithraCard className="flex flex-wrap items-center justify-between gap-3 border-[#D97706]/50 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
              <span>
                <AlertTriangle className="mr-1.5 inline h-4 w-4 text-[#D97706]" />
                {lang === 'ta'
                  ? 'தானியங்கி ஜாதகம் இன்னும் கணிக்கப்படவில்லை. படி 5-ல் பிறப்பு விவரங்களுடன் ஜாதகம் கணித்தால் கட்டங்கள் & தசா புக்தி PDF-ல் தானாக சேரும்.'
                  : 'Automatic Jathagam has not been calculated yet. Generate it in Step 5 to populate D1/D9 charts and Dasha/Bhukti.'}
              </span>
              <MithraButton size="sm" variant="gold" onClick={() => setStep(5)}>
                <Sparkles className="h-3.5 w-3.5" />
                {lang === 'ta' ? 'படி 5-ல் ஜாதகம் கணிக்க' : 'Generate in Step 5'}
              </MithraButton>
            </MithraCard>
          )}

          {/* Action Bar */}
          <MithraCard className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2 text-xs">
              {isPaid ? (
                <PillBadge tone="green">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {lang === 'ta' ? `₹${biodataTemplate.priceInr} கட்டணம் சரிபார்க்கப்பட்டது — PDF தயார்` : `₹${biodataTemplate.priceInr} Verified — 1-Page PDF Unlocked`}
                </PillBadge>
              ) : (
                <PillBadge tone="gold">
                  <Eye className="h-3.5 w-3.5" />
                  {lang === 'ta'
                    ? `இலவச முன்னோட்டம் — இறுதி PDF பெற ₹${biodataTemplate.priceInr} செலுத்தவும்`
                    : `Watermarked Preview — Pay ₹${biodataTemplate.priceInr} (Mock) to unlock clean PDF`}
                </PillBadge>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!isPaid ? (
                <MithraButton variant="gold" onClick={() => setPayModalOpen(true)}>
                  <Lock className="h-4 w-4" />
                  {lang === 'ta' ? `₹${biodataTemplate.priceInr} செலுத்தி PDF திற` : `Pay ₹${biodataTemplate.priceInr} (Mock) & Unlock PDF`}
                </MithraButton>
              ) : (
                <>
                  <MithraButton
                    variant="primary"
                    disabled={exportingPdf}
                    onClick={() => void handleDownloadRealPdf('download')}
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    {exportingPdf
                      ? lang === 'ta' ? 'PDF உருவாகிறது...' : 'Generating PDF...'
                      : lang === 'ta' ? '1-பக்க PDF பதிவிறக்கம்' : 'Download 1-Page PDF'}
                  </MithraButton>
                  <MithraButton
                    variant="outline"
                    disabled={exportingPdf}
                    onClick={() => void handleDownloadRealPdf('share')}
                  >
                    <Share2 className="h-4 w-4" />
                    {lang === 'ta' ? 'PDF பகிர்' : 'Share PDF'}
                  </MithraButton>
                  <MithraButton
                    variant="outline"
                    onClick={() => triggerBiodataPrint(biodataDraft.personal.name)}
                  >
                    <Printer className="h-4 w-4" />
                    {lang === 'ta' ? 'அச்சிடு' : 'Print'}
                  </MithraButton>
                  {jathagam && (
                    <MithraButton variant="gold" onClick={handleOpenDetailedHoroscopePdf}>
                      <FileText className="h-4 w-4" />
                      {lang === 'ta' ? 'விரிவான ஜாதக PDF' : 'Detailed Horoscope PDF'}
                    </MithraButton>
                  )}
                </>
              )}
            </div>
          </MithraCard>

          {/* STRICT ONE-PAGE ROYAL EMERALD & GOLD A4 BIODATA SHEET (EXACT A4 PROPORTIONS ON MOBILE & DESKTOP) */}
          <div className="mx-auto max-w-[820px]">
            <A4PreviewStage lang={lang}>
              <RoyalBiodataSheet
                biodataTemplate={biodataTemplate}
                biodataDraft={biodataDraft}
                jathagam={jathagam}
                horoscopeCfg={horoscopeCfg}
                pdfLang={pdfLang}
                chartLabelLang={chartLabelLang}
                birthTimeAccuracy={birthTimeAccuracy}
                normalizedBirthTime={normalizedBirthTime}
                retrogradePlanets={retrogradePlanets}
                isPaid={isPaid}
              />
            </A4PreviewStage>
          </div>
        </div>
      )}

      {/* Wizard Navigation Controls */}
      <div className="flex items-center justify-between pt-2">
        <MithraButton
          variant="outline"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          {lang === 'ta' ? '← முந்தைய படி' : '← Previous Step'}
        </MithraButton>
        {step < 6 ? (
          <MithraButton variant="primary" onClick={() => setStep((s) => Math.min(6, s + 1))}>
            {lang === 'ta' ? 'அடுத்த படி →' : 'Next Step →'}
          </MithraButton>
        ) : (
          <MithraButton
            variant="gold"
            disabled={exportingPdf}
            onClick={() => (isPaid ? void handleDownloadRealPdf('download') : setPayModalOpen(true))}
          >
            {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isPaid
              ? exportingPdf
                ? lang === 'ta' ? 'PDF உருவாகிறது...' : 'Generating PDF...'
                : lang === 'ta' ? '1-பக்க PDF பதிவிறக்கம்' : 'Download 1-Page PDF'
              : lang === 'ta' ? `₹${biodataTemplate.priceInr} செலுத்தி PDF பெறுக` : `Unlock ₹${biodataTemplate.priceInr} PDF`}
          </MithraButton>
        )}
      </div>

      {/* Mock ₹10 Biodata Payment Modal */}
      <MithraModal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={lang === 'ta' ? `திருமண பயோடேட்டா PDF — ₹${biodataTemplate.priceInr} (மாதிரி)` : `Matrimonial Biodata PDF — ₹${biodataTemplate.priceInr} (Mock)`}
        subtitle={lang === 'ta' ? 'கட்டணம் சரிபார்க்கப்பட்ட பிறகே இறுதி PDF திறக்கப்படும்' : 'Backend-verified unlock simulation — no real money charged'}
      >
        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-[#C59B27]/50 bg-[#FBF3DC]/70 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span>{lang === 'ta' ? 'சேவை:' : 'Service:'}</span>
              <span className="font-bold text-[#0F3D2E]">1-Page Matrimonial Biodata + Detailed Horoscope PDF ({pdfLang.toUpperCase()})</span>
            </div>
            <div className="flex justify-between">
              <span>{lang === 'ta' ? 'மொத்த கட்டணம்:' : 'Amount:'}</span>
              <span className="font-serif text-lg font-extrabold text-[#0F3D2E]">₹{biodataTemplate.priceInr}.00</span>
            </div>
          </div>
          <div className="flex items-start gap-2 text-xs text-[#4A564E]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F3D2E]" />
            <span>
              {lang === 'ta'
                ? 'உங்கள் சுயவிவர PDF தனிப்பட்ட முறையில் பாதுகாக்கப்படும்; மற்ற பயனர்களுக்கு பகிரப்படாது.'
                : 'Your biodata remains private and accessible only to your account.'}
            </span>
          </div>
          <MithraButton
            variant="gold"
            size="lg"
            className="w-full"
            onClick={() => {
              completeBiodataPayment();
              setPayModalOpen(false);
            }}
          >
            <Sparkles className="h-4 w-4" />
            {lang === 'ta' ? `₹${biodataTemplate.priceInr} மாதிரி கட்டணம் செலுத்து` : `Complete Mock ₹${biodataTemplate.priceInr} Payment`}
          </MithraButton>
        </div>
      </MithraModal>
    </div>
  );
}
