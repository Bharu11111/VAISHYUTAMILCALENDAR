import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DatabaseClient } from '../db/pool.js';
import {
  bumpContentVersion,
  createAuthGuards,
  writeAdminAuditLog,
} from '../middleware/auth.js';
import type { FirebaseService } from '../services/firebase.js';
import type { StorageService } from '../services/gcs.js';
import {
  AppError,
  ok,
  paginationSchema,
  parseOrThrow,
  resolveIstDateRange,
  todayIstDate,
  toPaginationMeta,
} from '../utils/http.js';

export function registerAdminCoreRoutes(
  app: FastifyInstance,
  db: DatabaseClient,
  guards: ReturnType<typeof createAuthGuards>,
  firebase: FirebaseService,
  storage: StorageService
) {
  // 1. Authenticated Staff Context & Permission Matrix
  app.get('/api/v1/admin/me', async (req) => {
    const staff = await guards.resolveStaffAuth(req);
    await db.query(`UPDATE staff_users SET last_login_at = NOW() WHERE id = $1`, [staff.staffId]);
    return ok(staff);
  });

  // 2. Admin Dashboard with Global IST Date Filter
  app.get(
    '/api/v1/admin/dashboard',
    { preHandler: guards.requireStaffPermission('dashboard', 'view') },
    async (req) => {
      const query = parseOrThrow(
        z.object({
          range: z
            .enum(['today', 'yesterday', 'last_7_days', 'this_month', 'last_month', 'this_year', 'custom'])
            .default('this_month'),
          from: z.string().optional(),
          to: z.string().optional(),
        }),
        req.query
      );
      const { fromDateIst, toDateIst } = resolveIstDateRange(query.range, query.from, query.to);
      const today = todayIstDate();

      const [summaryRes, trendRes, geoRes] = await Promise.all([
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE account_status <> 'DELETED')::int AS total_users,
             COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = $3::date)::int AS today_registrations,
             COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = ($3::date - 1))::int AS yesterday_registrations,
             COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date >= ($3::date - 6))::int AS last_7_days_registrations,
             COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date)::int AS range_registrations,
             COUNT(*) FILTER (WHERE account_status = 'ACTIVE')::int AS active_users,
             COUNT(*) FILTER (WHERE account_status IN ('SUSPENDED', 'DELETION_PENDING'))::int AS inactive_users,
             COUNT(*) FILTER (WHERE (last_active_at AT TIME ZONE 'Asia/Kolkata')::date = $3::date)::int AS daily_active_users
           FROM users`,
          [fromDateIst, toDateIst, today]
        ),
        db.query(
          `SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS date_ist, COUNT(*)::int AS registrations
           FROM users
           WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           GROUP BY 1 ORDER BY 1 ASC`,
          [fromDateIst, toDateIst]
        ),
        db.query(
          `SELECT p.state, p.district, COUNT(*)::int AS users_count
           FROM user_profiles p
           JOIN users u ON u.id = p.user_id
           WHERE (u.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $1::date AND $2::date
           GROUP BY p.state, p.district
           ORDER BY users_count DESC
           LIMIT 15`,
          [fromDateIst, toDateIst]
        ),
      ]);

      return ok({
        dateRange: { preset: query.range, fromDateIst, toDateIst, timezone: 'Asia/Kolkata' },
        kpis: summaryRes.rows[0],
        dailyRegistrationTrend: trendRes.rows,
        locationStats: geoRes.rows,
      });
    }
  );

  // 3. Paginated & Filtered Users Directory
  app.get(
    '/api/v1/admin/users',
    { preHandler: guards.requireStaffPermission('users', 'view') },
    async (req) => {
      const query = parseOrThrow(
        paginationSchema.extend({
          range: z
            .enum(['all', 'today', 'yesterday', 'last_7_days', 'this_month', 'last_month', 'this_year', 'custom'])
            .default('all'),
          from: z.string().optional(),
          to: z.string().optional(),
          status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETION_PENDING']).optional(),
          state: z.string().max(60).optional(),
          district: z.string().max(60).optional(),
          city: z.string().max(60).optional(),
          deviceType: z.enum(['Android', 'iOS', 'Web']).optional(),
          q: z.string().max(80).optional(),
        }),
        req.query
      );

      const params: unknown[] = [];
      const conditions: string[] = [`u.account_status <> 'DELETED'`];

      if (query.range !== 'all') {
        const { fromDateIst, toDateIst } = resolveIstDateRange(query.range, query.from, query.to);
        params.push(fromDateIst, toDateIst);
        conditions.push(
          `(u.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN $${params.length - 1}::date AND $${params.length}::date`
        );
      }
      if (query.status) {
        params.push(query.status);
        conditions.push(`u.account_status = $${params.length}`);
      }
      if (query.state) {
        params.push(query.state);
        conditions.push(`LOWER(p.state) = LOWER($${params.length})`);
      }
      if (query.district) {
        params.push(query.district);
        conditions.push(`LOWER(p.district) = LOWER($${params.length})`);
      }
      if (query.city) {
        params.push(query.city);
        conditions.push(`LOWER(p.city) = LOWER($${params.length})`);
      }
      if (query.deviceType) {
        params.push(query.deviceType);
        conditions.push(`u.device_type = $${params.length}`);
      }
      if (query.q && query.q.trim()) {
        params.push(`%${query.q.trim()}%`);
        conditions.push(`(p.display_name ILIKE $${params.length} OR u.mobile_e164 ILIKE $${params.length})`);
      }

      const where = conditions.join(' AND ');
      const offset = (query.page - 1) * query.limit;

      const [rowsRes, countRes] = await Promise.all([
        db.query(
          `SELECT u.id, p.display_name, u.mobile_e164, u.account_status, u.registration_source,
                  u.device_type, p.state, p.district, p.city, p.rasi_code, p.nakshatra_code,
                  u.created_at, u.last_active_at
           FROM users u
           JOIN user_profiles p ON p.user_id = u.id
           WHERE ${where}
           ORDER BY u.created_at DESC
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, query.limit, offset]
        ),
        db.query<{ total: string }>(
          `SELECT COUNT(*)::text AS total FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE ${where}`,
          params
        ),
      ]);

      return ok(rowsRes.rows, {
        pagination: toPaginationMeta(query.page, query.limit, Number(countRes.rows[0]?.total ?? 0)),
      });
    }
  );

  // 3b. Single User Full Details & Account Status Toggle
  app.get(
    '/api/v1/admin/users/:id',
    { preHandler: guards.requireStaffPermission('users', 'view') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const [userRes, entRes, delRes, fbRes] = await Promise.all([
        db.query(
          `SELECT u.id, u.mobile_e164, u.account_status, u.registration_source, u.device_type,
                  u.archive_account_ref, u.last_login_at, u.last_active_at, u.created_at,
                  p.display_name, p.preferred_language, p.default_location_id,
                  p.state, p.district, p.city, p.rasi_code, p.nakshatra_code, p.gender,
                  (b.user_id IS NOT NULL) AS has_birth_details
           FROM users u
           JOIN user_profiles p ON p.user_id = u.id
           LEFT JOIN user_birth_details b ON b.user_id = u.id
           WHERE u.id = $1`,
          [id]
        ),
        db.query(`SELECT * FROM user_entitlements WHERE user_id = $1 ORDER BY ends_at_utc DESC`, [id]),
        db.query(`SELECT * FROM user_account_deletion_requests WHERE user_id = $1 ORDER BY submitted_at DESC`, [id]),
        db.query(`SELECT * FROM user_feedback_tickets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`, [id]),
      ]);
      if (!userRes.rows[0]) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      return ok({
        user: userRes.rows[0],
        entitlements: entRes.rows,
        deletionRequests: delRes.rows,
        feedbackTickets: fbRes.rows,
      });
    }
  );

  app.patch(
    '/api/v1/admin/users/:id/status',
    { preHandler: guards.requireStaffPermission('users', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(z.object({ accountStatus: z.enum(['ACTIVE', 'SUSPENDED']) }), req.body);

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE users SET account_status = $2 WHERE id = $1 AND account_status <> 'DELETED'
           RETURNING id, account_status, updated_at`,
          [id, body.accountStatus]
        );
        if (!res.rows[0]) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
        await writeAdminAuditLog(tx, req.staffAuth!, 'users', 'UPDATE_USER_STATUS', `Set user ${id} -> ${body.accountStatus}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // 3c. Support & Feedback Tickets Management
  app.get(
    '/api/v1/admin/feedback',
    { preHandler: guards.requireStaffPermission('users', 'view') },
    async (req) => {
      const query = parseOrThrow(
        paginationSchema.extend({ status: z.enum(['PENDING', 'REVIEWED', 'RESOLVED']).optional() }),
        req.query
      );
      const params: unknown[] = [];
      const where = query.status ? (params.push(query.status), `status = $1`) : 'TRUE';
      const offset = (query.page - 1) * query.limit;
      const [rows, cnt] = await Promise.all([
        db.query(`SELECT * FROM user_feedback_tickets WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, query.limit, offset]),
        db.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM user_feedback_tickets WHERE ${where}`, params),
      ]);
      return ok(rows.rows, { pagination: toPaginationMeta(query.page, query.limit, Number(cnt.rows[0]?.total ?? 0)) });
    }
  );

  app.patch(
    '/api/v1/admin/feedback/:id',
    { preHandler: guards.requireStaffPermission('users', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(z.object({ status: z.enum(['PENDING', 'REVIEWED', 'RESOLVED']) }), req.body);
      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(`UPDATE user_feedback_tickets SET status = $2 WHERE id = $1 RETURNING *`, [id, body.status]);
        if (!res.rows[0]) throw new AppError(404, 'TICKET_NOT_FOUND', 'Feedback ticket not found');
        await writeAdminAuditLog(tx, req.staffAuth!, 'users', 'UPDATE_FEEDBACK', `Ticket ${id} -> ${body.status}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // 4. Process Account Deletion (Admin Action — Preserves Legal Payment Archive!)
  app.post(
    '/api/v1/admin/users/:id/process-deletion',
    { preHandler: guards.requireStaffPermission('users', 'delete') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const userRes = await db.query<{ firebase_uid: string | null; archive_account_ref: string }>(
        `SELECT firebase_uid, archive_account_ref FROM users WHERE id = $1`,
        [id]
      );
      if (!userRes.rows[0]) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

      const fbUid = userRes.rows[0].firebase_uid;
      await db.withTransaction(async (tx) => {
        await tx.query(
          `UPDATE user_account_deletion_requests
           SET status = 'COMPLETED', completed_at = NOW(), processed_by_staff_id = $2
           WHERE user_id = $1 AND status = 'GRACE_PERIOD'`,
          [id, req.staffAuth!.staffId]
        );
        // Delete PII tables via cascade while keeping payment_records_legal_archive intact
        await tx.query(`DELETE FROM users WHERE id = $1`, [id]);
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'users',
          'PROCESS_DELETION',
          `Completed permanent account deletion for archive_ref ${userRes.rows[0].archive_account_ref}`
        );
      });

      if (fbUid) {
        await firebase.deleteUser(fbUid).catch(() => {});
      }
      return ok({ deleted: true });
    }
  );

  // 5. Staff & RBAC Role Management
  app.get(
    '/api/v1/admin/staff',
    { preHandler: guards.requireStaffPermission('staff_permissions', 'view') },
    async () => {
      const [staffRes, rolesRes] = await Promise.all([
        db.query(
          `SELECT s.id, s.name, s.email, s.status, s.role_id, r.code AS role_code, r.name AS role_name, s.last_login_at, s.created_at
           FROM staff_users s JOIN staff_roles r ON r.id = s.role_id ORDER BY s.created_at ASC`
        ),
        db.query(`SELECT * FROM staff_roles ORDER BY code ASC`),
      ]);
      return ok({ staffUsers: staffRes.rows, roles: rolesRes.rows });
    }
  );

  app.post(
    '/api/v1/admin/staff',
    { preHandler: guards.requireStaffPermission('staff_permissions', 'create') },
    async (req, reply) => {
      const body = parseOrThrow(
        z.object({
          name: z.string().trim().min(2).max(80),
          email: z.string().trim().email(),
          password: z.string().min(8).max(128).optional(),
          roleId: z.string().uuid(),
        }),
        req.body
      );

      let firebaseUid: string | null = null;
      if (body.password) {
        try {
          const authRes = await firebase.createOrUpdateStaffAuthUser({
            email: body.email.toLowerCase(),
            password: body.password,
            displayName: body.name,
          });
          firebaseUid = authRes.uid;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Firebase Auth user creation failed.';
          throw new AppError(
            503,
            'FIREBASE_STAFF_CREATE_FAILED',
            `Could not create Firebase login account: ${msg}`
          );
        }
      }

      const created = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `INSERT INTO staff_users (firebase_uid, name, email, role_id)
           VALUES ($1, $2, LOWER($3), $4)
           ON CONFLICT (email) DO UPDATE SET
             firebase_uid = COALESCE(EXCLUDED.firebase_uid, staff_users.firebase_uid),
             name = EXCLUDED.name,
             role_id = EXCLUDED.role_id,
             status = 'ACTIVE',
             updated_at = NOW()
           RETURNING id, firebase_uid, name, email, role_id, status, last_login_at, created_at`,
          [firebaseUid, body.name, body.email, body.roleId]
        );
        await writeAdminAuditLog(
          tx,
          req.staffAuth!,
          'staff_permissions',
          'ADD_STAFF',
          `Created/updated staff ${body.email.toLowerCase()} (firebaseLinked=${Boolean(firebaseUid)})`
        );
        return res.rows[0];
      });

      return reply.code(201).send(ok(created));
    }
  );

  app.patch(
    '/api/v1/admin/staff/:id/password',
    { preHandler: guards.requireStaffPermission('staff_permissions', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({ newPassword: z.string().min(8).max(128) }),
        req.body
      );
      const staffRes = await db.query<{ id: string; email: string; firebase_uid: string | null }>(
        `SELECT id, email, firebase_uid FROM staff_users WHERE id = $1 LIMIT 1`,
        [id]
      );
      const staffRow = staffRes.rows[0];
      if (!staffRow) throw new AppError(404, 'STAFF_NOT_FOUND', 'Staff user not found');

      try {
        const updated = await firebase.updateStaffAuthPassword({
          uid: staffRow.firebase_uid,
          email: staffRow.email,
          newPassword: body.newPassword,
        });
        if (!staffRow.firebase_uid) {
          await db.query(`UPDATE staff_users SET firebase_uid = $2, updated_at = NOW() WHERE id = $1`, [
            staffRow.id,
            updated.uid,
          ]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Firebase password reset failed.';
        throw new AppError(503, 'FIREBASE_PASSWORD_RESET_FAILED', msg);
      }

      await writeAdminAuditLog(
        db,
        req.staffAuth!,
        'staff_permissions',
        'RESET_STAFF_PASSWORD',
        `Reset Firebase login password for ${staffRow.email}`
      );
      return ok({ updated: true, staffId: staffRow.id });
    }
  );

  app.patch(
    '/api/v1/admin/roles/:id/permissions',
    { preHandler: guards.requireStaffPermission('staff_permissions', 'edit') },
    async (req) => {
      const { id } = parseOrThrow(z.object({ id: z.string().uuid() }), req.params);
      const body = parseOrThrow(
        z.object({
          permissions: z.record(z.string(), z.array(z.string())).optional(),
          mithraAdsPermissions: z.array(z.string()).optional(),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE staff_roles
           SET permissions = COALESCE($2::jsonb, permissions),
               mithra_ads_permissions = COALESCE($3, mithra_ads_permissions)
           WHERE id = $1 RETURNING *`,
          [id, body.permissions ? JSON.stringify(body.permissions) : null, body.mithraAdsPermissions ?? null]
        );
        if (!res.rows[0]) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found');
        await writeAdminAuditLog(tx, req.staffAuth!, 'staff_permissions', 'UPDATE_ROLE_PERMS', `Updated role ${res.rows[0].code}`);
        return res.rows[0];
      });
      return ok(updated);
    }
  );

  // 6. Immutable Audit Logs
  app.get(
    '/api/v1/admin/audit-logs',
    { preHandler: guards.requireStaffPermission('staff_permissions', 'view') },
    async (req) => {
      const { page, limit } = parseOrThrow(paginationSchema, req.query);
      const offset = (page - 1) * limit;
      const [rows, cnt] = await Promise.all([
        db.query(`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset]),
        db.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM admin_audit_logs`),
      ]);
      return ok(rows.rows, { pagination: toPaginationMeta(page, limit, Number(cnt.rows[0]?.total ?? 0)) });
    }
  );

  // 7. System Settings
  app.get(
    '/api/v1/admin/settings',
    { preHandler: guards.requireStaffPermission('settings', 'view') },
    async () => {
      const res = await db.query(`SELECT * FROM system_settings WHERE id = 1`);
      return ok(res.rows[0] ?? null);
    }
  );

  app.put(
    '/api/v1/admin/settings',
    { preHandler: guards.requireStaffPermission('settings', 'edit') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          appName: z.object({ ta: z.string(), en: z.string() }).optional(),
          defaultLocationId: z.string().optional(),
          supportEmail: z.string().email().optional(),
          supportPhone: z.string().min(6).max(30).optional(),
          maintenanceMode: z.boolean().optional(),
          featureToggles: z.record(z.string(), z.boolean()).optional(),
          rollingWindowYears: z.coerce.number().int().min(1).max(30).optional(),
          allowLifetimeOnDemandCalendar: z.boolean().optional(),
          rollingSchedulerConfig: z.record(z.string(), z.unknown()).optional(),
        }),
        req.body
      );

      const updated = await db.withTransaction(async (tx) => {
        const res = await tx.query(
          `UPDATE system_settings
           SET app_name = COALESCE($1::jsonb, app_name),
               default_location_id = COALESCE($2, default_location_id),
               support_email = COALESCE($3, support_email),
               support_phone = COALESCE($4, support_phone),
               maintenance_mode = COALESCE($5, maintenance_mode),
               feature_toggles = COALESCE($6::jsonb, feature_toggles),
               rolling_window_years = COALESCE($7, rolling_window_years),
               allow_lifetime_on_demand_calendar = COALESCE($8, allow_lifetime_on_demand_calendar),
               rolling_scheduler_config = COALESCE($9::jsonb, rolling_scheduler_config),
               updated_by_staff_id = $10
           WHERE id = 1 RETURNING *`,
          [
            body.appName ? JSON.stringify(body.appName) : null,
            body.defaultLocationId ?? null,
            body.supportEmail ?? null,
            body.supportPhone ?? null,
            body.maintenanceMode ?? null,
            body.featureToggles ? JSON.stringify(body.featureToggles) : null,
            body.rollingWindowYears ?? null,
            body.allowLifetimeOnDemandCalendar ?? null,
            body.rollingSchedulerConfig ? JSON.stringify(body.rollingSchedulerConfig) : null,
            req.staffAuth!.staffId,
          ]
        );
        const contentVersion = await bumpContentVersion(tx, req.staffAuth!.staffId);
        await writeAdminAuditLog(tx, req.staffAuth!, 'settings', 'UPDATE_SETTINGS', 'Updated platform settings');
        return { settings: res.rows[0], contentVersion };
      });
      return ok(updated);
    }
  );

  // 8. Signed Cloud Storage Upload URL for Admin Media (Zero Local Disk Storage)
  app.post(
    '/api/v1/admin/media/signed-upload-url',
    { preHandler: guards.requireStaffPermission('dashboard', 'view') },
    async (req) => {
      const body = parseOrThrow(
        z.object({
          bucketKind: z.enum(['public_media', 'private_docs']),
          folder: z.enum(['astrologers', 'banners', 'temples', 'certificates']),
          fileName: z.string().min(3).max(120),
          contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
        }),
        req.body
      );
      const signed = await storage.createSignedUploadUrl(body);
      return ok(signed);
    }
  );
}
