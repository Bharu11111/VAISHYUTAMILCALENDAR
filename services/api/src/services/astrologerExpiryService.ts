import type { DatabaseClient } from '../db/pool.js';
import { bumpContentVersion, writeAdminAuditLog, type AuthenticatedStaffContext } from '../middleware/auth.js';

export type PlanValidityUnit = 'HOURS' | 'DAYS' | 'WEEKS' | 'MONTHS' | 'CUSTOM';

/**
 * Computes exact UTC expiry timestamp from a start timestamp + dynamic validity configuration.
 */
export function computeValidityExpiry(
  startDate: Date,
  validityValue: number,
  validityUnit: PlanValidityUnit
): Date {
  const val = Math.max(1, Math.floor(validityValue));
  const ms = startDate.getTime();
  switch (validityUnit) {
    case 'HOURS':
      return new Date(ms + val * 3_600_000);
    case 'WEEKS':
      return new Date(ms + val * 7 * 86_400_000);
    case 'MONTHS': {
      const next = new Date(ms);
      next.setUTCMonth(next.getUTCMonth() + val);
      return next;
    }
    case 'DAYS':
    case 'CUSTOM':
    default:
      return new Date(ms + val * 86_400_000);
  }
}

export function approximateDurationDays(validityValue: number, validityUnit: PlanValidityUnit): number {
  const val = Math.max(1, Math.floor(validityValue));
  switch (validityUnit) {
    case 'HOURS':
      return Math.max(1, Math.ceil(val / 24));
    case 'WEEKS':
      return val * 7;
    case 'MONTHS':
      return val * 30;
    default:
      return val;
  }
}

export interface ExpirySweepResult {
  expiredSubscriptionsCount: number;
  expiredPlacementsCount: number;
  updatedAstrologersCount: number;
  ranAt: string;
}

/**
 * Transaction-safe, idempotent server-side expiry sweep (FOR UPDATE SKIP LOCKED).
 * Automatically:
 *  1. Marks overdue ACTIVE subscriptions as EXPIRED.
 *  2. Disables all ACTIVE paid placements linked to expired subscriptions or past expiry_date.
 *  3. Updates astrologers.ad_status = 'EXPIRED' when no remaining active subscription exists.
 */
export async function runAstrologerSubscriptionExpirySweep(
  db: DatabaseClient,
  triggerSource: 'SCHEDULER' | 'INTERNAL_JOB' | 'ADMIN_MANUAL' = 'SCHEDULER',
  actorStaff: AuthenticatedStaffContext | null = null
): Promise<ExpirySweepResult> {
  const result = await db.withTransaction(async (tx) => {
    // 1. Lock and expire overdue ACTIVE subscriptions (SKIP LOCKED prevents concurrent duplicate work)
    const expiredSubs = await tx.query<{ id: string; astrologer_id: string }>(
      `WITH due AS (
         SELECT id, astrologer_id
         FROM astrologer_subscriptions
         WHERE subscription_status = 'ACTIVE'
           AND expiry_date <= NOW()
         FOR UPDATE SKIP LOCKED
       )
       UPDATE astrologer_subscriptions s
       SET subscription_status = 'EXPIRED', updated_at = NOW()
       FROM due
       WHERE s.id = due.id
       RETURNING s.id, s.astrologer_id`
    );

    const expiredSubIds = expiredSubs.rows.map((r) => r.id);
    const affectedAstrologerIds = new Set<string>(expiredSubs.rows.map((r) => r.astrologer_id));

    // 2. Expire placements linked to expired subscriptions OR whose own expiry_date <= NOW()
    const expiredPlacements = await tx.query<{ id: string; astrologer_id: string }>(
      `WITH due_p AS (
         SELECT id, astrologer_id
         FROM astrologer_placements
         WHERE status = 'ACTIVE'
           AND (
             expiry_date <= NOW()
             OR ($1::uuid[] IS NOT NULL AND cardinality($1::uuid[]) > 0 AND subscription_id = ANY($1::uuid[]))
           )
         FOR UPDATE SKIP LOCKED
       )
       UPDATE astrologer_placements p
       SET status = 'EXPIRED', updated_at = NOW()
       FROM due_p
       WHERE p.id = due_p.id
       RETURNING p.id, p.astrologer_id`,
      [expiredSubIds]
    );

    for (const p of expiredPlacements.rows) {
      affectedAstrologerIds.add(p.astrologer_id);
    }

    // Also detect any astrologers whose legacy ad_expires_at passed without an active subscription
    const legacyDue = await tx.query<{ id: string }>(
      `SELECT a.id
       FROM astrologers a
       WHERE a.ad_status = 'ACTIVE'
         AND a.ad_expires_at IS NOT NULL
         AND a.ad_expires_at <= NOW()
         AND NOT EXISTS (
           SELECT 1 FROM astrologer_subscriptions s
           WHERE s.astrologer_id = a.id
             AND s.subscription_status = 'ACTIVE'
             AND s.expiry_date > NOW()
         )`
    );
    for (const r of legacyDue.rows) affectedAstrologerIds.add(r.id);

    // 3. Recompute ad_status & premium_badge for affected astrologers
    let updatedAstrologersCount = 0;
    for (const astId of affectedAstrologerIds) {
      const activeCheck = await tx.query<{
        id: string;
        plan_id: string | null;
        expiry_date: string;
        features_snapshot: Record<string, boolean> | null;
      }>(
        `SELECT id, plan_id, expiry_date, features_snapshot
         FROM astrologer_subscriptions
         WHERE astrologer_id = $1
           AND subscription_status = 'ACTIVE'
           AND expiry_date > NOW()
         ORDER BY expiry_date DESC
         LIMIT 1`,
        [astId]
      );

      if (activeCheck.rows[0]) {
        const sub = activeCheck.rows[0];
        const hasPremium = Boolean(sub.features_snapshot?.PREMIUM_BADGE);
        await tx.query(
          `UPDATE astrologers
           SET ad_status = 'ACTIVE', ad_plan_id = COALESCE($2, ad_plan_id),
               ad_expires_at = $3, premium_badge = $4, updated_at = NOW()
           WHERE id = $1`,
          [astId, sub.plan_id, sub.expiry_date, hasPremium]
        );
      } else {
        const upd = await tx.query(
          `UPDATE astrologers
           SET ad_status = 'EXPIRED', premium_badge = FALSE, updated_at = NOW()
           WHERE id = $1 AND ad_status <> 'EXPIRED'`,
          [astId]
        );
        if ((upd.rowCount ?? 0) > 0) updatedAstrologersCount += 1;
      }
    }

    if (expiredSubs.rows.length > 0 || expiredPlacements.rows.length > 0 || updatedAstrologersCount > 0) {
      await bumpContentVersion(tx, actorStaff?.staffId ?? null);
      await writeAdminAuditLog(
        tx,
        actorStaff,
        'astrologers',
        'SUBSCRIPTION_EXPIRY_SWEEP',
        `${triggerSource}: expired ${expiredSubs.rows.length} subscriptions, ${expiredPlacements.rows.length} placements, updated ${updatedAstrologersCount} astrologers`,
        'SUCCESS',
        {
          triggerSource,
          expiredSubscriptionsCount: expiredSubs.rows.length,
          expiredPlacementsCount: expiredPlacements.rows.length,
          updatedAstrologersCount,
        }
      );
    }

    return {
      expiredSubscriptionsCount: expiredSubs.rows.length,
      expiredPlacementsCount: expiredPlacements.rows.length,
      updatedAstrologersCount,
      ranAt: new Date().toISOString(),
    };
  });

  return result;
}
