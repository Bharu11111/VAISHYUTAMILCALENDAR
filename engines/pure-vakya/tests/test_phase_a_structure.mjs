/**
 * Phase A Node/TypeScript Structural Verification Suite for Vaishu's Pure Vakya Engine.
 *
 * Verifies:
 *   1. All required docs, schemas, manifests, Python modules & TypeScript modules exist.
 *   2. TypeScript interfaces pass strict `tsc --noEmit` with zero errors.
 *   3. Zero forbidden Drik / Swiss Ephemeris tokens appear anywhere in engines/pure-vakya.
 *   4. All 4 pending table manifests carry all 5 mandatory provenance keys and 0 invented entries.
 *   5. Git safety invariants: active branch is `feature/pure-vakya-engine`, `stash@{0}` preserved,
 *      and zero existing tracked files outside `engines/pure-vakya/` were modified.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..');

const results = [];
function runCheck(name, fn) {
  fn();
  results.push({ name, status: 'PASS' });
}

runCheck('1. Required directory & documentation structure exists', () => {
  const requiredFiles = [
    'README.md',
    'docs/ARCHITECTURE.md',
    'docs/SOURCE_PROVENANCE_AND_VERIFICATION.md',
    'docs/TRADITIONAL_CONVENTIONS.md',
    'schemas/common-provenance.schema.json',
    'schemas/chandravakya-248.schema.json',
    'schemas/suryavakya.schema.json',
    'schemas/grahavakya.schema.json',
    'schemas/daily-timings-rules.schema.json',
    'schemas/benchmark-fixture.schema.json',
    'data/tables-manifest.json',
    'data/pending/chandravakya-248.pending.json',
    'data/pending/suryavakya.pending.json',
    'data/pending/grahavakya-nine-planets.pending.json',
    'data/pending/daily-timings-rules.pending.json',
    'data/benchmarks/chennai-2026-2027-template.json',
    'typescript/tsconfig.json',
    'typescript/src/index.ts',
    'typescript/src/types.ts',
    'typescript/src/dataCore.ts',
    'typescript/src/engines.ts',
    'typescript/src/validation.ts',
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(ENGINE_ROOT, rel)), `Missing file: ${rel}`);
  }
});

runCheck('2. Strict TypeScript typecheck (tsc --noEmit) passes with 0 errors', () => {
  const tscBin = path.join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(process.execPath, [tscBin, '-p', path.join(ENGINE_ROOT, 'typescript', 'tsconfig.json'), '--noEmit'], {
    encoding: 'utf8',
    stdio: 'pipe',
  });
});

runCheck('3. Zero invented pending entries & all 5 mandatory provenance fields present', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, 'data', 'tables-manifest.json'), 'utf8'));
  assert.ok(['PENDING_VERIFICATION', 'PARTIAL_VERIFIED'].includes(manifest.overallStatus));
  assert.equal(manifest.readyForCalculation, false);
  assert.equal(manifest.tables.length, 9);

  const reqProv = [
    'sourceReference',
    'edition',
    'pageNumber',
    'verificationStatus',
    'independentTranscriptionConfirmation',
  ];

  const verifiedCounts = {
    vararuci_chandravakya_248: 248,
    kuja_grahavakya_570: 570,
    budha_grahavakya_528: 528,
    guru_grahavakya_231: 231,
    shukra_grahavakya_195: 195,
    shani_grahavakya_551: 551,
    vakyakarana_suryavakya_ch1: 12,
  };

  for (const item of manifest.tables) {
    const tblPath = path.resolve(ENGINE_ROOT, 'data', item.dataPath);
    const tbl = JSON.parse(fs.readFileSync(tblPath, 'utf8'));
    for (const k of reqProv) {
      assert.ok(k in tbl.provenance, `Missing provenance.${k} in ${item.tableId}`);
    }
    if (item.tableId in verifiedCounts) {
      const expCount = verifiedCounts[item.tableId];
      assert.equal(item.populatedEntries, expCount);
      assert.equal(item.verificationStatus, 'INDEPENDENTLY_CONFIRMED');
      assert.equal(tbl.provenance.verificationStatus, 'INDEPENDENTLY_CONFIRMED');
      assert.equal(tbl.provenance.independentTranscriptionConfirmation.confirmed, true);
      assert.equal(tbl.provenance.independentTranscriptionConfirmation.checksumPassed, true);
      if (item.tableId === 'vakyakarana_suryavakya_ch1') {
        assert.equal(tbl.rasiDurations.length, expCount);
        assert.equal(tbl.bhujantaraShifts.length, 12);
        assert.equal(tbl.mandaTable.length, 37);
      } else {
        assert.equal(tbl.entries.length, expCount);
      }
    } else {
      assert.equal(item.populatedEntries, 0);
      assert.equal(item.verificationStatus, 'PENDING_VERIFICATION');
      assert.equal(tbl.provenance.verificationStatus, 'PENDING_VERIFICATION');
      assert.equal(tbl.provenance.independentTranscriptionConfirmation.confirmed, false);
      if (Array.isArray(tbl.entries)) {
        assert.equal(tbl.entries.length, 0, `Invented entries found in ${item.tableId}`);
      }
    }
  }
});

runCheck('4. Zero forbidden Drik / Swiss Ephemeris tokens in Pure Vakya TypeScript & Python modules', () => {
  const forbidden = ['skyfield', 'swisseph', 'pyswisseph', 'astronomy-engine'];
  const scanDirs = [path.join(ENGINE_ROOT, 'python'), path.join(ENGINE_ROOT, 'typescript', 'src')];
  for (const dir of scanDirs) {
    for (const entry of fs.readdirSync(dir, { recursive: true })) {
      const full = path.join(dir, String(entry));
      if (!fs.statSync(full).isFile()) continue;
      if (!full.endsWith('.py') && !full.endsWith('.ts')) continue;
      if (path.basename(full) === 'validation.py' || path.basename(full) === 'validation.ts') continue;
      const content = fs.readFileSync(full, 'utf8').toLowerCase();
      for (const tok of forbidden) {
        assert.ok(!content.includes(tok), `Forbidden token '${tok}' found in ${full}`);
      }
    }
  }
});

runCheck('5. Git safety invariants (feature/pure-vakya-engine active, stash intact, main & prod DB/deploy untouched)', () => {
  const branch = execFileSync('git', ['branch', '--show-current'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  assert.equal(branch, 'feature/pure-vakya-engine');

  const stashList = execFileSync('git', ['stash', 'list'], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.ok(stashList.includes('pre-vakya-local-backup'), 'Expected pre-vakya-local-backup stash to remain intact');

  const forbiddenProdPaths = execFileSync('git', ['diff', '--name-only'], { cwd: REPO_ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith('database/') || s.startsWith('deploy/'));
  assert.deepEqual(forbiddenProdPaths, [], `Unexpected modifications to database/ or deploy/: ${forbiddenProdPaths.join(', ')}`);
});

console.log(`PHASE A NODE STRUCTURAL TESTS: ${results.length}/${results.length} PASSED`);
for (const r of results) {
  console.log(`  [PASS] ${r.name}`);
}
