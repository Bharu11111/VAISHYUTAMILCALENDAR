import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import type { createAuthGuards } from '../middleware/auth.js';
import type { FirebaseService } from '../services/firebase.js';
import type { StorageService } from '../services/gcs.js';
import { AppError, isoDateSchema, ok, paginationSchema, parseOrThrow, toPaginationMeta } from '../utils/http.js';

export function registerAuthAndUserRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  firebase: FirebaseService,
  storage: StorageService,
  authRateLimitMax: number
) {
  // 1. Exchange Verified Firebase Phone OTP ID Token -> Provision/Sync PostgreSQL User Session
  app.post(
    '/api/v1/auth/session',
    { config: { rateLimit: { max: authRateLimitMax, timeWindow: '1 minute' } } },
    async (req) => {
      const identity = await guards.verifyFirebaseRequest(req);
      const body = parseOrThrow(
        z.object({
          displayName: z.string().trim().min(2).max(80).optional(),
          preferredLanguage: z.enum(['ta', 'en']).optional(),
          locationId: z.string().min(2).max(60).optional(),
          rasiCode: z.number().int().min(1).max(12).optional(),
          nakshatraCode: z.number().int().min(1).max(27).optional(),
          platform: z.enum(['ANDROID_APP', 'MOBILE_WEB', 'DESKTOP_WEB']).optional(),
          deviceType: z.enum(['Android', 'iOS', 'Web']).optional(),
        }),
        req.body ?? {}
      );

      const sessionData = await db.withTransaction(async (tx) => {
        const existing = await tx.query<{
          id: string;
          account_status: string;
          archive_account_ref: string;
        }>(`SELECT id, account_status, archive_account_ref FROM users WHERE firebase_uid = $1 LIMIT 1`, [
          identity.uid,
        ]);

        let userId: string;
        let archiveRef: string;

        if (!existing.rows[0]) {
          archiveRef = `ARC-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
          const inserted = await tx.query<{ id: string }>(
            `INSERT INTO users (firebase_uid, mobile_e164, registration_source, device_type, archive_account_ref, last_login_at, last_active_at)
             VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
             RETURNING id`,
            [
              identity.uid,
              identity.phoneNumber ?? null,
              body.platform ?? (req.headers['x-vaishyu-platform'] === 'ANDROID_APP' ? 'ANDROID_APP' : 'MOBILE_WEB'),
              body.deviceType ?? (req.headers['x-vaishyu-platform'] === 'ANDROID_APP' ? 'Android' : 'Web'),
              archiveRef,
            ]
          );
          userId = inserted.rows[0].id;

          await tx.query(
            `INSERT INTO user_profiles (user_id, display_name, preferred_language, default_location_id, rasi_code, nakshatra_code)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              userId,
              body.displayName ?? 'Vaishyu User',
              body.preferredLanguage ?? 'ta',
              body.locationId ?? 'pollachi',
              body.rasiCode ?? null,
              body.nakshatraCode ?? null,
            ]
          );

          await tx.query(`INSERT INTO user_notification_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
            userId,
          ]);
        } else {
          if (existing.rows[0].account_status === 'SUSPENDED') {
            throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended.');
          }
          if (existing.rows[0].account_status === 'DELETED') {
            throw new AppError(403, 'ACCOUNT_DELETED', 'This account has been permanently deleted.');
          }
          userId = existing.rows[0].id;
          archiveRef = existing.rows[0].archive_account_ref;

          await tx.query(
            `UPDATE users
             SET mobile_e164 = COALESCE($1, mobile_e164), last_login_at = NOW(), last_active_at = NOW()
             WHERE id = $2`,
            [identity.phoneNumber ?? null, userId]
          );
        }

        const [profileRes, entRes] = await Promise.all([
          tx.query(
            `SELECT u.id, u.mobile_e164, u.account_status, u.created_at,
                    p.display_name, p.preferred_language, p.font_scale, p.default_location_id,
                    p.state, p.district, p.city, p.rasi_code, p.nakshatra_code, p.gender
             FROM users u
             JOIN user_profiles p ON p.user_id = u.id
             WHERE u.id = $1`,
            [userId]
          ),
          tx.query(
            `SELECT plan_code, entitlement_status, starts_at_utc, ends_at_utc
             FROM user_entitlements
             WHERE user_id = $1 AND entitlement_status = 'ACTIVE' AND ends_at_utc > NOW()
             ORDER BY ends_at_utc DESC`,
            [userId]
          ),
        ]);

        return {
          user: profileRes.rows[0],
          entitlements: entRes.rows,
          archiveAccountRef: archiveRef,
        };
      });

      return ok(sessionData);
    }
  );

  // 2. Secure Logout (Revokes Firebase Refresh Tokens & Deactivates Device Token)
  app.post('/api/v1/auth/logout', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(z.object({ fcmToken: z.string().min(10).optional() }), req.body ?? {});
    await firebase.revokeRefreshTokens(req.userAuth!.firebaseUid);
    if (body.fcmToken) {
      await db.query(`UPDATE user_devices SET is_active = FALSE WHERE user_id = $1 AND fcm_token = $2`, [
        req.userAuth!.userId,
        body.fcmToken,
      ]);
    }
    return ok({ loggedOut: true });
  });

  // 3. Authenticated User Full Account State
  app.get('/api/v1/me', { preHandler: guards.requireUserAuth }, async (req) => {
    const uid = req.userAuth!.userId;
    const [profileRes, birthRes, notifPrefRes, entRes, delRes] = await Promise.all([
      db.query(
        `SELECT u.id, u.mobile_e164, u.account_status, u.created_at, u.last_active_at,
                p.display_name, p.preferred_language, p.font_scale, p.default_location_id,
                p.state, p.district, p.city, p.rasi_code, p.nakshatra_code, p.gender
         FROM users u JOIN user_profiles p ON p.user_id = u.id
         WHERE u.id = $1`,
        [uid]
      ),
      db.query(`SELECT * FROM user_birth_details WHERE user_id = $1`, [uid]),
      db.query(`SELECT * FROM user_notification_preferences WHERE user_id = $1`, [uid]),
      db.query(
        `SELECT plan_code, entitlement_status, starts_at_utc, ends_at_utc
         FROM user_entitlements
         WHERE user_id = $1 AND entitlement_status = 'ACTIVE' AND ends_at_utc > NOW()`,
        [uid]
      ),
      db.query(
        `SELECT ticket_id, reason, status, submitted_at, scheduled_purge_at
         FROM user_account_deletion_requests
         WHERE user_id = $1 AND status = 'GRACE_PERIOD'
         ORDER BY submitted_at DESC LIMIT 1`,
        [uid]
      ),
    ]);

    return ok({
      profile: profileRes.rows[0] ?? null,
      birthDetails: birthRes.rows[0] ?? null,
      notificationPreferences: notifPrefRes.rows[0] ?? null,
      entitlements: entRes.rows,
      pendingDeletion: delRes.rows[0] ?? null,
    });
  });

  // 4. Update User Profile
  app.patch('/api/v1/me/profile', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(
      z.object({
        displayName: z.string().trim().min(2).max(80).optional(),
        preferredLanguage: z.enum(['ta', 'en']).optional(),
        fontScale: z.enum(['normal', 'large']).optional(),
        defaultLocationId: z.string().min(2).max(60).optional(),
        state: z.string().max(60).optional(),
        district: z.string().max(60).optional(),
        city: z.string().max(60).optional(),
        rasiCode: z.number().int().min(1).max(12).nullable().optional(),
        nakshatraCode: z.number().int().min(1).max(27).nullable().optional(),
        gender: z.enum(['male', 'female', 'other']).nullable().optional(),
      }),
      req.body
    );

    const res = await db.query(
      `UPDATE user_profiles
       SET display_name = COALESCE($2, display_name),
           preferred_language = COALESCE($3, preferred_language),
           font_scale = COALESCE($4, font_scale),
           default_location_id = COALESCE($5, default_location_id),
           state = COALESCE($6, state),
           district = COALESCE($7, district),
           city = COALESCE($8, city),
           rasi_code = CASE WHEN $9::boolean THEN $10 ELSE rasi_code END,
           nakshatra_code = CASE WHEN $11::boolean THEN $12 ELSE nakshatra_code END,
           gender = CASE WHEN $13::boolean THEN $14 ELSE gender END
       WHERE user_id = $1
       RETURNING *`,
      [
        req.userAuth!.userId,
        body.displayName ?? null,
        body.preferredLanguage ?? null,
        body.fontScale ?? null,
        body.defaultLocationId ?? null,
        body.state ?? null,
        body.district ?? null,
        body.city ?? null,
        body.rasiCode !== undefined,
        body.rasiCode ?? null,
        body.nakshatraCode !== undefined,
        body.nakshatraCode ?? null,
        body.gender !== undefined,
        body.gender ?? null,
      ]
    );
    await db.query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [req.userAuth!.userId]);
    return ok(res.rows[0]);
  });

  // 5. Upsert Private Birth Details (For Jathagam & Personalized Astrology)
  app.put('/api/v1/me/birth-details', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(
      z.object({
        birthDate: isoDateSchema,
        birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Expected HH:MM or HH:MM:SS'),
        birthPlaceName: z.string().trim().min(2).max(120),
        birthLatitude: z.number().min(-90).max(90),
        birthLongitude: z.number().min(-180).max(180),
        birthTimezone: z.string().min(3).max(60).default('Asia/Kolkata'),
        hasExactBirthTime: z.boolean().default(true),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO user_birth_details
         (user_id, birth_date, birth_time, birth_place_name, birth_latitude, birth_longitude, birth_timezone, has_exact_birth_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id) DO UPDATE SET
         birth_date = EXCLUDED.birth_date,
         birth_time = EXCLUDED.birth_time,
         birth_place_name = EXCLUDED.birth_place_name,
         birth_latitude = EXCLUDED.birth_latitude,
         birth_longitude = EXCLUDED.birth_longitude,
         birth_timezone = EXCLUDED.birth_timezone,
         has_exact_birth_time = EXCLUDED.has_exact_birth_time
       RETURNING *`,
      [
        req.userAuth!.userId,
        body.birthDate,
        body.birthTime,
        body.birthPlaceName,
        body.birthLatitude,
        body.birthLongitude,
        body.birthTimezone,
        body.hasExactBirthTime,
      ]
    );
    return ok(res.rows[0]);
  });

  // 6. Notification Preferences & FCM Device Token Registration
  app.patch('/api/v1/me/notifications/preferences', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(
      z.object({
        dailyPanchangam: z.boolean().optional(),
        festivals: z.boolean().optional(),
        vratham: z.boolean().optional(),
        chandrashtamam: z.boolean().optional(),
        premiumHoroscope: z.boolean().optional(),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO user_notification_preferences (user_id, daily_panchangam, festivals, vratham, chandrashtamam, premium_horoscope)
       VALUES ($1, COALESCE($2, TRUE), COALESCE($3, TRUE), COALESCE($4, TRUE), COALESCE($5, TRUE), COALESCE($6, TRUE))
       ON CONFLICT (user_id) DO UPDATE SET
         daily_panchangam = COALESCE($2, user_notification_preferences.daily_panchangam),
         festivals = COALESCE($3, user_notification_preferences.festivals),
         vratham = COALESCE($4, user_notification_preferences.vratham),
         chandrashtamam = COALESCE($5, user_notification_preferences.chandrashtamam),
         premium_horoscope = COALESCE($6, user_notification_preferences.premium_horoscope)
       RETURNING *`,
      [
        req.userAuth!.userId,
        body.dailyPanchangam ?? null,
        body.festivals ?? null,
        body.vratham ?? null,
        body.chandrashtamam ?? null,
        body.premiumHoroscope ?? null,
      ]
    );
    return ok(res.rows[0]);
  });

  app.post('/api/v1/me/devices', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(
      z.object({
        platform: z.enum(['WEBSITE', 'ANDROID_APP']),
        fcmToken: z.string().min(20).max(512),
        deviceLabel: z.string().max(100).default(''),
        appVersion: z.string().max(30).default('1.0'),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO user_devices (user_id, platform, fcm_token, device_label, app_version, is_active, last_seen_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
       ON CONFLICT (fcm_token) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         platform = EXCLUDED.platform,
         device_label = EXCLUDED.device_label,
         app_version = EXCLUDED.app_version,
         is_active = TRUE,
         last_seen_at = NOW()
       RETURNING id, platform, is_active, last_seen_at`,
      [req.userAuth!.userId, body.platform, body.fcmToken, body.deviceLabel, body.appVersion]
    );
    return ok(res.rows[0]);
  });

  app.delete('/api/v1/me/devices/:id', { preHandler: guards.requireUserAuth }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.query(`UPDATE user_devices SET is_active = FALSE WHERE id = $1 AND user_id = $2`, [
      id,
      req.userAuth!.userId,
    ]);
    return ok({ deactivated: true });
  });

  // 6b. Verified Mobile Number Change Request (15-min TTL)
  app.post('/api/v1/me/mobile-change/initiate', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        newMobileE164: z.string().regex(/^\+[1-9][0-9]{7,14}$/, 'Expected E.164 mobile number e.g. +919842211001'),
      }),
      req.body
    );

    const existing = await db.query<{ id: string }>(
      `SELECT id FROM users WHERE mobile_e164 = $1 AND id <> $2 LIMIT 1`,
      [body.newMobileE164, req.userAuth!.userId]
    );
    if (existing.rows[0]) {
      throw new AppError(409, 'MOBILE_IN_USE', 'This mobile number is already linked to another account.');
    }

    const res = await db.query(
      `INSERT INTO user_mobile_change_requests (user_id, old_mobile_e164, new_mobile_e164)
       VALUES ($1, $2, $3)
       RETURNING id, new_mobile_e164, status, expires_at, created_at`,
      [req.userAuth!.userId, req.userAuth!.mobileE164 ?? '', body.newMobileE164]
    );
    return reply.code(201).send(ok(res.rows[0]));
  });

  app.post('/api/v1/me/mobile-change/complete', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(z.object({ requestId: z.string().uuid() }), req.body);
    const verifiedPhone = req.firebaseIdentity?.phoneNumber;
    if (!verifiedPhone) {
      throw new AppError(400, 'FIREBASE_PHONE_REQUIRED', 'Re-authenticate with the new verified Firebase Phone OTP token first.');
    }

    const updated = await db.withTransaction(async (tx) => {
      const reqRes = await tx.query<{ id: string; new_mobile_e164: string; status: string; expires_at: string }>(
        `SELECT id, new_mobile_e164, status, expires_at
         FROM user_mobile_change_requests
         WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [body.requestId, req.userAuth!.userId]
      );
      const rec = reqRes.rows[0];
      if (!rec) throw new AppError(404, 'REQUEST_NOT_FOUND', 'Mobile change request not found.');
      if (rec.status !== 'PENDING' || new Date(rec.expires_at).getTime() <= Date.now()) {
        throw new AppError(400, 'REQUEST_EXPIRED', 'Mobile change request has expired. Please initiate again.');
      }
      if (rec.new_mobile_e164 !== verifiedPhone) {
        throw new AppError(403, 'PHONE_MISMATCH', 'Verified Firebase token phone number does not match requested number.');
      }

      await tx.query(`UPDATE users SET mobile_e164 = $1 WHERE id = $2`, [verifiedPhone, req.userAuth!.userId]);
      await tx.query(
        `UPDATE user_mobile_change_requests SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1`,
        [rec.id]
      );
      return { mobileE164: verifiedPhone, status: 'COMPLETED' };
    });

    return ok(updated);
  });

  // 7. Per-User Notification Inbox
  app.get('/api/v1/me/notifications', { preHandler: guards.requireUserAuth }, async (req) => {
    const { page, limit } = parseOrThrow(paginationSchema, req.query);
    const offset = (page - 1) * limit;
    const [itemsRes, countRes] = await Promise.all([
      db.query(
        `SELECT id, category, title, body, deep_link, is_read, read_at, created_at
         FROM user_notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [req.userAuth!.userId, limit, offset]
      ),
      db.query<{ total: string; unread: string }>(
        `SELECT COUNT(*)::text AS total, COUNT(*) FILTER (WHERE is_read = FALSE)::text AS unread
         FROM user_notifications WHERE user_id = $1`,
        [req.userAuth!.userId]
      ),
    ]);

    return ok(
      { items: itemsRes.rows, unreadCount: Number(countRes.rows[0]?.unread ?? 0) },
      { pagination: toPaginationMeta(page, limit, Number(countRes.rows[0]?.total ?? 0)) }
    );
  });

  app.patch('/api/v1/me/notifications/:id/read', { preHandler: guards.requireUserAuth }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.query(
      `UPDATE user_notifications SET is_read = TRUE, read_at = NOW() WHERE id = $1 AND user_id = $2`,
      [id, req.userAuth!.userId]
    );
    return ok({ read: true });
  });

  app.post('/api/v1/me/notifications/read-all', { preHandler: guards.requireUserAuth }, async (req) => {
    await db.query(
      `UPDATE user_notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = $1 AND is_read = FALSE`,
      [req.userAuth!.userId]
    );
    return ok({ allRead: true });
  });

  // 8. Saved Reminders & Favorites
  app.get('/api/v1/me/saved-records', { preHandler: guards.requireUserAuth }, async (req) => {
    const res = await db.query(
      `SELECT * FROM user_saved_records WHERE user_id = $1 ORDER BY target_date ASC NULLS LAST, created_at DESC`,
      [req.userAuth!.userId]
    );
    return ok(res.rows);
  });

  app.post('/api/v1/me/saved-records', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        recordType: z.enum(['birthday', 'anniversary', 'saved_date', 'favorite', 'note']),
        title: z.string().trim().min(1).max(120),
        targetDate: isoDateSchema.nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
        reminderEnabled: z.boolean().default(true),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO user_saved_records (user_id, record_type, title, target_date, notes, reminder_enabled)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.userAuth!.userId, body.recordType, body.title, body.targetDate ?? null, body.notes ?? null, body.reminderEnabled]
    );
    return reply.code(201).send(ok(res.rows[0]));
  });

  app.patch('/api/v1/me/saved-records/:id', { preHandler: guards.requireUserAuth }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    const body = parseOrThrow(
      z.object({
        title: z.string().trim().min(1).max(120).optional(),
        targetDate: isoDateSchema.nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
        reminderEnabled: z.boolean().optional(),
      }),
      req.body
    );

    const res = await db.query(
      `UPDATE user_saved_records
       SET title = COALESCE($3, title),
           target_date = CASE WHEN $4::boolean THEN $5 ELSE target_date END,
           notes = CASE WHEN $6::boolean THEN $7 ELSE notes END,
           reminder_enabled = COALESCE($8, reminder_enabled)
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [
        id,
        req.userAuth!.userId,
        body.title ?? null,
        body.targetDate !== undefined,
        body.targetDate ?? null,
        body.notes !== undefined,
        body.notes ?? null,
        body.reminderEnabled ?? null,
      ]
    );
    if (!res.rows[0]) throw new AppError(404, 'RECORD_NOT_FOUND', 'Saved record not found.');
    return ok(res.rows[0]);
  });

  app.delete('/api/v1/me/saved-records/:id', { preHandler: guards.requireUserAuth }, async (req) => {
    const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
    await db.query(`DELETE FROM user_saved_records WHERE id = $1 AND user_id = $2`, [id, req.userAuth!.userId]);
    return ok({ deleted: true });
  });

  app.get('/api/v1/me/favorites', { preHandler: guards.requireUserAuth }, async (req) => {
    const res = await db.query(`SELECT * FROM user_favorites WHERE user_id = $1 ORDER BY created_at DESC`, [
      req.userAuth!.userId,
    ]);
    return ok(res.rows);
  });

  app.put('/api/v1/me/favorites', { preHandler: guards.requireUserAuth }, async (req) => {
    const body = parseOrThrow(
      z.object({
        itemKey: z.string().min(2).max(120),
        kind: z.enum(['festival', 'nakshatra', 'rasi', 'muhurtham', 'temple', 'date']),
        titleTa: z.string().min(1).max(120),
        titleEn: z.string().min(1).max(120),
        subtitleTa: z.string().max(200).default(''),
        subtitleEn: z.string().max(200).default(''),
        routePath: z.string().min(1).max(200),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO user_favorites (user_id, item_key, kind, title_ta, title_en, subtitle_ta, subtitle_en, route_path)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, item_key) DO UPDATE SET
         title_ta = EXCLUDED.title_ta, title_en = EXCLUDED.title_en,
         subtitle_ta = EXCLUDED.subtitle_ta, subtitle_en = EXCLUDED.subtitle_en
       RETURNING *`,
      [req.userAuth!.userId, body.itemKey, body.kind, body.titleTa, body.titleEn, body.subtitleTa, body.subtitleEn, body.routePath]
    );
    return ok(res.rows[0]);
  });

  app.delete('/api/v1/me/favorites/:itemKey', { preHandler: guards.requireUserAuth }, async (req) => {
    const { itemKey } = parseOrThrow(z.object({ itemKey: z.string().min(1).max(120) }), req.params);
    await db.query(`DELETE FROM user_favorites WHERE user_id = $1 AND item_key = $2`, [req.userAuth!.userId, itemKey]);
    return ok({ deleted: true });
  });

  // 9. Personalized Daily Astrology Reports (Strictly Entitlement-Gated + 7-Day Expiry Enforced!)
  app.get('/api/v1/me/daily-reports', { preHandler: guards.requireUserAuth }, async (req) => {
    const entRes = await db.query(
      `SELECT id FROM user_entitlements
       WHERE user_id = $1
         AND plan_code IN ('DAILY_HOROSCOPE_30D', 'PERSONALIZED_DAILY_REPORT')
         AND entitlement_status = 'ACTIVE'
         AND ends_at_utc > NOW()
       LIMIT 1`,
      [req.userAuth!.userId]
    );
    if (!entRes.rows[0]) {
      throw new AppError(403, 'PREMIUM_ENTITLEMENT_REQUIRED', 'Active Daily Horoscope subscription required.');
    }

    const reports = await db.query(
      `SELECT id, report_date_ist, dasha_snapshot, gochara_snapshot, sections_payload,
              gcs_pdf_object_path, created_at, expires_at
       FROM personalized_daily_astrology_reports
       WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY report_date_ist DESC
       LIMIT 7`,
      [req.userAuth!.userId]
    );

    const enriched = await Promise.all(
      reports.rows.map(async (r) => ({
        ...r,
        pdfDownloadUrl: r.gcs_pdf_object_path
          ? await storage.createSignedDownloadUrl('ephemeral_reports', String(r.gcs_pdf_object_path), 300)
          : null,
      }))
    );

    return ok({ retentionDays: 7, reports: enriched });
  });

  // 10. Statutory Payment History & Order Creation (Linked via archive_account_ref)
  app.get('/api/v1/me/payments', { preHandler: guards.requireUserAuth }, async (req) => {
    const res = await db.query(
      `SELECT id, gateway_order_id, gateway_payment_id, service_type, amount_inr, currency,
              status, payment_method, tax_invoice_number, created_at
       FROM payment_records_legal_archive
       WHERE archive_account_ref = $1
       ORDER BY created_at DESC`,
      [req.userAuth!.archiveAccountRef]
    );
    return ok(res.rows);
  });

  app.post('/api/v1/payments/orders', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        serviceType: z.enum(['BIODATA_PDF', 'HOROSCOPE_SUBSCRIPTION', 'ASTROLOGER_AD']),
        amountInr: z.coerce.number().positive().max(100000),
        paymentMethod: z.string().max(40).default('UPI'),
      }),
      req.body
    );

    const gatewayOrderId = `order_vaishyu_${crypto.randomBytes(8).toString('hex')}`;
    const res = await db.query(
      `INSERT INTO payment_records_legal_archive
         (archive_account_ref, gateway_name, gateway_order_id, service_type, amount_inr, currency, status, payment_method)
       VALUES ($1, 'RAZORPAY', $2, $3, $4, 'INR', 'PENDING', $5)
       RETURNING id, gateway_order_id, service_type, amount_inr, currency, status, created_at`,
      [req.userAuth!.archiveAccountRef, gatewayOrderId, body.serviceType, body.amountInr, body.paymentMethod]
    );
    return reply.code(201).send(ok(res.rows[0]));
  });

  // 10b. Matrimonial Biodata PDF Orders
  app.get('/api/v1/me/biodata/orders', { preHandler: guards.requireUserAuth }, async (req) => {
    const res = await db.query(
      `SELECT id, language, profile_for, payment_status, paid_amount_inr, pdf_gcs_path, generated_at, created_at
       FROM biodata_orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.userAuth!.userId]
    );
    return ok(res.rows);
  });

  app.post('/api/v1/me/biodata/orders', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        language: z.enum(['ta', 'en']).default('ta'),
        profileFor: z.enum(['bride', 'groom']),
        draftPayload: z.record(z.string(), z.unknown()),
        photoGcsPath: z.string().max(300).optional(),
      }),
      req.body
    );

    const res = await db.query(
      `INSERT INTO biodata_orders (user_id, language, profile_for, draft_payload, photo_gcs_path, payment_status)
       VALUES ($1, $2, $3, $4::jsonb, $5, 'UNPAID')
       RETURNING id, language, profile_for, payment_status, created_at`,
      [req.userAuth!.userId, body.language, body.profileFor, JSON.stringify(body.draftPayload), body.photoGcsPath ?? null]
    );
    return reply.code(201).send(ok(res.rows[0]));
  });

  // 11. 7-Step Account Deletion Request & Grace-Period Cancellation (Google Play Compliant)
  app.post('/api/v1/me/account-deletion', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        reason: z.string().trim().min(3).max(200),
        notes: z.string().max(500).default(''),
      }),
      req.body
    );

    const ticketId = `DEL-${crypto.randomInt(100000, 999999)}`;
    const record = await db.withTransaction(async (tx) => {
      await tx.query(`UPDATE users SET account_status = 'DELETION_PENDING' WHERE id = $1`, [req.userAuth!.userId]);
      const inserted = await tx.query(
        `INSERT INTO user_account_deletion_requests (ticket_id, user_id, archive_account_ref, reason, notes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ticket_id, reason, status, submitted_at, scheduled_purge_at`,
        [ticketId, req.userAuth!.userId, req.userAuth!.archiveAccountRef, body.reason, body.notes]
      );
      return inserted.rows[0];
    });

    return reply.code(201).send(ok(record));
  });

  app.delete('/api/v1/me/account-deletion', { preHandler: guards.requireUserAuth }, async (req) => {
    await db.withTransaction(async (tx) => {
      await tx.query(
        `UPDATE user_account_deletion_requests SET status = 'CANCELLED'
         WHERE user_id = $1 AND status = 'GRACE_PERIOD'`,
        [req.userAuth!.userId]
      );
      await tx.query(`UPDATE users SET account_status = 'ACTIVE' WHERE id = $1 AND account_status = 'DELETION_PENDING'`, [
        req.userAuth!.userId,
      ]);
    });
    return ok({ cancelled: true });
  });

  // 12. User Feedback & Support Ticket
  app.post('/api/v1/me/feedback', { preHandler: guards.requireUserAuth }, async (req, reply) => {
    const body = parseOrThrow(
      z.object({
        category: z.enum(['CALENDAR_ACCURACY', 'PANCHANGAM_TIMING', 'BIODATA_PDF', 'APP_BUG', 'FEATURE_REQUEST', 'SUPPORT']),
        subject: z.string().trim().min(3).max(150),
        message: z.string().trim().min(10).max(2000),
      }),
      req.body
    );

    const profile = await db.query<{ display_name: string }>(
      `SELECT display_name FROM user_profiles WHERE user_id = $1`,
      [req.userAuth!.userId]
    );
    const res = await db.query(
      `INSERT INTO user_feedback_tickets (user_id, user_name, category, subject, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.userAuth!.userId, profile.rows[0]?.display_name ?? 'User', body.category, body.subject, body.message]
    );
    return reply.code(201).send(ok(res.rows[0]));
  });
}
