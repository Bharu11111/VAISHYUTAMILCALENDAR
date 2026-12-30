import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from './components/AppShell';
import { FcmNotificationBridge } from './components/FcmNotificationBridge';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { CalendarPage } from './pages/CalendarPage';
import { DailyCalendarPage } from './pages/DailyCalendarPage';
import { PanchangamPage } from './pages/PanchangamPage';
import { GoodTimesPage } from './pages/GoodTimesPage';
import { HoroscopePage } from './pages/HoroscopePage';
import { MorePage } from './pages/MorePage';
import { DailyHoroscopeSubPage, PremiumHubPage } from './pages/PremiumPages';
import { BiodataBuilderPage } from './pages/BiodataBuilderPage';
import { FestivalsPage, GocharaPage, MuhurthamPage, VrathamPage } from './pages/CulturalModulesPages';
import { AstrologyServicesPage } from './pages/AstrologyServicesPage';
import { AstrologersPage } from './pages/AstrologersPage';
import { AstrologerProfilePage } from './pages/AstrologerProfilePage';
import { HolidaysPage, ProfilePage, ReferencePage } from './pages/ProfileAndReferencePages';
import {
  FavoritesPage,
  NakshatraPalanPage,
  RemindersPage,
  SettingsPage,
  TemplesPage,
} from './pages/RoyalExtraPages';
import {
  AccountRecoveryPage,
  ChangeMobilePage,
  DeleteAccountPage,
  LoginPage,
  MyAccountPage,
  NotificationsPage,
  OtpVerifyPage,
  PaymentHistoryPage,
  RegisterPage,
} from './pages/AuthAndAccountPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // CRITICAL for Airplane Mode / Offline-First:
      // TanStack Query v5 defaults to networkMode: 'online', which pauses all queries
      // when navigator.onLine === false so offlineStore & local astronomical engine never run!
      networkMode: 'always',
      retry: 0,
      refetchOnReconnect: true,
    },
    mutations: {
      networkMode: 'always',
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <FcmNotificationBridge />
        <Routes>
          <Route element={<AppShell />}>
            {/* 5 Primary Bottom Navigation Tabs (App opens at /login first until signed in) */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <HomePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/calendar"
              element={
                <ProtectedRoute>
                  <CalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/calendar/day/:date"
              element={
                <ProtectedRoute>
                  <DailyCalendarPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/panchangam"
              element={
                <ProtectedRoute>
                  <PanchangamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/good-times"
              element={
                <ProtectedRoute>
                  <GoodTimesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/horoscope"
              element={
                <ProtectedRoute>
                  <HoroscopePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/more"
              element={
                <ProtectedRoute>
                  <MorePage />
                </ProtectedRoute>
              }
            />

            {/* Dedicated Public Authentication & Legal Entry Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-otp" element={<OtpVerifyPage />} />
            <Route path="/recovery" element={<AccountRecoveryPage />} />
            <Route path="/delete-account" element={<DeleteAccountPage />} />

            {/* Core Service Modules & Astrologers */}
            <Route
              path="/astrologers"
              element={
                <ProtectedRoute>
                  <AstrologersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/astrologers/:id"
              element={
                <ProtectedRoute>
                  <AstrologerProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/muhurtham"
              element={
                <ProtectedRoute>
                  <MuhurthamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vratham"
              element={
                <ProtectedRoute>
                  <VrathamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/festivals"
              element={
                <ProtectedRoute>
                  <FestivalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gochara"
              element={
                <ProtectedRoute>
                  <GocharaPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/services"
              element={
                <ProtectedRoute>
                  <AstrologyServicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/nakshatra"
              element={
                <ProtectedRoute>
                  <NakshatraPalanPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/temples"
              element={
                <ProtectedRoute>
                  <TemplesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/premium"
              element={
                <ProtectedRoute>
                  <PremiumHubPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/premium/daily-horoscope"
              element={
                <ProtectedRoute>
                  <DailyHoroscopeSubPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/premium/biodata"
              element={
                <ProtectedRoute>
                  <BiodataBuilderPage />
                </ProtectedRoute>
              }
            />

            {/* Protected Account & Personalization Routes (Auto-Redirect Back After Login) */}
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <MyAccountPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/change-mobile"
              element={
                <ProtectedRoute>
                  <ChangeMobilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment-history"
              element={
                <ProtectedRoute>
                  <PaymentHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reminders"
              element={
                <ProtectedRoute>
                  <RemindersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/favorites"
              element={
                <ProtectedRoute>
                  <FavoritesPage />
                </ProtectedRoute>
              }
            />

            {/* Holidays, References & Legal Policies */}
            <Route path="/holidays" element={<HolidaysPage />} />
            <Route path="/reference/:topic" element={<ReferencePage />} />
            <Route path="/refund-policy" element={<Navigate to="/reference/refund" replace />} />
            <Route path="/privacy-policy" element={<Navigate to="/reference/privacy" replace />} />
            <Route path="/terms" element={<Navigate to="/reference/terms" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
