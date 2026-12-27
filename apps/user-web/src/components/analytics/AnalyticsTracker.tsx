import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { VaishyuAnalyticsClient } from '@mithra/analytics-sdk';
import { resolveMithraPageName } from '@mithra/shared-utils';

/**
 * Self-Hosted Enterprise Website & Capacitor Android Analytics Tracker.
 *
 * - Powered exclusively by our self-hosted Node.js + Fastify + MySQL Analytics Backend (`services/analytics-api`).
 * - Zero Supabase Realtime, zero Firebase Analytics, zero mandatory Google Analytics.
 * - Website: SPA route views, landing pages, referrer/UTM, 30s active-tab heartbeat, sendBeacon session_end.
 * - Capacitor Android: persistent anonymous installId, appVersion, app_launch/foreground/background lifecycle,
 *   screen views, session duration, foreground-only heartbeat (never tracks in background).
 * - Duplicate page view protection, Admin/Staff traffic exclusion, and defensive error handling.
 */
export function AnalyticsTracker() {
  const location = useLocation();
  const clientRef = useRef<VaishyuAnalyticsClient | null>(null);

  if (!clientRef.current) {
    clientRef.current = new VaishyuAnalyticsClient({
      appVersion: '2.0.0',
      resolvePageName: resolveMithraPageName,
    });
  }

  // Start lifecycle listeners + 30s active-only heartbeat once
  useEffect(() => {
    const client = clientRef.current;
    if (!client) return;
    client.start();
    return () => {
      client.stop();
    };
  }, []);

  // Track SPA & Capacitor Android screen navigation cleanly with duplicate protection
  useEffect(() => {
    try {
      clientRef.current?.trackPageView(location.pathname || '/', location.search || '');
    } catch {
      // Never impact Calendar / Panchangam UX
    }
  }, [location.pathname, location.search]);

  return null;
}
