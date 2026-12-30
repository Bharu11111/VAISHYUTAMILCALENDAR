/**
 * Component 9: Pure Vakya Nine-Planet Calculation Engine (TypeScript — Phase B5).
 *
 * Bit-for-bit mathematical mirror of `engines/pure-vakya/python/pure_vakya/planets.py`.
 * Source provenance: `engines/pure-vakya/data/verified/planets-vakyakarana-nodes.v1.json`.
 *
 * VERIFIED & OPERATIONAL (3 of 9): Sun (SU), Rahu (RA), Ketu (KE).
 * STRICTLY GATED (6 of 9): Moon (MO -> 248 Vararuci Chandravakyas) &
 *   Mars/Mercury/Jupiter/Venus/Saturn (MA/ME/JU/VE/SA -> 2,075 KSRI 1962 Appendix III Grahavakyas).
 */

import { VakyakaranaAharganaEngine, kaliEpochJdUtc } from './ahargana.js';
import type { VakyaDataCore } from './dataCore.js';
import type { AharganaEngine, LunarEngine, NinePlanetEngine, SolarEngine } from './engines.js';
import { NAKSHATRA_SPAN_DEG, PADA_SPAN_DEG, VakyakaranaLunarEngine } from './lunar.js';
import { VakyakaranaSolarEngine, normalizeDeg, signedAngleDiffDeg } from './solar.js';
import {
  VERIFIED_KUJA_GRAHAVAKYA_570,
  VERIFIED_KUJA_MANDALA_CONFIG,
  type VerifiedMandalaStep,
  type VerifiedPlanetMandalaConfig,
  type VerifiedPlanetVakyaRow,
} from './verifiedKujaGrahavakya.js';
import {
  VERIFIED_BUDHA_GRAHAVAKYA_528,
  VERIFIED_BUDHA_MANDALA_CONFIG,
} from './verifiedBudhaGrahavakya.js';
import {
  VERIFIED_GURU_GRAHAVAKYA_231,
  VERIFIED_GURU_MANDALA_CONFIG,
} from './verifiedGuruGrahavakya.js';
import {
  VERIFIED_SHUKRA_GRAHAVAKYA_195,
  VERIFIED_SHUKRA_MANDALA_CONFIG,
} from './verifiedShukraGrahavakya.js';
import {
  VERIFIED_SHANI_GRAHAVAKYA_551,
  VERIFIED_SHANI_MANDALA_CONFIG,
} from './verifiedShaniGrahavakya.js';
import {
  PendingVerificationError,
  type AharganaSnapshot,
  type GrahavakyaEntry,
  type NinePlanetDayResult,
  type ObserverLocation,
  type PlanetCode,
  type PlanetPosition,
  type PlanetaryTransitResult,
} from './types.js';

export const RAHU_SHODHYADINA = 1_600_066;
export const RAHU_BASE_CYCLE_DAYS = 6_792;
export const RAHU_DAYS_PER_RASI = 566;
export const RAHU_CORR_NUMERATOR = 9;
export const RAHU_CORR_DENOMINATOR = 169_809;
export const RAHU_EFFECTIVE_PERIOD_DAYS =
  (RAHU_BASE_CYCLE_DAYS * RAHU_CORR_DENOMINATOR) / (RAHU_CORR_DENOMINATOR - RAHU_CORR_NUMERATOR); // 6792.36 exact
export const RAHU_DAILY_MOTION_DEG = -360.0 / RAHU_EFFECTIVE_PERIOD_DAYS;
export const KETU_OFFSET_DEG = 180.0;
const UNIX_EPOCH_JD_UTC = 2440587.5;

export const STAR_PLANET_EXPECTED_COUNTS: Readonly<Partial<Record<PlanetCode, number>>> = {
  MA: 570,
  ME: 528,
  JU: 231,
  VE: 195,
  SA: 551,
};

export function longitudeToRasiNakshatraPada(lonDeg: number): {
  rasiCode: number;
  nakshatraCode: number;
  nakshatraPada: number;
} {
  const lon = normalizeDeg(lonDeg);
  const rasiCode = Math.min(12, Math.floor(lon / 30.0) + 1);
  const nakIdx0 = Math.min(26, Math.floor(lon / NAKSHATRA_SPAN_DEG));
  const nakProgress = lon - nakIdx0 * NAKSHATRA_SPAN_DEG;
  const nakshatraPada = Math.min(4, Math.floor(nakProgress / PADA_SPAN_DEG) + 1);
  return { rasiCode, nakshatraCode: nakIdx0 + 1, nakshatraPada };
}

export function computeVakyakaranaRahuLongitudeDeg(kaliAharganaDays: number): number {
  const k = kaliAharganaDays - RAHU_SHODHYADINA;
  const kCorr = k - (RAHU_CORR_NUMERATOR * k) / RAHU_CORR_DENOMINATOR;
  const rem = ((kCorr % RAHU_BASE_CYCLE_DAYS) + RAHU_BASE_CYCLE_DAYS) % RAHU_BASE_CYCLE_DAYS;
  return normalizeDeg(360.0 - (rem / RAHU_BASE_CYCLE_DAYS) * 360.0);
}

export function computeVakyakaranaKetuLongitudeDeg(kaliAharganaDays: number): number {
  return normalizeDeg(computeVakyakaranaRahuLongitudeDeg(kaliAharganaDays) + KETU_OFFSET_DEG);
}

export function buildPlanetPosition(
  planetCode: PlanetCode,
  siderealLongitudeDeg: number,
  dailyMotionDeg: number,
  isRetrograde: boolean,
  sourceTableId: string
): PlanetPosition {
  const lon = normalizeDeg(siderealLongitudeDeg);
  const { rasiCode, nakshatraCode, nakshatraPada } = longitudeToRasiNakshatraPada(lon);
  return {
    planetCode,
    siderealLongitudeDeg: lon,
    rasiCode,
    nakshatraCode,
    nakshatraPada,
    isRetrograde,
    sourceTableId,
    dailyMotionDeg,
  };
}

export class GrahavakyaTable {
  public readonly planetCode: PlanetCode;
  public readonly epochKaliAhargana: number;
  public readonly synodicCycleDays: number;
  public readonly cycleLongitudeAdvanceDeg: number;
  public readonly entries: ReadonlyArray<GrahavakyaEntry>;
  public readonly sourceLabel: string;

  constructor(options: {
    planetCode: PlanetCode;
    epochKaliAhargana: number;
    synodicCycleDays: number;
    cycleLongitudeAdvanceDeg: number;
    entries: ReadonlyArray<GrahavakyaEntry>;
    sourceLabel?: string;
    strictExpectedCount?: boolean;
  }) {
    const expected = STAR_PLANET_EXPECTED_COUNTS[options.planetCode];
    if (expected === undefined) {
      throw new Error(`GrahavakyaTable is only for star planets (MA/ME/JU/VE/SA), got ${options.planetCode}`);
    }
    const strict = options.strictExpectedCount ?? true;
    if (strict && options.entries.length !== expected) {
      throw new Error(`${options.planetCode} Grahavakya table requires exactly ${expected} entries, got ${options.entries.length}`);
    }
    if (options.entries.length < 2) throw new Error('Grahavakya table requires at least 2 entries');
    if (options.synodicCycleDays <= 0) throw new Error('synodicCycleDays must be positive');

    const ordered = [...options.entries].sort((a, b) => a.elapsedDays - b.elapsedDays);
    for (let i = 0; i < ordered.length - 1; i++) {
      if (ordered[i + 1].elapsedDays <= ordered[i].elapsedDays) {
        throw new Error(`Non-increasing elapsedDays in ${options.planetCode} Grahavakya table`);
      }
    }

    this.planetCode = options.planetCode;
    this.epochKaliAhargana = options.epochKaliAhargana;
    this.synodicCycleDays = options.synodicCycleDays;
    this.cycleLongitudeAdvanceDeg = options.cycleLongitudeAdvanceDeg;
    this.entries = ordered;
    this.sourceLabel = options.sourceLabel ?? 'VERIFIED_GRAHAVAKYA';
  }

  evaluate(kaliAharganaDays: number): {
    siderealLongitudeDeg: number;
    dailyMotionDeg: number;
    isRetrograde: boolean;
  } {
    const dt = kaliAharganaDays - this.epochKaliAhargana;
    const cycles = Math.floor(dt / this.synodicCycleDays);
    const remDays = dt - cycles * this.synodicCycleDays;

    let e0 = this.entries[this.entries.length - 1];
    let e1 = this.entries[0];
    let spanDays = e1.elapsedDays + this.synodicCycleDays - e0.elapsedDays;
    let relDays = remDays >= e0.elapsedDays ? remDays - e0.elapsedDays : remDays + this.synodicCycleDays - e0.elapsedDays;

    for (let i = 0; i < this.entries.length - 1; i++) {
      const a = this.entries[i];
      const b = this.entries[i + 1];
      if (a.elapsedDays <= remDays && remDays <= b.elapsedDays) {
        e0 = a;
        e1 = b;
        spanDays = b.elapsedDays - a.elapsedDays;
        relDays = remDays - a.elapsedDays;
        break;
      }
    }

    const dLon = signedAngleDiffDeg(e1.siderealLongitudeDeg, e0.siderealLongitudeDeg);
    const dailyMotionDeg = dLon / spanDays;
    const frac = relDays / spanDays;
    const siderealLongitudeDeg = normalizeDeg(
      cycles * this.cycleLongitudeAdvanceDeg + e0.siderealLongitudeDeg + frac * dLon
    );
    const isRetrograde = dailyMotionDeg < 0.0 || Boolean(e0.isRetrograde);
    return { siderealLongitudeDeg, dailyMotionDeg, isRetrograde };
  }
}

export class VakyakaranaPlanetMandalaTable {
  public readonly tableId: string;
  public readonly sourceLabel: string;
  public readonly planetCode: PlanetCode;
  public readonly shodhya: VerifiedMandalaStep;
  public readonly mandalas: ReadonlyArray<VerifiedMandalaStep>;
  public readonly synodicCycleDays: number;
  public readonly revolutionsCount: number;
  public readonly vakyasPerRevolution: number;
  public readonly apogeeLongitudeDeg: number;
  public readonly entries: ReadonlyArray<VerifiedPlanetVakyaRow>;
  private readonly byRevolution: Map<number, ReadonlyArray<VerifiedPlanetVakyaRow>>;

  constructor(
    config: VerifiedPlanetMandalaConfig,
    entries: ReadonlyArray<VerifiedPlanetVakyaRow>
  ) {
    const expected = STAR_PLANET_EXPECTED_COUNTS[config.planetCode];
    if (expected === undefined) {
      throw new Error(`Unsupported star planet code: ${config.planetCode}`);
    }
    if (entries.length !== expected) {
      throw new Error(`${config.planetCode} requires exactly ${expected} Mahavakya entries, got ${entries.length}`);
    }
    if (config.revolutionsCount * config.vakyasPerRevolution !== expected) {
      throw new Error(
        `Invalid geometry for ${config.planetCode}: ${config.revolutionsCount} x ${config.vakyasPerRevolution} != ${expected}`
      );
    }

    const grouped = new Map<number, VerifiedPlanetVakyaRow[]>();
    for (let r = 1; r <= config.revolutionsCount; r++) grouped.set(r, []);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.sequenceNumber !== i + 1) {
        throw new Error(`${config.planetCode} sequence break at ${i + 1}: got ${e.sequenceNumber}`);
      }
      const arr = grouped.get(e.revolution);
      if (!arr) throw new Error(`${config.planetCode} invalid revolution ${e.revolution}`);
      arr.push(e);
    }
    for (let r = 1; r <= config.revolutionsCount; r++) {
      const rows = grouped.get(r)!;
      if (rows.length !== config.vakyasPerRevolution) {
        throw new Error(`${config.planetCode} Rev ${r} expected ${config.vakyasPerRevolution} entries, got ${rows.length}`);
      }
      for (let j = 0; j < rows.length - 1; j++) {
        if (rows[j + 1].elapsedDays <= rows[j].elapsedDays) {
          throw new Error(`${config.planetCode} Rev ${r} non-increasing elapsedDays`);
        }
      }
    }

    this.tableId = config.tableId;
    this.sourceLabel = config.tableId;
    this.planetCode = config.planetCode;
    this.shodhya = config.shodhya;
    this.mandalas = config.mandalas;
    this.synodicCycleDays = config.synodicCycleDays;
    this.revolutionsCount = config.revolutionsCount;
    this.vakyasPerRevolution = config.vakyasPerRevolution;
    this.apogeeLongitudeDeg = config.apogeeLongitudeDeg;
    this.entries = entries;
    this.byRevolution = grouped;
  }

  private samskaraFor(row: VerifiedPlanetVakyaRow, dhruvaArcmin: number): number {
    if (row.samskaraVarnaNeg !== undefined && row.samskaraVarnaNeg !== null && dhruvaArcmin < 0.0) {
      return row.samskaraVarnaNeg;
    }
    return row.samskaraVarna;
  }

  decomposeMandalas(kaliAharganaDays: number): {
    revolution: number;
    remDays: number;
    dhruvaArcmin: number;
  } {
    let remNadis = kaliAharganaDays * 60.0 - (this.shodhya.days * 60 + this.shodhya.nadis);
    let dhruvaArcmin = this.shodhya.dhruvaArcmin;
    for (const m of this.mandalas) {
      const mNadis = m.days * 60 + m.nadis;
      const q = Math.floor(remNadis / mNadis);
      remNadis -= q * mNadis;
      dhruvaArcmin += q * m.dhruvaArcmin;
    }
    const cycleNadis = this.synodicCycleDays * 60.0;
    const cyclesGone = Math.floor(remNadis / cycleNadis);
    const remDays = (remNadis - cyclesGone * cycleNadis) / 60.0;
    const rev = (((cyclesGone % this.revolutionsCount) + this.revolutionsCount) % this.revolutionsCount) + 1;
    return { revolution: rev, remDays, dhruvaArcmin };
  }

  evaluate(kaliAharganaDays: number): {
    siderealLongitudeDeg: number;
    dailyMotionDeg: number;
    isRetrograde: boolean;
  } {
    const { revolution: rev, remDays, dhruvaArcmin } = this.decomposeMandalas(kaliAharganaDays);
    const rows = this.byRevolution.get(rev)!;

    let d0 = 0.0;
    let lon0: number;
    let cor0: number;
    if (rev === 1) {
      const lastRevRows = this.byRevolution.get(this.revolutionsCount)!;
      const lastOverall = lastRevRows[lastRevRows.length - 1];
      lon0 = this.apogeeLongitudeDeg;
      cor0 = this.samskaraFor(lastOverall, dhruvaArcmin);
    } else {
      const prevRows = this.byRevolution.get(rev - 1)!;
      const prevLast = prevRows[prevRows.length - 1];
      lon0 = prevLast.decimalDegrees;
      cor0 = this.samskaraFor(prevLast, dhruvaArcmin);
    }

    const lastRow = rows[rows.length - 1];
    let d1 = lastRow.elapsedDays;
    let lon1 = lastRow.decimalDegrees;
    let cor1 = this.samskaraFor(lastRow, dhruvaArcmin);

    for (const row of rows) {
      const candD1 = row.elapsedDays;
      const candLon1 = row.decimalDegrees;
      const candCor1 = this.samskaraFor(row, dhruvaArcmin);
      if (remDays <= candD1) {
        d1 = candD1;
        lon1 = candLon1;
        cor1 = candCor1;
        break;
      }
      d0 = candD1;
      lon0 = candLon1;
      cor0 = candCor1;
    }

    const v0 = lon0 + (cor0 * dhruvaArcmin) / 3600.0;
    const v1 = lon1 + (cor1 * dhruvaArcmin) / 3600.0;
    const dailyMotionDeg = signedAngleDiffDeg(v1, v0) / (d1 - d0);
    const siderealLongitudeDeg = normalizeDeg(v0 + (remDays - d0) * dailyMotionDeg + dhruvaArcmin / 60.0);
    return {
      siderealLongitudeDeg,
      dailyMotionDeg,
      isRetrograde: dailyMotionDeg < 0.0,
    };
  }
}

export type StarPlanetEvaluator = GrahavakyaTable | VakyakaranaPlanetMandalaTable;

const DEFAULT_VERIFIED_KUJA_TABLE = new VakyakaranaPlanetMandalaTable(
  VERIFIED_KUJA_MANDALA_CONFIG,
  VERIFIED_KUJA_GRAHAVAKYA_570
);

const DEFAULT_VERIFIED_BUDHA_TABLE = new VakyakaranaPlanetMandalaTable(
  VERIFIED_BUDHA_MANDALA_CONFIG,
  VERIFIED_BUDHA_GRAHAVAKYA_528
);

const DEFAULT_VERIFIED_GURU_TABLE = new VakyakaranaPlanetMandalaTable(
  VERIFIED_GURU_MANDALA_CONFIG,
  VERIFIED_GURU_GRAHAVAKYA_231
);

const DEFAULT_VERIFIED_SHUKRA_TABLE = new VakyakaranaPlanetMandalaTable(
  VERIFIED_SHUKRA_MANDALA_CONFIG,
  VERIFIED_SHUKRA_GRAHAVAKYA_195
);

const DEFAULT_VERIFIED_SHANI_TABLE = new VakyakaranaPlanetMandalaTable(
  VERIFIED_SHANI_MANDALA_CONFIG,
  VERIFIED_SHANI_GRAHAVAKYA_551
);

export function getDefaultVerifiedKujaTable(): VakyakaranaPlanetMandalaTable {
  return DEFAULT_VERIFIED_KUJA_TABLE;
}

export function getDefaultVerifiedBudhaTable(): VakyakaranaPlanetMandalaTable {
  return DEFAULT_VERIFIED_BUDHA_TABLE;
}

export function getDefaultVerifiedGuruTable(): VakyakaranaPlanetMandalaTable {
  return DEFAULT_VERIFIED_GURU_TABLE;
}

export function getDefaultVerifiedShukraTable(): VakyakaranaPlanetMandalaTable {
  return DEFAULT_VERIFIED_SHUKRA_TABLE;
}

export function getDefaultVerifiedShaniTable(): VakyakaranaPlanetMandalaTable {
  return DEFAULT_VERIFIED_SHANI_TABLE;
}

export class VakyakaranaNinePlanetEngine implements NinePlanetEngine {
  public readonly ahargana: AharganaEngine;
  public readonly solar: SolarEngine;
  public readonly lunar: LunarEngine;
  private readonly starTables: Partial<Record<PlanetCode, StarPlanetEvaluator>>;

  constructor(options?: {
    ahargana?: AharganaEngine;
    solar?: SolarEngine;
    lunar?: LunarEngine;
    dataCore?: VakyaDataCore;
    starPlanetTables?: Partial<Record<PlanetCode, StarPlanetEvaluator>>;
  }) {
    this.ahargana = options?.ahargana ?? new VakyakaranaAharganaEngine();
    this.solar = options?.solar ?? new VakyakaranaSolarEngine();
    this.lunar = options?.lunar ?? new VakyakaranaLunarEngine({ dataCore: options?.dataCore });
    this.starTables = {
      MA: DEFAULT_VERIFIED_KUJA_TABLE,
      ME: DEFAULT_VERIFIED_BUDHA_TABLE,
      JU: DEFAULT_VERIFIED_GURU_TABLE,
      VE: DEFAULT_VERIFIED_SHUKRA_TABLE,
      SA: DEFAULT_VERIFIED_SHANI_TABLE,
      ...(options?.starPlanetTables ?? {}),
    };
  }

  computeRahuKetu(ahargana: AharganaSnapshot): { rahu: PlanetPosition; ketu: PlanetPosition } {
    const rahuLon = computeVakyakaranaRahuLongitudeDeg(ahargana.kaliAharganaDays);
    const ketuLon = normalizeDeg(rahuLon + KETU_OFFSET_DEG);
    return {
      rahu: buildPlanetPosition('RA', rahuLon, RAHU_DAILY_MOTION_DEG, true, 'vakyakarana_planets_rahu_ketu_ch1'),
      ketu: buildPlanetPosition('KE', ketuLon, RAHU_DAILY_MOTION_DEG, true, 'vakyakarana_planets_rahu_ketu_ch1'),
    };
  }

  findRahuTransit(approxAhargana: AharganaSnapshot, targetRasiCode: number): PlanetaryTransitResult {
    if (!Number.isInteger(targetRasiCode) || targetRasiCode < 1 || targetRasiCode > 12) {
      throw new Error(`Invalid targetRasiCode: ${targetRasiCode}`);
    }
    const targetLongitudeDeg = normalizeDeg(targetRasiCode * 30.0);
    const curLon = computeVakyakaranaRahuLongitudeDeg(approxAhargana.kaliAharganaDays);
    const deltaDeg = signedAngleDiffDeg(curLon, targetLongitudeDeg);
    const transitKaliAharganaDays = approxAhargana.kaliAharganaDays + deltaDeg / -RAHU_DAILY_MOTION_DEG;
    const epochJdUtc = kaliEpochJdUtc(approxAhargana.referenceMeridianDeg, approxAhargana.epochConvention);
    const transitJdUtc = epochJdUtc + transitKaliAharganaDays;
    const unixMs = Math.round((transitJdUtc - UNIX_EPOCH_JD_UTC) * 86400_000);
    return {
      planetCode: 'RA',
      targetRasiCode,
      targetLongitudeDeg,
      transitKaliAharganaDays,
      transitJdUtc,
      transitUtcIso: new Date(unixMs).toISOString(),
      isRetrograde: true,
    };
  }

  computeVerifiedPlanets(referenceTimeIst: string, location: ObserverLocation): NinePlanetDayResult {
    const snap = this.ahargana.computeAhargana(referenceTimeIst, location);
    const sol = this.solar.computeSolarState(snap);
    const positions: Partial<Record<PlanetCode, PlanetPosition>> = {};
    const pending: PlanetCode[] = [];

    positions.SU = buildPlanetPosition(
      'SU',
      sol.siderealLongitudeDeg,
      sol.dailyMotionDeg,
      false,
      'vakyakarana_solar_arya_ch1'
    );

    try {
      const lun = this.lunar.computeLunarState(snap, sol);
      positions.MO = buildPlanetPosition(
        'MO',
        lun.siderealLongitudeDeg,
        lun.dailyMotionDeg,
        false,
        'vararuci_chandravakya_248'
      );
    } catch (err) {
      if (err instanceof PendingVerificationError) pending.push('MO');
      else throw err;
    }

    for (const code of ['MA', 'ME', 'JU', 'VE', 'SA'] as const) {
      const tbl = this.starTables[code];
      if (tbl) {
        const res = tbl.evaluate(snap.kaliAharganaDays);
        positions[code] = buildPlanetPosition(code, res.siderealLongitudeDeg, res.dailyMotionDeg, res.isRetrograde, tbl.sourceLabel);
      } else {
        pending.push(code);
      }
    }

    const { rahu, ketu } = this.computeRahuKetu(snap);
    positions.RA = rahu;
    positions.KE = ketu;

    return {
      referenceTimeIst,
      positions,
      pendingPlanets: pending,
    };
  }

  computeNinePlanets(referenceTimeIst: string, location: ObserverLocation): NinePlanetDayResult {
    const res = this.computeVerifiedPlanets(referenceTimeIst, location);
    if (res.pendingPlanets && res.pendingPlanets.length > 0) {
      throw new PendingVerificationError(
        'NinePlanetEngine',
        `Complete 9-planet calculation blocked; unverified primary tables for [${res.pendingPlanets.join(', ')}]. Verified planets SU, RA, KE are available via computeVerifiedPlanets().`
      );
    }
    return res;
  }
}
