/**
 * Mithra Tamil Calendar — Central Backend REST API Server
 * Single Shared Backend connecting:
 *   1. User Website (apps/user-web)
 *   2. Android App (apps/mobile — Capacitor com.mithra.tamilcalendar)
 *   3. Admin Panel (apps/admin-web)
 *
 * Ready for Google Cloud Run deployment (PORT=8080) with Cloud SQL PostgreSQL 16 + Firebase Auth.
 */
import http from 'node:http';
import { URL } from 'node:url';
import { repo, nowIstString, todayIstDate } from './repository.mjs';
import {
  resolveStaffContext,
  signLocalToken,
  staffHasPermission,
  verifyBearerToken,
} from './auth.mjs';

const PORT = Number(process.env.PORT || 8085);
const HOST = process.env.HOST || '0.0.0.0';

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Mithra-Staff-Id, X-Mithra-Platform, X-Mithra-Session-Id'
  );
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function requireStaffPerm(req, res, authClaims, moduleKey, action) {
  const staffHeader = req.headers['x-mithra-staff-id'];
  const ctx = resolveStaffContext(repo.data, authClaims, typeof staffHeader === 'string' ? staffHeader : undefined);
  if (!ctx) {
    sendJson(res, 401, { error: 'Unauthorized: valid staff session required' });
    return null;
  }
  if (moduleKey && action && !staffHasPermission(ctx, moduleKey, action)) {
    repo.addAudit(ctx, moduleKey, `DENIED_${action.toUpperCase()}`, `Role ${ctx.role.name} lacked ${moduleKey}:${action}`, 'DENIED');
    repo.save(false);
    sendJson(res, 403, { error: `403 Forbidden: Missing permission ${moduleKey}:${action}` });
    return null;
  }
  return ctx;
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method || 'GET';

  try {
    // ========================================================================
    // HEALTH CHECK (Cloud Run Readiness Probe)
    // ========================================================================
    if (pathname === '/health' && method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        service: 'mithra-central-api',
        storageMode: repo.mode,
        authMode: process.env.AUTH_MODE || 'local-dev',
        contentVersion: repo.data.contentVersion,
        updatedAt: repo.data.updatedAt,
      });
    }

    const authClaims = await verifyBearerToken(req.headers.authorization);

    // ========================================================================
    // 1. PUBLIC ENDPOINTS (Shared Live Data for Website & Android App)
    // ========================================================================
    if (pathname === '/api/v1/public/bootstrap' && method === 'GET') {
      const publicYears = repo.data.calendarYears.filter(
        (y) => y.status === 'PUBLISHED' || y.status === 'ARCHIVED'
      );
      const activeAstrologers = repo.data.astrologers.filter(
        (a) => a.verificationStatus === 'APPROVED' && a.adStatus === 'ACTIVE'
      );
      return sendJson(res, 200, {
        contentVersion: repo.data.contentVersion,
        updatedAt: repo.data.updatedAt,
        settings: repo.data.settings,
        calendarYears: publicYears,
        panchangamOverrides: repo.data.panchangamOverrides,
        horoscopeOverrides: repo.data.horoscopeOverrides,
        astrologers: activeAstrologers,
        customHolidays: repo.data.customHolidays,
        customMuhurthams: repo.data.customMuhurthams,
        unpublishedIds: repo.data.unpublishedIds,
        subscriptionPlan: repo.data.subscriptionPlan,
        adConfig: repo.data.adConfig,
        mithraAds: repo.data.mithraAds,
      });
    }

    if (pathname === '/api/v1/public/astrologers' && method === 'GET') {
      const active = repo.data.astrologers.filter(
        (a) => a.verificationStatus === 'APPROVED' && a.adStatus === 'ACTIVE'
      );
      return sendJson(res, 200, { contentVersion: repo.data.contentVersion, items: active });
    }

    const astClickMatch = pathname.match(/^\/api\/v1\/public\/astrologers\/([^/]+)\/click$/);
    if (astClickMatch && method === 'POST') {
      const id = decodeURIComponent(astClickMatch[1]);
      const body = await readJsonBody(req);
      const kind = body.kind === 'call' ? 'call' : 'whatsapp';
      const target = repo.data.astrologers.find((a) => a.id === id);
      if (!target) return sendJson(res, 404, { error: 'Astrologer not found' });
      if (kind === 'whatsapp') target.whatsappClicks = (target.whatsappClicks || 0) + 1;
      else target.callClicks = (target.callClicks || 0) + 1;
      repo.save(false);
      return sendJson(res, 200, { ok: true, whatsappClicks: target.whatsappClicks, callClicks: target.callClicks });
    }

    if (pathname === '/api/v1/public/astrologers/register' && method === 'POST') {
      const body = await readJsonBody(req);
      if (!body?.name?.en || !body?.mobile) {
        return sendJson(res, 400, { error: 'Astrologer name and mobile are required' });
      }
      const created = {
        ...body,
        id: `ast-${Date.now()}`,
        verificationStatus: 'PENDING',
        adStatus: 'PENDING_PAYMENT',
        impressions: 0,
        whatsappClicks: 0,
        callClicks: 0,
        createdAt: todayIstDate(),
        isDemoData: true,
      };
      repo.data.astrologers.unshift(created);
      repo.save(true);
      return sendJson(res, 201, { ok: true, astrologer: created });
    }

    if (pathname === '/api/v1/public/analytics/heartbeat' && method === 'POST') {
      const body = await readJsonBody(req);
      const sessionId = String(body.sessionId || '');
      if (!/^anon_[a-zA-Z0-9_-]{8,64}$/.test(sessionId)) {
        return sendJson(res, 400, { error: 'Invalid anonymous session ID' });
      }
      const platform = body.platform === 'ANDROID_APP' ? 'ANDROID_APP' : 'WEBSITE';
      const existing = repo.data.analyticsSessions[sessionId];
      repo.data.analyticsSessions[sessionId] = {
        sessionId,
        platform,
        currentRoute: String(body.route || '/').slice(0, 120),
        currentPageName: String(body.pageName || 'Home').slice(0, 80),
        startedAt: existing?.startedAt || nowIstString(),
        lastActiveAt: nowIstString(),
        lastHeartbeatMs: Date.now(),
      };
      repo.save(false);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/v1/public/analytics/pageview' && method === 'POST') {
      const body = await readJsonBody(req);
      repo.data.analyticsPageViews.push({
        id: `pv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        sessionId: String(body.sessionId || 'anon_unknown'),
        platform: body.platform === 'ANDROID_APP' ? 'ANDROID_APP' : 'WEBSITE',
        route: String(body.route || '/').slice(0, 120),
        pageName: String(body.pageName || 'Home').slice(0, 80),
        dateIst: todayIstDate(),
        timestamp: nowIstString(),
      });
      if (repo.data.analyticsPageViews.length > 5000) {
        repo.data.analyticsPageViews = repo.data.analyticsPageViews.slice(-5000);
      }
      repo.save(false);
      return sendJson(res, 200, { ok: true });
    }

    // ========================================================================
    // 2. USER AUTH & ACCOUNT ENDPOINTS (/api/v1/auth/* & /api/v1/me/*)
    // ========================================================================
    if (pathname === '/api/v1/auth/otp/verify' && method === 'POST') {
      const body = await readJsonBody(req);
      const mobile = String(body.mobile || '').replace(/\D/g, '').slice(-10);
      const otp = String(body.otp || '').trim();
      if (!/^[6-9]\d{9}$/.test(mobile)) {
        return sendJson(res, 400, { error: 'Valid 10-digit Indian mobile number required' });
      }
      if ((process.env.AUTH_MODE || 'local-dev') === 'local-dev' && otp !== '123456') {
        return sendJson(res, 401, { error: 'Invalid OTP code (Use 123456 in local dev preview)' });
      }

      let user = repo.data.users.find((u) => u.mobile === mobile);
      const platform = req.headers['x-mithra-platform'] === 'ANDROID_APP' ? 'Android App' : 'Mobile Web';
      if (!user) {
        user = {
          id: `usr-${Date.now()}`,
          name: String(body.name || 'Mithra User').trim(),
          mobile,
          rasiCode: body.rasiCode ? Number(body.rasiCode) : undefined,
          nakshatraCode: body.nakshatraCode ? Number(body.nakshatraCode) : undefined,
          dob: body.dob || undefined,
          locationId: body.locationId || 'pollachi',
          state: 'Tamil Nadu',
          district: 'Coimbatore',
          city: 'Pollachi',
          accountStatus: 'ACTIVE',
          registrationSource: platform,
          deviceType: platform === 'Android App' ? 'Android' : 'Web',
          lastActiveAt: nowIstString(),
          language: body.language === 'en' ? 'en' : 'ta',
          notificationPrefs: { dailyPanchangam: true, festivals: true, chandrashtamam: true, premiumHoroscope: true },
          deletionRequested: false,
          createdAt: todayIstDate(),
          isDemoData: true,
        };
        repo.data.users.unshift(user);
      } else {
        if (body.name && String(body.name).trim()) user.name = String(body.name).trim();
        if (body.rasiCode) user.rasiCode = Number(body.rasiCode);
        if (body.nakshatraCode) user.nakshatraCode = Number(body.nakshatraCode);
        if (body.locationId) user.locationId = body.locationId;
        user.lastActiveAt = nowIstString();
      }
      repo.save(false);

      const token = signLocalToken({ kind: 'user', userId: user.id, mobile: user.mobile });
      return sendJson(res, 200, { ok: true, token, user });
    }

    if (pathname === '/api/v1/me/profile' && method === 'PATCH') {
      if (!authClaims || authClaims.kind !== 'user') return sendJson(res, 401, { error: 'User login required' });
      const body = await readJsonBody(req);
      const user = repo.data.users.find((u) => u.id === authClaims.userId);
      if (!user) return sendJson(res, 404, { error: 'User not found' });
      Object.assign(user, {
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.rasiCode !== undefined ? { rasiCode: body.rasiCode } : {}),
        ...(body.nakshatraCode !== undefined ? { nakshatraCode: body.nakshatraCode } : {}),
        ...(body.locationId ? { locationId: body.locationId } : {}),
        ...(body.birthDetails ? { birthDetails: { ...user.birthDetails, ...body.birthDetails } } : {}),
        ...(body.notificationPrefs ? { notificationPrefs: { ...user.notificationPrefs, ...body.notificationPrefs } } : {}),
        lastActiveAt: nowIstString(),
      });
      repo.save(false);
      return sendJson(res, 200, { ok: true, user });
    }

    if (pathname === '/api/v1/me/account-deletion' && method === 'POST') {
      if (!authClaims || authClaims.kind !== 'user') return sendJson(res, 401, { error: 'User login required' });
      const body = await readJsonBody(req);
      const user = repo.data.users.find((u) => u.id === authClaims.userId);
      if (!user) return sendJson(res, 404, { error: 'User not found' });
      const now = new Date();
      const purge = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const rec = {
        ticketId: `DEL-${Math.floor(100000 + Math.random() * 899999)}`,
        userId: user.id,
        reason: String(body.reason || 'User requested'),
        notes: String(body.notes || ''),
        submittedAt: nowIstString(),
        scheduledPurgeDate: purge.toISOString().slice(0, 10),
        status: 'GRACE_PERIOD',
      };
      user.deletionRequested = true;
      repo.data.deletionRequests = [rec, ...repo.data.deletionRequests.filter((d) => d.userId !== user.id)];
      repo.save(false);
      return sendJson(res, 201, { ok: true, deletionRequest: rec });
    }

    if (pathname === '/api/v1/me/account-deletion' && method === 'DELETE') {
      if (!authClaims || authClaims.kind !== 'user') return sendJson(res, 401, { error: 'User login required' });
      const user = repo.data.users.find((u) => u.id === authClaims.userId);
      if (user) user.deletionRequested = false;
      repo.data.deletionRequests = repo.data.deletionRequests.filter((d) => d.userId !== authClaims.userId);
      repo.save(false);
      return sendJson(res, 200, { ok: true });
    }

    // ========================================================================
    // 3. ADMIN PANEL ENDPOINTS (/api/v1/admin/* — RBAC + AUDIT LOGGED)
    // ========================================================================
    if (pathname === '/api/v1/admin/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      const staff =
        repo.data.staffUsers.find((u) => u.email === body.email && u.status === 'ACTIVE') ||
        repo.data.staffUsers[0];
      const role = repo.data.roles.find((r) => r.id === staff.roleId);
      staff.lastLogin = nowIstString();
      repo.save(false);
      const token = signLocalToken({ kind: 'staff', staffId: staff.id, email: staff.email, roleId: staff.roleId });
      return sendJson(res, 200, { ok: true, token, staff, role });
    }

    if (pathname === '/api/v1/admin/state' && method === 'GET') {
      const ctx = requireStaffPerm(req, res, authClaims, 'dashboard', 'view');
      if (!ctx) return;
      return sendJson(res, 200, {
        contentVersion: repo.data.contentVersion,
        updatedAt: repo.data.updatedAt,
        currentStaff: ctx.staff,
        currentRole: ctx.role,
        users: repo.data.users,
        deletionRequests: repo.data.deletionRequests,
        astrologers: repo.data.astrologers,
        calendarYears: repo.data.calendarYears,
        panchangamOverrides: repo.data.panchangamOverrides,
        horoscopeOverrides: repo.data.horoscopeOverrides,
        customHolidays: repo.data.customHolidays,
        customMuhurthams: repo.data.customMuhurthams,
        unpublishedIds: repo.data.unpublishedIds,
        subscriptionPlan: repo.data.subscriptionPlan,
        payments: repo.data.payments,
        campaigns: repo.data.campaigns,
        roles: repo.data.roles,
        staffUsers: repo.data.staffUsers,
        auditLogs: repo.data.auditLogs,
        settings: repo.data.settings,
        adConfig: repo.data.adConfig,
        mithraAds: repo.data.mithraAds,
        analyticsLive: repo.getLiveAnalyticsSnapshot(),
      });
    }

    // Admin Create Astrologer -> Immediately Visible on Website & Android App!
    if (pathname === '/api/v1/admin/astrologers' && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'astrologers', 'create');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const created = {
        ...body,
        id: body.id || `ast-${Date.now()}`,
        verificationStatus: body.verificationStatus || 'APPROVED',
        adStatus: body.adStatus || 'ACTIVE',
        impressions: body.impressions ?? 0,
        whatsappClicks: body.whatsappClicks ?? 0,
        callClicks: body.callClicks ?? 0,
        createdAt: todayIstDate(),
        isDemoData: true,
      };
      repo.data.astrologers.unshift(created);
      repo.addAudit(ctx, 'astrologers', 'CREATE_ASTROLOGER', `Added astrologer ${created.name?.en || created.id}`);
      repo.save(true);
      return sendJson(res, 201, { ok: true, astrologer: created, contentVersion: repo.data.contentVersion });
    }

    const astActionMatch = pathname.match(/^\/api\/v1\/admin\/astrologers\/([^/]+)\/(approve|reject)$/);
    if (astActionMatch && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'astrologers', 'approve');
      if (!ctx) return;
      const id = decodeURIComponent(astActionMatch[1]);
      const action = astActionMatch[2];
      const body = await readJsonBody(req);
      const ast = repo.data.astrologers.find((a) => a.id === id);
      if (!ast) return sendJson(res, 404, { error: 'Astrologer not found' });
      if (action === 'approve') {
        ast.verificationStatus = 'APPROVED';
        ast.adStatus = 'ACTIVE';
        ast.adExpiresAt = '2027-06-30';
        ast.certificates = (ast.certificates || []).map((c) => ({ ...c, verified: true }));
        repo.addAudit(ctx, 'astrologers', 'APPROVE_ASTROLOGER', `Approved astrologer ${ast.name?.en || id}`);
      } else {
        ast.verificationStatus = 'REJECTED';
        ast.adStatus = 'NONE';
        ast.rejectionReason = String(body.reason || 'Certificate verification failed');
        repo.addAudit(ctx, 'astrologers', 'REJECT_ASTROLOGER', `Rejected astrologer ${ast.name?.en || id}`);
      }
      repo.save(true);
      return sendJson(res, 200, { ok: true, astrologer: ast, contentVersion: repo.data.contentVersion });
    }

    // Admin Update Panchangam Override -> Immediately Reflected on Website & Android App!
    if (pathname === '/api/v1/admin/panchangam/override' && method === 'PUT') {
      const ctx = requireStaffPerm(req, res, authClaims, 'panchangam', 'edit');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const date = String(body.date || '');
      const locationId = String(body.locationId || 'pollachi');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return sendJson(res, 400, { error: 'Valid YYYY-MM-DD date required' });
      }
      const key = `${date}::${locationId}`;
      repo.data.panchangamOverrides[key] = {
        ...(repo.data.panchangamOverrides[key] || {}),
        ...body.patch,
        updatedAt: nowIstString(),
        updatedBy: ctx.staff.name,
      };
      repo.addAudit(ctx, 'panchangam', 'OVERRIDE_PANCHANGAM', `Updated Panchangam for ${date} (${locationId})`);
      repo.save(true);
      return sendJson(res, 200, {
        ok: true,
        key,
        override: repo.data.panchangamOverrides[key],
        contentVersion: repo.data.contentVersion,
      });
    }

    // Admin Update Rasi Prediction -> Immediately Reflected on Website & Android App!
    if (pathname === '/api/v1/admin/horoscopes/override' && method === 'PUT') {
      const ctx = requireStaffPerm(req, res, authClaims, 'horoscope', 'edit');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const period = String(body.period || 'daily');
      const rasiCode = Number(body.rasiCode);
      if (!rasiCode || rasiCode < 1 || rasiCode > 12) {
        return sendJson(res, 400, { error: 'Valid rasiCode (1-12) required' });
      }
      const key = `${period}::${rasiCode}`;
      repo.data.horoscopeOverrides[key] = {
        ...(repo.data.horoscopeOverrides[key] || {}),
        ...body.patch,
        updatedAt: nowIstString(),
      };
      repo.addAudit(ctx, 'horoscope', 'UPDATE_HOROSCOPE', `Updated ${period} horoscope for Rasi #${rasiCode}`);
      repo.save(true);
      return sendJson(res, 200, {
        ok: true,
        key,
        override: repo.data.horoscopeOverrides[key],
        contentVersion: repo.data.contentVersion,
      });
    }

    // Admin Calendar Year Lifecycle
    if (pathname === '/api/v1/admin/calendar/years' && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'calendar', 'create');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const year = Number(body.year);
      if (!year || year < 2020 || year > 2150) return sendJson(res, 400, { error: 'Invalid calendar year' });
      if (!repo.data.calendarYears.some((y) => y.year === year)) {
        repo.data.calendarYears.push({
          year,
          status: 'DRAFT',
          tamilYearSpan: body.tamilYearSpan || { ta: `${year}`, en: `${year}` },
          daysCount: (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365,
          calculationCompleted: false,
          validationCompleted: false,
          engineVersion: '1.0.0',
          isDemoData: true,
        });
        repo.data.calendarYears.sort((a, b) => a.year - b.year);
      }
      repo.addAudit(ctx, 'calendar', 'CREATE_YEAR', `Created calendar year ${year} (DRAFT)`);
      repo.save(true);
      return sendJson(res, 201, { ok: true, calendarYears: repo.data.calendarYears });
    }

    const calActionMatch = pathname.match(/^\/api\/v1\/admin\/calendar\/years\/(\d{4})\/(calculate|validate|publish|archive)$/);
    if (calActionMatch && method === 'POST') {
      const action = calActionMatch[2];
      const perm = action === 'publish' || action === 'archive' ? 'publish' : 'edit';
      const ctx = requireStaffPerm(req, res, authClaims, 'calendar', perm);
      if (!ctx) return;
      const year = Number(calActionMatch[1]);
      const rec = repo.data.calendarYears.find((y) => y.year === year);
      if (!rec) return sendJson(res, 404, { error: 'Calendar year not found' });
      if (action === 'calculate') {
        rec.calculationCompleted = true;
        rec.status = 'CALCULATED';
      } else if (action === 'validate') {
        rec.validationCompleted = true;
        rec.status = 'VALIDATED';
      } else if (action === 'publish') {
        if (!rec.calculationCompleted || !rec.validationCompleted) {
          return sendJson(res, 400, { error: 'Year must complete calculation and validation before publishing' });
        }
        rec.status = 'PUBLISHED';
      } else if (action === 'archive') {
        rec.status = 'ARCHIVED';
      }
      repo.addAudit(ctx, 'calendar', `${action.toUpperCase()}_YEAR`, `Updated calendar year ${year} -> ${rec.status}`);
      repo.save(true);
      return sendJson(res, 200, { ok: true, year: rec, contentVersion: repo.data.contentVersion });
    }

    // Admin Cultural Events & Holidays
    if (pathname === '/api/v1/admin/holidays' && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'calendar', 'create');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const item = { ...body, id: body.id || `hol-${Date.now()}`, isDemoData: true };
      repo.data.customHolidays.unshift(item);
      repo.addAudit(ctx, 'calendar', 'ADD_HOLIDAY', `Added holiday ${item.name?.en || item.date}`);
      repo.save(true);
      return sendJson(res, 201, { ok: true, holiday: item });
    }

    if (pathname === '/api/v1/admin/muhurthams' && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'muhurtham', 'create');
      if (!ctx) return;
      const body = await readJsonBody(req);
      const item = { ...body, id: body.id || `muh-${Date.now()}`, published: body.published ?? true, isDemoData: true };
      repo.data.customMuhurthams.unshift(item);
      repo.addAudit(ctx, 'muhurtham', 'ADD_MUHURTHAM', `Added Muhurtham on ${item.date}`);
      repo.save(true);
      return sendJson(res, 201, { ok: true, muhurtham: item });
    }

    const toggleCulturalMatch = pathname.match(/^\/api\/v1\/admin\/(muhurtham|festival|vratham|gochara)\/([^/]+)\/toggle$/);
    if (toggleCulturalMatch && method === 'POST') {
      const kind = toggleCulturalMatch[1];
      const modMap = { muhurtham: 'muhurtham', festival: 'vratham_festivals', vratham: 'vratham_festivals', gochara: 'gochara' };
      const ctx = requireStaffPerm(req, res, authClaims, modMap[kind], 'publish');
      if (!ctx) return;
      const id = decodeURIComponent(toggleCulturalMatch[2]);
      const list = repo.data.unpublishedIds[kind] || [];
      const exists = list.includes(id);
      repo.data.unpublishedIds[kind] = exists ? list.filter((x) => x !== id) : [...list, id];
      repo.addAudit(ctx, modMap[kind], 'TOGGLE_PUBLISH', `Toggled ${kind} ${id} -> ${exists ? 'PUBLISHED' : 'DRAFT'}`);
      repo.save(true);
      return sendJson(res, 200, { ok: true, unpublishedIds: repo.data.unpublishedIds });
    }

    // Admin User Account Management & Deletion Processing
    const userDelMatch = pathname.match(/^\/api\/v1\/admin\/users\/([^/]+)\/process-deletion$/);
    if (userDelMatch && method === 'POST') {
      const ctx = requireStaffPerm(req, res, authClaims, 'users', 'delete');
      if (!ctx) return;
      const userId = decodeURIComponent(userDelMatch[1]);
      repo.data.users = repo.data.users.filter((u) => u.id !== userId);
      repo.data.deletionRequests = repo.data.deletionRequests.map((d) =>
        d.userId === userId ? { ...d, status: 'COMPLETED', completedAt: nowIstString() } : d
      );
      repo.addAudit(ctx, 'users', 'PROCESS_DELETION', `Completed account deletion for ${userId}`);
      repo.save(true);
      return sendJson(res, 200, { ok: true });
    }

    // Admin Settings, Subscription Plan, Google Ads, Mithra Ads
    if (pathname === '/api/v1/admin/settings' && method === 'PUT') {
      const ctx = requireStaffPerm(req, res, authClaims, 'settings', 'edit');
      if (!ctx) return;
      const body = await readJsonBody(req);
      repo.data.settings = { ...repo.data.settings, ...body };
      repo.addAudit(ctx, 'settings', 'UPDATE_SETTINGS', 'Updated global system settings');
      repo.save(true);
      return sendJson(res, 200, { ok: true, settings: repo.data.settings, contentVersion: repo.data.contentVersion });
    }

    if (pathname === '/api/v1/admin/advertisement' && method === 'PUT') {
      const ctx = requireStaffPerm(req, res, authClaims, 'ad_management', 'edit');
      if (!ctx) return;
      const body = await readJsonBody(req);
      repo.data.adConfig = body;
      repo.addAudit(ctx, 'ad_management', 'UPDATE_AD_CONFIG', 'Updated Google AdSense / AdMob configuration');
      repo.save(true);
      return sendJson(res, 200, { ok: true, contentVersion: repo.data.contentVersion });
    }

    if (pathname === '/api/v1/admin/mithra-ads' && method === 'PUT') {
      const ctx = requireStaffPerm(req, res, authClaims, 'mithra_ads', 'edit');
      if (!ctx) return;
      const body = await readJsonBody(req);
      repo.data.mithraAds = body;
      repo.addAudit(ctx, 'mithra_ads', 'SYNC_MITHRA_ADS', 'Updated Mithra Ads Manager state');
      repo.save(true);
      return sendJson(res, 200, { ok: true, contentVersion: repo.data.contentVersion });
    }

    return sendJson(res, 404, { error: `Route not found: ${method} ${pathname}` });
  } catch (err) {
    console.error('[api] Error:', err);
    return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[mithra-central-api] Listening on http://${HOST}:${PORT} (mode=${repo.mode}, version=${repo.data.contentVersion})`);
});
