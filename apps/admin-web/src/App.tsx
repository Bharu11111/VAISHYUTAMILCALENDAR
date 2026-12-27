import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminShell } from './components/AdminShell';
import {
  AstrologyEngineAdminPage,
  CalendarAdminPage,
  DashboardPage,
  PanchangamAdminPage,
  UsersAdminPage,
} from './pages/DashboardAndUsersPages';
import {
  BiodataAdminPage,
  HoroscopeAdminPage,
  SubscriptionAdminPage,
} from './pages/ContentAndPremiumAdminPages';
import {
  GocharaAdminPage,
  MuhurthamAdminPage,
  VrathamFestivalsAdminPage,
} from './pages/MarketplaceAndCulturalAdminPages';
import {
  NotificationsAdminPage,
  PaymentsAdminPage,
  ReportsAdminPage,
  SettingsAdminPage,
  StaffPermissionsAdminPage,
} from './pages/GovernanceAndOpsAdminPages';
import {
  AdMobSettingsPage,
  AdOverviewPage,
  AdPlacementsPage,
  AdPrivacyConsentPage,
  AdReportsPage,
  AdSenseSettingsPage,
  AdsTxtManagementPage,
} from './pages/AdvertisementManagementPages';
import {
  AnalyticsDeviceReportsPage,
  AnalyticsHourlyDailyReportsPage,
  AnalyticsLiveOverviewPage,
  AnalyticsLiveVisitorsPage,
  AnalyticsLocationReportsPage,
  AnalyticsSettingsPage,
  AnalyticsTrafficPagesReportPage,
  AnalyticsWebsiteVsAppPage,
} from './pages/AnalyticsReportsPages';
import {
  MithraAdsOverviewPage,
  MithraAdvertisersPage,
  MithraBannerLibraryPage,
  MithraCampaignsPage,
  MithraPlacementsPage,
} from './pages/MithraAdsCorePages';
import {
  MithraAdReportsPage,
  MithraAdSettingsPage,
  MithraAdsPermissionsPage,
  MithraClicksLeadsPage,
  MithraTargetingPage,
} from './pages/MithraAdsOpsAndReportsPages';
import { RollingSystemMonitoringPage } from './pages/RollingSystemMonitoringPage';
import { HomePageServicesAdminPage } from './pages/HomePageServicesAdminPage';
import {
  AstrologerMarketplaceSettingsPage,
  AstrologerPlacementsAdminPage,
  AstrologerPlansAdminPage,
  AstrologerProfilesSettingsPage,
  AstrologerRevenueReportsPage,
  AstrologerSubscriptionsAdminPage,
  AstrologerVerificationAdminPage,
} from './pages/AstrologerMarketplaceAdminPages';
import {
  CalendarYearGeneratorPage,
  FastingObservancesCmsPage,
  FestivalAssetsPage,
  FestivalAuditHistoryPage,
  FestivalDashboardPage,
  FestivalImportExportPage,
  FestivalMasterPage,
  FestivalSettingsPage,
  FestivalSourcesPage,
  NationalDaysCmsPage,
  RegionalFestivalsCmsPage,
  ReligiousFestivalsCmsPage,
  TnGovtHolidaysPage,
  YearlyFestivalCalendarPage,
} from './pages/FestivalHolidayCmsPages';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AdminShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/users" element={<UsersAdminPage />} />
            <Route path="/calendar" element={<CalendarAdminPage />} />
            <Route path="/rolling-system" element={<RollingSystemMonitoringPage />} />
            <Route path="/panchangam" element={<PanchangamAdminPage />} />
            <Route path="/astrology-engine" element={<AstrologyEngineAdminPage />} />
            <Route path="/horoscope" element={<HoroscopeAdminPage />} />
            <Route path="/home-page-services" element={<HomePageServicesAdminPage />} />
            <Route path="/subscriptions" element={<SubscriptionAdminPage />} />
            <Route path="/biodata-pdf" element={<BiodataAdminPage />} />
            <Route path="/astrologers" element={<AstrologerVerificationAdminPage />} />
            <Route path="/ad-plans" element={<AstrologerPlansAdminPage />} />

            {/* Enterprise Calendar, Festival & TN Govt Holiday CMS (14 Submenus) */}
            <Route path="/calendar-cms" element={<Navigate to="/calendar-cms/dashboard" replace />} />
            <Route path="/calendar-cms/dashboard" element={<FestivalDashboardPage />} />
            <Route path="/calendar-cms/masters" element={<FestivalMasterPage />} />
            <Route path="/calendar-cms/yearly" element={<YearlyFestivalCalendarPage />} />
            <Route path="/calendar-cms/tn-holidays" element={<TnGovtHolidaysPage />} />
            <Route path="/calendar-cms/national" element={<NationalDaysCmsPage />} />
            <Route path="/calendar-cms/religious" element={<ReligiousFestivalsCmsPage />} />
            <Route path="/calendar-cms/fasting" element={<FastingObservancesCmsPage />} />
            <Route path="/calendar-cms/regional" element={<RegionalFestivalsCmsPage />} />
            <Route path="/calendar-cms/assets" element={<FestivalAssetsPage />} />
            <Route path="/calendar-cms/sources" element={<FestivalSourcesPage />} />
            <Route path="/calendar-cms/years" element={<CalendarYearGeneratorPage />} />
            <Route path="/calendar-cms/import-export" element={<FestivalImportExportPage />} />
            <Route path="/calendar-cms/settings" element={<FestivalSettingsPage />} />
            <Route path="/calendar-cms/audit" element={<FestivalAuditHistoryPage />} />

            {/* Enterprise Astrologer Marketplace Management (7 Submenu Pages) */}
            <Route path="/astrologer-marketplace" element={<Navigate to="/astrologer-marketplace/verification" replace />} />
            <Route path="/astrologer-marketplace/verification" element={<AstrologerVerificationAdminPage />} />
            <Route path="/astrologer-marketplace/plans" element={<AstrologerPlansAdminPage />} />
            <Route path="/astrologer-marketplace/placements" element={<AstrologerPlacementsAdminPage />} />
            <Route path="/astrologer-marketplace/subscriptions" element={<AstrologerSubscriptionsAdminPage />} />
            <Route path="/astrologer-marketplace/profiles" element={<AstrologerProfilesSettingsPage />} />
            <Route path="/astrologer-marketplace/settings" element={<AstrologerMarketplaceSettingsPage />} />
            <Route path="/astrologer-marketplace/reports" element={<AstrologerRevenueReportsPage />} />
            <Route path="/muhurtham" element={<MuhurthamAdminPage />} />
            <Route path="/vratham-festivals" element={<VrathamFestivalsAdminPage />} />
            <Route path="/gochara" element={<GocharaAdminPage />} />
            <Route path="/notifications" element={<NotificationsAdminPage />} />
            <Route path="/payments" element={<PaymentsAdminPage />} />
            <Route path="/reports" element={<ReportsAdminPage />} />
            <Route path="/staff-permissions" element={<StaffPermissionsAdminPage />} />
            <Route path="/settings" element={<SettingsAdminPage />} />

            {/* Dedicated Advertisement Management Module (7 Submenu Pages) */}
            <Route path="/advertisement" element={<Navigate to="/advertisement/overview" replace />} />
            <Route path="/advertisement/overview" element={<AdOverviewPage />} />
            <Route path="/advertisement/adsense" element={<AdSenseSettingsPage />} />
            <Route path="/advertisement/admob" element={<AdMobSettingsPage />} />
            <Route path="/advertisement/placements" element={<AdPlacementsPage />} />
            <Route path="/advertisement/privacy" element={<AdPrivacyConsentPage />} />
            <Route path="/advertisement/ads-txt" element={<AdsTxtManagementPage />} />
            <Route path="/advertisement/reports" element={<AdReportsPage />} />

            {/* Dedicated Analytics & Reports Module (7 Submenu Pages) */}
            <Route path="/analytics" element={<Navigate to="/analytics/live-overview" replace />} />
            <Route path="/analytics/live-overview" element={<AnalyticsLiveOverviewPage />} />
            <Route path="/analytics/live-visitors" element={<AnalyticsLiveVisitorsPage />} />
            <Route path="/analytics/traffic-pages" element={<AnalyticsTrafficPagesReportPage />} />
            <Route path="/analytics/website-vs-app" element={<AnalyticsWebsiteVsAppPage />} />
            <Route path="/analytics/devices" element={<AnalyticsDeviceReportsPage />} />
            <Route path="/analytics/locations" element={<AnalyticsLocationReportsPage />} />
            <Route path="/analytics/hourly-daily" element={<AnalyticsHourlyDailyReportsPage />} />
            <Route path="/analytics/settings" element={<AnalyticsSettingsPage />} />

            {/* Dedicated Mithra Ads Manager Module (10 Submenu Pages — Separate from Google Ads) */}
            <Route path="/mithra-ads" element={<Navigate to="/mithra-ads/overview" replace />} />
            <Route path="/mithra-ads/overview" element={<MithraAdsOverviewPage />} />
            <Route path="/mithra-ads/advertisers" element={<MithraAdvertisersPage />} />
            <Route path="/mithra-ads/campaigns" element={<MithraCampaignsPage />} />
            <Route path="/mithra-ads/banners" element={<MithraBannerLibraryPage />} />
            <Route path="/mithra-ads/placements" element={<MithraPlacementsPage />} />
            <Route path="/mithra-ads/targeting" element={<MithraTargetingPage />} />
            <Route path="/mithra-ads/clicks-leads" element={<MithraClicksLeadsPage />} />
            <Route path="/mithra-ads/reports" element={<MithraAdReportsPage />} />
            <Route path="/mithra-ads/permissions" element={<MithraAdsPermissionsPage />} />
            <Route path="/mithra-ads/settings" element={<MithraAdSettingsPage />} />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
