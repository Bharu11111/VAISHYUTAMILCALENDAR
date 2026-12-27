-- ============================================================================
-- Migration 0013: Connect Matrimonial Biodata Home Page Service Card to
--                 Verified Public Internal Route (/premium/biodata)
--
-- Scope: Updates ONLY the 'matrimonial-biodata' card in home_page_services.
--        Other service cards (Matrimony, Astro Eleven, Mithra Ads) remain untouched.
--        Never links to Admin Panel routes (/biodata-pdf is Admin-only).
-- ============================================================================

UPDATE home_page_services
SET action_type = 'INTERNAL_ROUTE',
    destination_url = '/premium/biodata',
    is_enabled = TRUE,
    coming_soon = FALSE,
    updated_at = NOW()
WHERE slug = 'matrimonial-biodata';
