import React from 'react';
import type { RasiCode } from '@mithra/types';

export const WESTERN_RASI_NAMES: Record<RasiCode, string> = {
  1: 'Aries',
  2: 'Taurus',
  3: 'Gemini',
  4: 'Cancer',
  5: 'Leo',
  6: 'Virgo',
  7: 'Libra',
  8: 'Scorpio',
  9: 'Sagittarius',
  10: 'Capricorn',
  11: 'Aquarius',
  12: 'Pisces',
};

/**
 * Rich sculpted-gold SVG Zodiac illustrations for all 12 Rasis
 * Shared across Home Page (12 Rasi Cards) and Horoscope (Rasi Palan) Page.
 */
export function GoldenZodiacEmblem({
  code,
  size = 46,
  uidPrefix = 'z',
}: {
  code: RasiCode;
  size?: number;
  uidPrefix?: string;
}) {
  const gradId = `${uidPrefix}Gold-${code}-${size}`;
  const darkId = `${uidPrefix}Dark-${code}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.42)]"
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="45%" stopColor="#F2C94C" />
          <stop offset="100%" stopColor="#B88214" />
        </linearGradient>
        <linearGradient id={darkId} x1="16" y1="14" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6B639" />
          <stop offset="100%" stopColor="#8C5F0B" />
        </linearGradient>
      </defs>

      {/* 1. Mesham (Ram) */}
      {code === 1 && (
        <g>
          <path d="M22 24C10 14 6 26 14 34C10 28 14 22 21 26" stroke={`url(#${gradId})`} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M42 24C54 14 58 26 50 34C54 28 50 22 43 26" stroke={`url(#${gradId})`} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M22 22C24 16 40 16 42 22L40 42C38 50 35 54 32 54C29 54 26 50 24 42L22 22Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.4" />
          <circle cx="27" cy="31" r="2.2" fill="#073623" />
          <circle cx="37" cy="31" r="2.2" fill="#073623" />
          <path d="M28 45Q32 48 36 45" stroke="#073623" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* 2. Rishabam (Bull) */}
      {code === 2 && (
        <g>
          <path d="M21 22C13 18 11 10 16 8C16 14 20 17 25 19" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.2" />
          <path d="M43 22C51 18 53 10 48 8C48 14 44 17 39 19" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.2" />
          <path d="M20 22C20 17 44 17 44 22L42 40C41 49 37 54 32 54C27 54 23 49 22 40L20 22Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.4" />
          <ellipse cx="32" cy="45" rx="9" ry="6" fill={`url(#${darkId})`} />
          <circle cx="26.5" cy="30" r="2.2" fill="#073623" />
          <circle cx="37.5" cy="30" r="2.2" fill="#073623" />
          <circle cx="29" cy="45" r="1.4" fill="#073623" />
          <circle cx="35" cy="45" r="1.4" fill="#073623" />
        </g>
      )}

      {/* 3. Mithunam (Twins) */}
      {code === 3 && (
        <g>
          <circle cx="22" cy="22" r="9" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <path d="M11 50C12 39 16 34 22 34C28 34 31 39 32 50H11Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <circle cx="42" cy="22" r="9" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <path d="M32 50C33 39 36 34 42 34C48 34 52 39 53 50H32Z" fill={`url(#${darkId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <circle cx="19.5" cy="21" r="1.3" fill="#073623" />
          <circle cx="24.5" cy="21" r="1.3" fill="#073623" />
          <circle cx="39.5" cy="21" r="1.3" fill="#073623" />
          <circle cx="44.5" cy="21" r="1.3" fill="#073623" />
        </g>
      )}

      {/* 4. Kadagam (Crab) */}
      {code === 4 && (
        <g>
          <path d="M22 25C14 20 12 12 19 11C18 15 21 17 25 21" stroke={`url(#${gradId})`} strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M42 25C50 20 52 12 45 11C46 15 43 17 39 21" stroke={`url(#${gradId})`} strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M16 34L9 37M17 40L10 46M20 45L15 52M48 34L55 37M47 40L54 46M44 45L49 52" stroke={`url(#${gradId})`} strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="32" cy="36" rx="16" ry="12" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.5" />
          <circle cx="26" cy="27" r="2.2" fill="#FFF5B8" stroke="#7A4F06" />
          <circle cx="38" cy="27" r="2.2" fill="#FFF5B8" stroke="#7A4F06" />
          <path d="M24 38Q32 42 40 38" stroke="#7A4F06" strokeWidth="1.5" fill="none" />
        </g>
      )}

      {/* 5. Simmam (Lion) */}
      {code === 5 && (
        <g>
          <circle cx="32" cy="32" r="22" fill={`url(#${darkId})`} stroke="#FFF5B8" strokeWidth="1.4" strokeDasharray="5 2.5" />
          <circle cx="32" cy="32" r="14.5" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <circle cx="26.5" cy="29" r="2.2" fill="#073623" />
          <circle cx="37.5" cy="29" r="2.2" fill="#073623" />
          <polygon points="32,33 28.5,38 35.5,38" fill="#7A4F06" />
          <path d="M27 42Q32 45 37 42" stroke="#073623" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </g>
      )}

      {/* 6. Kanni (Maiden) */}
      {code === 6 && (
        <g>
          <path d="M18 32C18 16 24 10 32 10C40 10 46 16 46 32C46 42 44 48 48 52H16C20 48 18 42 18 32Z" fill={`url(#${darkId})`} stroke="#7A4F06" strokeWidth="1.2" />
          <ellipse cx="32" cy="25" rx="9.5" ry="11" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.2" />
          <path d="M19 52C21 43 26 39 32 39C38 39 43 43 45 52H19Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.2" />
          <circle cx="28.5" cy="24" r="1.4" fill="#073623" />
          <circle cx="35.5" cy="24" r="1.4" fill="#073623" />
          <circle cx="32" cy="20" r="1.2" fill="#B91C1C" />
        </g>
      )}

      {/* 7. Thulam (Scales) */}
      {code === 7 && (
        <g>
          <rect x="30" y="12" width="4" height="38" rx="2" fill={`url(#${gradId})`} />
          <rect x="19" y="48" width="26" height="5" rx="2.5" fill={`url(#${gradId})`} />
          <rect x="10" y="18" width="44" height="3.8" rx="1.9" fill={`url(#${gradId})`} />
          <path d="M14 21L9 35H21L16 21M48 21L43 35H55L50 21" stroke="#F4DA84" strokeWidth="1.8" />
          <path d="M7 35C8 41 12 43 15 43C18 43 22 41 23 35H7Z" fill={`url(#${gradId})`} />
          <path d="M41 35C42 41 46 43 49 43C52 43 56 41 57 35H41Z" fill={`url(#${gradId})`} />
          <circle cx="32" cy="11" r="3" fill="#FFF5B8" />
        </g>
      )}

      {/* 8. Viruchigam (Scorpion) */}
      {code === 8 && (
        <g>
          <path d="M23 22C15 17 14 10 21 10M41 22C49 17 50 10 43 10" stroke={`url(#${gradId})`} strokeWidth="4" strokeLinecap="round" fill="none" />
          <ellipse cx="32" cy="28" rx="8.5" ry="12" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <path d="M24 26L15 29M24 31L15 36M25 36L18 42M40 26L49 29M40 31L49 36M39 36L46 42" stroke={`url(#${gradId})`} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M32 40C32 48 36 54 44 52C49 50 49 44 45 43" stroke={`url(#${gradId})`} strokeWidth="4" strokeLinecap="round" fill="none" />
          <circle cx="44" cy="42" r="2.2" fill="#FFF5B8" />
        </g>
      )}

      {/* 9. Dhanusu (Bow & Arrow) */}
      {code === 9 && (
        <g>
          <path d="M18 14C38 14 48 26 48 48" stroke={`url(#${gradId})`} strokeWidth="4.8" strokeLinecap="round" fill="none" />
          <line x1="18" y1="14" x2="48" y2="48" stroke="#FFF5B8" strokeWidth="1.6" />
          <line x1="14" y1="50" x2="50" y2="14" stroke={`url(#${gradId})`} strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="52,12 41,14 50,23" fill="#FFF5B8" />
        </g>
      )}

      {/* 10. Magaram (Capricorn) */}
      {code === 10 && (
        <g>
          <path d="M26 18C20 10 13 10 12 16M38 18C44 10 51 10 52 16" stroke={`url(#${gradId})`} strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M23 20C25 15 39 15 41 20L39 42C38 49 35 54 32 54C29 54 26 49 25 42L23 20Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.4" />
          <circle cx="27.5" cy="29" r="2" fill="#073623" />
          <circle cx="36.5" cy="29" r="2" fill="#073623" />
          <path d="M29 52L32 58L35 52" fill={`url(#${darkId})`} />
        </g>
      )}

      {/* 11. Kumbam (Water Pot) */}
      {code === 11 && (
        <g>
          <g transform="rotate(-24 34 26)">
            <rect x="27" y="10" width="14" height="5" rx="2.5" fill={`url(#${gradId})`} />
            <path d="M25 15C19 20 18 32 23 39C26 43 42 43 45 39C50 32 49 20 43 15H25Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.4" />
          </g>
          <path d="M18 38C15 44 15 51 20 55M24 40C22 46 23 52 28 56M30 42C29 48 31 53 35 56" stroke="#93C5FD" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}

      {/* 12. Meenam (Twin Fish) */}
      {code === 12 && (
        <g>
          <path d="M14 26C16 14 28 10 38 15C30 18 26 24 27 32C22 33 17 31 14 26Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <polygon points="14,26 8,21 9,32" fill={`url(#${darkId})`} />
          <path d="M50 38C48 50 36 54 26 49C34 46 38 40 37 32C42 31 47 33 50 38Z" fill={`url(#${gradId})`} stroke="#7A4F06" strokeWidth="1.3" />
          <polygon points="50,38 56,43 55,32" fill={`url(#${darkId})`} />
          <circle cx="28" cy="18" r="1.6" fill="#073623" />
          <circle cx="36" cy="46" r="1.6" fill="#073623" />
        </g>
      )}
    </svg>
  );
}
