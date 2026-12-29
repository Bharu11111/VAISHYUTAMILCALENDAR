/**
 * Components 2 through 12 — TypeScript Interfaces, Pending Phase A Guard Stubs,
 * and Unified PureVakyaEngine Orchestrator.
 *
 * Phase A ONLY: Zero unverified formulas, zero Drik/Swiss Ephemeris imports.
 */

import type { VakyaDataCore } from './dataCore.js';
import type { ValidationEngine } from './validation.js';
import {
  PendingVerificationError,
  type AharganaSnapshot,
  type DailyTimingsResult,
  type DailyVakyaPanchangamBundle,
  type KaranaDayResult,
  type LunarState,
  type NakshatraDayResult,
  type NinePlanetDayResult,
  type ObserverLocation,
  type SolarState,
  type SunriseSunsetResult,
  type TamilCalendarDateResult,
  type TithiDayResult,
  type YogaDayResult,
} from './types.js';

export const PURE_VAKYA_ENGINE_VERSION = '0.1.0-phase-a-architecture';

// Component 2: Ahargana and Epoch Conversion
export interface AharganaEngine {
  computeAhargana(localTimeIso: string, location: ObserverLocation): AharganaSnapshot;
}

// Component 3: Traditional Solar Calculation Engine
export interface SolarEngine {
  computeSolarState(ahargana: AharganaSnapshot): SolarState;
}

// Component 4: Traditional Lunar Calculation Engine
export interface LunarEngine {
  computeLunarState(ahargana: AharganaSnapshot, solar: SolarState): LunarState;
}

// Component 5: Tithi Calculation Engine
export interface TithiEngine {
  computeDayTithi(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): TithiDayResult;
}

// Component 6: Nakshatra Calculation Engine
export interface NakshatraEngine {
  computeDayNakshatra(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): NakshatraDayResult;
}

// Component 7: Yoga Calculation Engine
export interface YogaEngine {
  computeDayYoga(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): YogaDayResult;
}

// Component 8: Karana Calculation Engine
export interface KaranaEngine {
  computeDayKarana(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): KaranaDayResult;
}

// Component 9: Nine Planet Calculation Engine
export interface NinePlanetEngine {
  computeNinePlanets(referenceTimeIst: string, location: ObserverLocation): NinePlanetDayResult;
}

// Component 10: Traditional Sunrise and Sunset Engine
export interface SunriseSunsetEngine {
  computeSunriseSunset(dateIso: string, location: ObserverLocation): SunriseSunsetResult;
}

// Component 11: Tamil Calendar Conversion Engine
export interface TamilCalendarEngine {
  convertToTamilDate(dateIso: string, location: ObserverLocation, sunriseSunset: SunriseSunsetResult): TamilCalendarDateResult;
}

// Component 12: Daily Timings Engine
export interface DailyTimingsEngine {
  computeDailyTimings(
    dateIso: string,
    location: ObserverLocation,
    sunriseSunset: SunriseSunsetResult,
    tithi: TithiDayResult,
    nakshatra: NakshatraDayResult
  ): DailyTimingsResult;
}

// Phase A Strict Pending Guard Stubs (Never silently approximate!)
export class PendingAharganaEngine implements AharganaEngine {
  computeAhargana(_localTimeIso: string, _location: ObserverLocation): AharganaSnapshot {
    throw new PendingVerificationError('AharganaEngine', 'Kali epoch and Khanda constants await Phase B verification.');
  }
}

export class PendingSolarEngine implements SolarEngine {
  computeSolarState(_ahargana: AharganaSnapshot): SolarState {
    throw new PendingVerificationError('SolarEngine', 'Vakyakarana Ch. 1 Suryavakya tables are PENDING_VERIFICATION.');
  }
}

export class PendingLunarEngine implements LunarEngine {
  computeLunarState(_ahargana: AharganaSnapshot, _solar: SolarState): LunarState {
    throw new PendingVerificationError('LunarEngine', 'Vararuci 248 Chandravakya table is PENDING_VERIFICATION.');
  }
}

export class PendingTithiEngine implements TithiEngine {
  computeDayTithi(_dateIso: string, _location: ObserverLocation, _sr: SunriseSunsetResult): TithiDayResult {
    throw new PendingVerificationError('TithiEngine', 'Requires verified Phase B SolarEngine and LunarEngine.');
  }
}

export class PendingNakshatraEngine implements NakshatraEngine {
  computeDayNakshatra(_dateIso: string, _location: ObserverLocation, _sr: SunriseSunsetResult): NakshatraDayResult {
    throw new PendingVerificationError('NakshatraEngine', 'Requires verified Phase B LunarEngine.');
  }
}

export class PendingYogaEngine implements YogaEngine {
  computeDayYoga(_dateIso: string, _location: ObserverLocation, _sr: SunriseSunsetResult): YogaDayResult {
    throw new PendingVerificationError('YogaEngine', 'Requires verified Phase B SolarEngine, LunarEngine & Yoga convention.');
  }
}

export class PendingKaranaEngine implements KaranaEngine {
  computeDayKarana(_dateIso: string, _location: ObserverLocation, _sr: SunriseSunsetResult): KaranaDayResult {
    throw new PendingVerificationError('KaranaEngine', 'Requires verified Phase B SolarEngine and LunarEngine.');
  }
}

export class PendingNinePlanetEngine implements NinePlanetEngine {
  computeNinePlanets(_referenceTimeIst: string, _location: ObserverLocation): NinePlanetDayResult {
    throw new PendingVerificationError('NinePlanetEngine', 'Appendix III Grahavakya tables (2,075 entries) & Rahu constants are PENDING_VERIFICATION.');
  }
}

export class PendingSunriseSunsetEngine implements SunriseSunsetEngine {
  computeSunriseSunset(_dateIso: string, _location: ObserverLocation): SunriseSunsetResult {
    throw new PendingVerificationError('SunriseSunsetEngine', 'Traditional Palabha/Carantara sunrise convention is PENDING_VERIFICATION.');
  }
}

export class PendingTamilCalendarEngine implements TamilCalendarEngine {
  convertToTamilDate(_dateIso: string, _location: ObserverLocation, _sr: SunriseSunsetResult): TamilCalendarDateResult {
    throw new PendingVerificationError('TamilCalendarEngine', 'Requires verified Phase B SolarEngine & SunriseSunsetEngine.');
  }
}

export class PendingDailyTimingsEngine implements DailyTimingsEngine {
  computeDailyTimings(
    _dateIso: string,
    _location: ObserverLocation,
    _sr: SunriseSunsetResult,
    _tithi: TithiDayResult,
    _nakshatra: NakshatraDayResult
  ): DailyTimingsResult {
    throw new PendingVerificationError('DailyTimingsEngine', '7-weekday Tamil daily timings & Amritadi matrix are PENDING_VERIFICATION.');
  }
}

export interface PureVakyaEngineModules {
  dataCore: VakyaDataCore;
  ahargana: AharganaEngine;
  solar: SolarEngine;
  lunar: LunarEngine;
  tithi: TithiEngine;
  nakshatra: NakshatraEngine;
  yoga: YogaEngine;
  karana: KaranaEngine;
  planets: NinePlanetEngine;
  sunriseSunset: SunriseSunsetEngine;
  tamilCalendar: TamilCalendarEngine;
  dailyTimings: DailyTimingsEngine;
  validation: ValidationEngine;
}

export class PureVakyaEngine {
  public readonly modules: PureVakyaEngineModules;

  constructor(modules: PureVakyaEngineModules) {
    this.modules = modules;
  }

  calculateDailyBundle(dateIso: string, location: ObserverLocation): DailyVakyaPanchangamBundle {
    for (const tableId of this.modules.dataCore.listTableIds()) {
      this.modules.dataCore.requireVerifiedTable(tableId);
    }
    const sunriseSunset = this.modules.sunriseSunset.computeSunriseSunset(dateIso, location);
    const tamilCalendar = this.modules.tamilCalendar.convertToTamilDate(dateIso, location, sunriseSunset);
    const tithi = this.modules.tithi.computeDayTithi(dateIso, location, sunriseSunset);
    const nakshatra = this.modules.nakshatra.computeDayNakshatra(dateIso, location, sunriseSunset);
    const yoga = this.modules.yoga.computeDayYoga(dateIso, location, sunriseSunset);
    const karana = this.modules.karana.computeDayKarana(dateIso, location, sunriseSunset);
    const ninePlanets = this.modules.planets.computeNinePlanets(sunriseSunset.sunriseIst, location);
    const dailyTimings = this.modules.dailyTimings.computeDailyTimings(
      dateIso,
      location,
      sunriseSunset,
      tithi,
      nakshatra
    );

    return {
      dateIst: dateIso,
      location,
      engineVersion: PURE_VAKYA_ENGINE_VERSION,
      tamilCalendar,
      sunriseSunset,
      tithi,
      nakshatra,
      yoga,
      karana,
      ninePlanets,
      dailyTimings,
    };
  }
}
