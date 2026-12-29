/**
 * Component 1: Vakya Data Core (TypeScript Interface & Provenance Gatekeeper).
 */

import {
  PendingVerificationError,
  type ProvenanceRecord,
  type VerificationStatus,
} from './types.js';

export interface VakyaTableEnvelope {
  tableId: string;
  provenance: ProvenanceRecord;
  [key: string]: unknown;
}

const VALID_STATUSES: ReadonlySet<VerificationStatus> = new Set([
  'PENDING_VERIFICATION',
  'TRANSCRIBED_UNVERIFIED',
  'CHECKSUM_VERIFIED',
  'INDEPENDENTLY_CONFIRMED',
]);

export function validateProvenanceRecord(raw: unknown, context: string): ProvenanceRecord {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Provenance for ${context} must be an object`);
  }
  const obj = raw as Record<string, unknown>;
  const required = [
    'sourceReference',
    'edition',
    'pageNumber',
    'verificationStatus',
    'independentTranscriptionConfirmation',
  ];
  for (const key of required) {
    if (!(key in obj)) {
      throw new Error(`Provenance for ${context} missing required key: ${key}`);
    }
  }
  const status = obj.verificationStatus as VerificationStatus;
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`Invalid verificationStatus for ${context}: ${String(status)}`);
  }
  const conf = obj.independentTranscriptionConfirmation as Record<string, unknown> | null;
  if (!conf || typeof conf !== 'object') {
    throw new Error(`independentTranscriptionConfirmation for ${context} must be an object`);
  }
  for (const k of ['confirmed', 'primaryTranscriber', 'independentVerifier', 'verifiedAtUtc', 'checksumPassed', 'notes']) {
    if (!(k in conf)) {
      throw new Error(`independentTranscriptionConfirmation for ${context} missing key: ${k}`);
    }
  }
  return obj as unknown as ProvenanceRecord;
}

export interface VakyaDataCore {
  listTableIds(): string[];
  getTableStatus(tableId: string): VerificationStatus;
  loadRawTable(tableId: string): VakyaTableEnvelope;
  requireVerifiedTable(tableId: string): VakyaTableEnvelope;
}

export class InMemoryVakyaDataCore implements VakyaDataCore {
  private readonly tables: Map<string, VakyaTableEnvelope>;

  constructor(tables: VakyaTableEnvelope[]) {
    this.tables = new Map();
    for (const tbl of tables) {
      validateProvenanceRecord(tbl.provenance, tbl.tableId);
      this.tables.set(tbl.tableId, tbl);
    }
  }

  listTableIds(): string[] {
    return Array.from(this.tables.keys());
  }

  getTableStatus(tableId: string): VerificationStatus {
    const tbl = this.loadRawTable(tableId);
    return tbl.provenance.verificationStatus;
  }

  loadRawTable(tableId: string): VakyaTableEnvelope {
    const tbl = this.tables.get(tableId);
    if (!tbl) {
      throw new Error(`Unknown Vakya tableId: ${tableId}`);
    }
    validateProvenanceRecord(tbl.provenance, tableId);
    return tbl;
  }

  requireVerifiedTable(tableId: string): VakyaTableEnvelope {
    const tbl = this.loadRawTable(tableId);
    const prov = tbl.provenance;
    const conf = prov.independentTranscriptionConfirmation;
    if (prov.verificationStatus !== 'INDEPENDENTLY_CONFIRMED' || !conf.confirmed || !conf.checksumPassed) {
      throw new PendingVerificationError(
        'VakyaDataCore',
        `Table '${tableId}' is ${prov.verificationStatus} (confirmed=${conf.confirmed}, checksumPassed=${conf.checksumPassed}).`
      );
    }
    return tbl;
  }
}
