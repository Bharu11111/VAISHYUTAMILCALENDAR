/**
 * Component 13: Validation and Testing Engine (TypeScript Interface & Phase A Structural Checks).
 */

import type { VakyaDataCore } from './dataCore.js';
import type { ValidationIssue, ValidationReport } from './types.js';

export interface ChandravakyaEntryLike {
  index: number;
  decimalDegrees: number;
}

export interface ValidationEngine {
  validateDataCoreProvenance(dataCore: VakyaDataCore): ValidationReport;
  validateChandravakyaSymmetry(entries: ChandravakyaEntryLike[]): ValidationReport;
}

export class StructuralValidationEngine implements ValidationEngine {
  validateDataCoreProvenance(dataCore: VakyaDataCore): ValidationReport {
    const issues: ValidationIssue[] = [];
    for (const tableId of dataCore.listTableIds()) {
      const tbl = dataCore.loadRawTable(tableId);
      const status = tbl.provenance.verificationStatus;
      if (status === 'PENDING_VERIFICATION' && Array.isArray(tbl.entries) && tbl.entries.length > 0) {
        issues.push({
          severity: 'ERROR',
          component: 'ValidationEngine',
          code: 'INVENTED_ENTRIES_FORBIDDEN',
          message: `Table '${tableId}' is PENDING_VERIFICATION but contains ${tbl.entries.length} entries.`,
        });
      }
    }
    return {
      passed: !issues.some((i) => i.severity === 'ERROR'),
      checkedAtUtc: new Date().toISOString(),
      issues,
    };
  }

  validateChandravakyaSymmetry(entries: ChandravakyaEntryLike[]): ValidationReport {
    const issues: ValidationIssue[] = [];
    if (entries.length !== 248) {
      issues.push({
        severity: 'ERROR',
        component: 'ValidationEngine',
        code: 'INCOMPLETE_CHANDRAVAKYA_COUNT',
        message: `Expected exactly 248 Vararuci Chandravakya entries, received ${entries.length}.`,
      });
      return { passed: false, checkedAtUtc: new Date().toISOString(), issues };
    }

    const byIdx = new Map<number, number>();
    for (const entry of entries) {
      byIdx.set(entry.index, entry.decimalDegrees);
    }
    const v248 = byIdx.get(248);
    if (v248 === undefined) {
      issues.push({
        severity: 'ERROR',
        component: 'ValidationEngine',
        code: 'MISSING_ENTRY_248',
        message: 'Entry 248 (Bhavet sukham) is missing.',
      });
      return { passed: false, checkedAtUtc: new Date().toISOString(), issues };
    }

    for (let n = 1; n <= 247; n++) {
      const a = byIdx.get(n);
      const b = byIdx.get(248 - n);
      if (a === undefined || b === undefined) {
        issues.push({
          severity: 'ERROR',
          component: 'ValidationEngine',
          code: 'MISSING_SYMMETRY_PAIR',
          message: `Missing Chandravakya entry for pair (${n}, ${248 - n}).`,
        });
        continue;
      }
      const sum = (((a + b) % 360) + 360) % 360;
      const delta = Math.abs((((sum - v248 + 180) % 360) + 360) % 360 - 180);
      if (delta > 1 / 60 + 1e-6) {
        issues.push({
          severity: 'ERROR',
          component: 'ValidationEngine',
          code: 'CHANDRAVAKYA_SYMMETRY_FAILURE',
          message: `Symmetry check failed for (${n}, ${248 - n}): sum=${sum.toFixed(4)} vs V[248]=${v248.toFixed(4)}`,
        });
      }
    }

    return {
      passed: !issues.some((i) => i.severity === 'ERROR'),
      checkedAtUtc: new Date().toISOString(),
      issues,
    };
  }
}
