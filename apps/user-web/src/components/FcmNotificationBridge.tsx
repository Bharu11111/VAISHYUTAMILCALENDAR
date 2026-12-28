import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import {
  type ForegroundPushPayload,
  registerAndroidFcmDeviceIfNative,
  setFcmUiHandlers,
} from '../lib/firebase';

/**
 * Lightweight native-only FCM bridge:
 *  - Attaches foreground & tap-navigation listeners on Android cold start
 *  - Shows an in-app emerald/gold banner when a notification arrives in foreground
 *  - Navigates cleanly to `data.route` (default `/notifications`) on notification tap
 *  - Never touches OTP, Panchangam, Calendar, or Horoscope logic
 */
export function FcmNotificationBridge() {
  const navigate = useNavigate();
  const [banner, setBanner] = useState<ForegroundPushPayload | null>(null);

  useEffect(() => {
    setFcmUiHandlers({
      onForeground: (payload) => {
        setBanner(payload);
      },
      onTapNavigate: (route) => {
        setBanner(null);
        navigate(route);
      },
    });
    void registerAndroidFcmDeviceIfNative();

    return () => {
      setFcmUiHandlers({ onForeground: null, onTapNavigate: null });
    };
  }, [navigate]);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), 8000);
    return () => window.clearTimeout(timer);
  }, [banner]);

  if (!banner) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-3 right-3 top-3 z-[9999] mx-auto max-w-md rounded-2xl border-2 border-[#D4AF37] bg-[#073623] p-3 text-white shadow-2xl"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/20 text-[#F6DC84]">
          <Bell className="h-4 w-4" />
        </span>
        <button
          type="button"
          onClick={() => {
            const target = banner.route;
            setBanner(null);
            navigate(target);
          }}
          className="min-w-0 flex-1 text-left"
        >
          <div className="truncate font-serif text-sm font-extrabold text-[#F6DC84]">
            {banner.title}
          </div>
          {banner.body && (
            <div className="mt-0.5 line-clamp-2 text-xs leading-snug text-white/95">
              {banner.body}
            </div>
          )}
        </button>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => setBanner(null)}
          className="rounded-lg p-1 text-white/75 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
