import { z } from 'zod';

// Shared Zod validation schemas for both User Web and Admin Web.
// Designed to mirror Phase 3 FastAPI Pydantic v2 models.

export const mobileOtpRequestSchema = z.object({
  mobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
});

export const initialRegistrationSchema = z.object({
  name: z.string().min(2, 'Name is required (min 2 characters)').max(80),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile number required'),
  otp: z.string().length(6, 'Enter the 6-digit demo OTP (123456)'),
  rasiCode: z.number().min(1).max(12).optional(),
  nakshatraCode: z.number().min(1).max(27).optional(),
  dob: z.string().optional(),
  locationId: z.string().optional(),
});

export const fullBirthDetailsSchema = z.object({
  dob: z.string().min(4, 'Date of birth is required for Jathagam'),
  birthTime: z.string().min(4, 'Exact birth time is required'),
  birthPlace: z.string().min(2, 'Birth place is required'),
  gender: z.enum(['male', 'female', 'other']).optional(),
});

export const biodataValidationSchema = z.object({
  language: z.enum(['ta', 'en']),
  profileFor: z.enum(['bride', 'groom']),
  personal: z.object({
    name: z.string().min(2, 'Full name is required'),
    gender: z.enum(['Female', 'Male']),
    dob: z.string().min(4, 'Date of birth is required'),
    age: z.string().min(1, 'Age is required'),
    birthTime: z.string().optional().default(''),
    birthPlace: z.string().optional().default(''),
    height: z.string().min(2, 'Height is required'),
    weight: z.string().optional().default(''),
    maritalStatus: z.string().min(2, 'Marital status is required'),
    physicalFitness: z.string().optional().default('Normal'),
    religion: z.string().min(2, 'Religion is required'),
    caste: z.string().optional().default(''),
    subCaste: z.string().optional().default(''),
    motherTongue: z.string().min(2, 'Mother tongue is required'),
    nationality: z.string().default('Indian'),
    currentLocation: z.string().min(2, 'Current location is required'),
    displayContactPhone: z.string().optional().default(''),
  }),
  horoscope: z.object({
    rasi: z.string().min(2, 'Rasi is required'),
    nakshatra: z.string().min(2, 'Nakshatra is required'),
    pada: z.string().optional().default(''),
    lagnam: z.string().optional().default(''),
    gothram: z.string().optional().default(''),
    kuladeivam: z.string().optional().default(''),
    rahuKetuDosham: z.string().optional().default('No'),
    saniDosham: z.string().optional().default('No'),
    otherNotes: z.string().max(180, 'Keep notes under 180 characters to fit 1 page').optional().default(''),
  }),
  education: z.object({
    education: z.string().min(2, 'Education is required'),
    degree: z.string().optional().default(''),
    occupation: z.string().min(2, 'Occupation is required'),
    company: z.string().optional().default(''),
    workLocation: z.string().optional().default(''),
    monthlyIncome: z.string().optional().default(''),
  }),
  family: z.object({
    fatherName: z.string().min(2, 'Father name is required'),
    fatherOccupation: z.string().optional().default(''),
    motherName: z.string().min(2, 'Mother name is required'),
    motherOccupation: z.string().optional().default(''),
    siblings: z.string().optional().default(''),
    familyStatus: z.string().optional().default('Middle Class'),
    familyType: z.string().optional().default('Nuclear'),
    familyLocation: z.string().min(2, 'Family location is required'),
  }),
});

export const astrologerRegistrationSchema = z.object({
  nameTa: z.string().min(2, 'Tamil name is required'),
  nameEn: z.string().min(2, 'English name is required'),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile number required'),
  whatsapp: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit WhatsApp number required'),
  state: z.string().min(2, 'State is required'),
  district: z.string().min(2, 'District is required'),
  city: z.string().min(2, 'City/Town is required'),
  qualification: z.string().min(2, 'Qualification is required'),
  experienceYears: z.coerce.number().min(1).max(70),
  services: z.array(z.string()).min(1, 'Select at least one astrology service'),
  languages: z.array(z.string()).min(1, 'Select at least one language'),
  about: z.string().min(20, 'Please provide at least 20 characters about your practice'),
});

export const adPlanSchema = z.object({
  nameEn: z.string().min(2),
  nameTa: z.string().min(2),
  priceInr: z.coerce.number().min(500, 'Minimum paid plan price is ₹500 (no free listing tier)'),
  durationDays: z.coerce.number().min(7).max(365),
  priority: z.coerce.number().min(1).max(100),
  maxSlots: z.coerce.number().min(1).max(500),
});

// Google AdSense & AdMob Strict ID Format Validators (Prevents fake/malformed IDs & script injection)
export const ADSENSE_PUBLISHER_ID_REGEX = /^ca-pub-\d{16}$/;
export const ADSENSE_AD_UNIT_SLOT_REGEX = /^\d{10}$/;
export const ADMOB_APP_ID_REGEX = /^ca-app-pub-\d{16}~\d{10}$/;
export const ADMOB_AD_UNIT_ID_REGEX = /^ca-app-pub-\d{16}\/\d{10}$/;

export function isValidAdSensePublisherId(val: string): boolean {
  return val === '' || ADSENSE_PUBLISHER_ID_REGEX.test(val.trim());
}

export function isValidAdSenseSlotId(val: string): boolean {
  return val === '' || ADSENSE_AD_UNIT_SLOT_REGEX.test(val.trim());
}

export function isValidAdMobAppId(val: string): boolean {
  return val === '' || ADMOB_APP_ID_REGEX.test(val.trim());
}

export function isValidAdMobUnitId(val: string): boolean {
  return val === '' || ADMOB_AD_UNIT_ID_REGEX.test(val.trim());
}

export function validateAdsTxtContent(content: string): { valid: boolean; error?: string } {
  const trimmed = content.trim();
  if (!trimmed) return { valid: true };
  if (/<script|<\/script|<iframe|javascript:/i.test(trimmed)) {
    return { valid: false, error: 'HTML or script tags are strictly forbidden in ads.txt / app-ads.txt.' };
  }
  const lines = trimmed.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(',').map((p) => p.trim());
    if (parts.length < 3 || parts.length > 4) {
      return {
        valid: false,
        error: `Line ${i + 1}: Expected IAB ads.txt format (domain, publisher_id, DIRECT|RESELLER[, cert_id]).`,
      };
    }
    if (!['DIRECT', 'RESELLER'].includes(parts[2].toUpperCase())) {
      return {
        valid: false,
        error: `Line ${i + 1}: Relationship field must be DIRECT or RESELLER.`,
      };
    }
  }
  return { valid: true };
}

// Google Analytics 4 & Live Presence Validation
export const GA4_MEASUREMENT_ID_REGEX = /^G-[A-Z0-9]{10}$/;
export const ANONYMOUS_SESSION_ID_REGEX = /^anon_[a-zA-Z0-9_-]{12,64}$/;

export function isValidGa4MeasurementId(val: string): boolean {
  return val === '' || GA4_MEASUREMENT_ID_REGEX.test(val.trim().toUpperCase());
}

export function isValidAnonymousSessionId(val: string): boolean {
  return ANONYMOUS_SESSION_ID_REGEX.test(val.trim());
}

// ============================================================================
// MITHRA ADS MANAGER VALIDATORS (Banner security, safe CTA URLs, IST dates)
// ============================================================================

export const ALLOWED_BANNER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_BANNER_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateBannerUpload(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  if (/\.(html?|js|mjs|cjs|svg|php|exe|sh)$/i.test(lowerName)) {
    return {
      valid: false,
      error: 'HTML, JavaScript, SVG, and executable files are strictly forbidden as ad banners.',
    };
  }
  if (!(ALLOWED_BANNER_MIME_TYPES as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, and WebP banner images are permitted.',
    };
  }
  if (file.size <= 0 || file.size > MAX_BANNER_FILE_BYTES) {
    return {
      valid: false,
      error: 'Banner image must be between 1 byte and 2 MB.',
    };
  }
  return { valid: true };
}

export function validateMithraAdDestination(
  ctaType: 'WHATSAPP_ENQUIRY' | 'CALL_NOW' | 'VISIT_WEBSITE' | 'GET_DIRECTIONS' | 'CUSTOM_URL',
  destination: string
): { valid: boolean; sanitized?: string; error?: string } {
  const trimmed = destination.trim();
  if (!trimmed) return { valid: false, error: 'CTA destination is required.' };
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return { valid: false, error: 'Unsafe URI scheme blocked.' };
  }

  if (ctaType === 'WHATSAPP_ENQUIRY' || ctaType === 'CALL_NOW') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      return { valid: false, error: 'Enter a valid 10–13 digit phone / WhatsApp number.' };
    }
    return { valid: true, sanitized: digits };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Destination URL must start with https:// or http://' };
    }
    return { valid: true, sanitized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid URL starting with https://' };
  }
}

export function validateCampaignDateRangeIst(
  startDateIst: string,
  endDateIst: string
): { valid: boolean; error?: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDateIst) || !/^\d{4}-\d{2}-\d{2}$/.test(endDateIst)) {
    return { valid: false, error: 'Start and end dates must use YYYY-MM-DD (Asia/Kolkata IST).' };
  }
  if (endDateIst < startDateIst) {
    return { valid: false, error: 'End date cannot be earlier than start date.' };
  }
  return { valid: true };
}
