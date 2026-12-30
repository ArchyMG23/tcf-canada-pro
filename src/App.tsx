/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { CandidateDashboardPage } from './pages/candidate/CandidateDashboardPage';
import { ProfileDevicesPage } from './pages/candidate/ProfileDevicesPage';
import { SubscriptionsPage } from './pages/candidate/SubscriptionsPage';
import { ResultsHistoryPage } from './pages/candidate/ResultsHistoryPage';
import { OralRecordingsPage } from './pages/candidate/OralRecordingsPage';
import { ComprehensionOralePage } from './pages/modules/ComprehensionOralePage';
import { ComprehensionEcritePage } from './pages/modules/ComprehensionEcritePage';
import { ExpressionOralePage } from './pages/modules/ExpressionOralePage';
import { ExpressionEcritePage } from './pages/modules/ExpressionEcritePage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminCandidatesPage } from './pages/admin/AdminCandidatesPage';
import { AdminSubscriptionsPage } from './pages/admin/AdminSubscriptionsPage';
import { AdminContentManagerPage } from './pages/admin/AdminContentManagerPage';
import { AdminMediaLibraryPage } from './pages/admin/AdminMediaLibraryPage';
import { AdminCorrectionsPage } from './pages/admin/AdminCorrectionsPage';
import { AdminSessionsResultsPage } from './pages/admin/AdminSessionsResultsPage';
import { SuperAdminDashboardPage } from './pages/superadmin/SuperAdminDashboardPage';
import { SuperAdminTeamPage } from './pages/superadmin/SuperAdminTeamPage';
import { SuperAdminSettingsPage } from './pages/superadmin/SuperAdminSettingsPage';
import { SuperAdminLogsPage } from './pages/superadmin/SuperAdminLogsPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isConfigured, loading, user, profile, deviceStatus } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] text-sm text-[#475569]">
        {t('Vérification de la session et de l’appareil…', 'Verifying session and device...')}
      </div>
    );
  }

  if (
    !isConfigured ||
    !user ||
    deviceStatus !== 'verified' ||
    profile?.accountStatus === 'suspended'
  ) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { isConfigured, loading, user, profile, isAdmin, deviceStatus } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] text-sm text-[#475569]">
        {t('Vérification des droits administrateur…', 'Verifying administrator role...')}
      </div>
    );
  }

  if (
    !isConfigured ||
    !user ||
    deviceStatus !== 'verified' ||
    profile?.accountStatus === 'suspended'
  ) {
    return <Navigate to="/login" replace />;
  }
  if (!isAdmin || profile?.accountStatus === 'restricted') {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}

function SuperAdminRoute({ children }: { children: ReactNode }) {
  const { isConfigured, loading, user, profile, isAdmin, isSuperAdmin, deviceStatus } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] text-sm text-[#475569]">
        {t('Vérification des droits super administrateur…', 'Verifying super administrator role...')}
      </div>
    );
  }

  if (
    !isConfigured ||
    !user ||
    deviceStatus !== 'verified' ||
    profile?.accountStatus === 'suspended'
  ) {
    return <Navigate to="/login" replace />;
  }
  if (!isSuperAdmin || profile?.accountStatus === 'restricted') {
    return <Navigate to={isAdmin ? '/admin' : '/app'} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />

          {/* Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Candidate Dashboard */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <CandidateDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/profile"
            element={
              <ProtectedRoute>
                <ProfileDevicesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/subscriptions"
            element={
              <ProtectedRoute>
                <SubscriptionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/results"
            element={
              <ProtectedRoute>
                <ResultsHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/recordings"
            element={
              <ProtectedRoute>
                <OralRecordingsPage />
              </ProtectedRoute>
            }
          />

          {/* Four TCF Examination Modules */}
          <Route
            path="/modules/co"
            element={
              <ProtectedRoute>
                <ComprehensionOralePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/modules/ce"
            element={
              <ProtectedRoute>
                <ComprehensionEcritePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/modules/eo"
            element={
              <ProtectedRoute>
                <ExpressionOralePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/modules/ee"
            element={
              <ProtectedRoute>
                <ExpressionEcritePage />
              </ProtectedRoute>
            }
          />

          {/* Administration Interface */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminOverviewPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/candidates"
            element={
              <AdminRoute>
                <AdminCandidatesPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/subscriptions"
            element={
              <AdminRoute>
                <AdminSubscriptionsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/content"
            element={
              <AdminRoute>
                <AdminContentManagerPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/media"
            element={
              <AdminRoute>
                <AdminMediaLibraryPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/corrections"
            element={
              <AdminRoute>
                <AdminCorrectionsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/sessions"
            element={
              <AdminRoute>
                <AdminSessionsResultsPage />
              </AdminRoute>
            }
          />

          {/* Founder / Super Administration Interface */}
          <Route
            path="/super-admin"
            element={
              <SuperAdminRoute>
                <SuperAdminDashboardPage />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/administrators"
            element={
              <SuperAdminRoute>
                <SuperAdminTeamPage />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/settings"
            element={
              <SuperAdminRoute>
                <SuperAdminSettingsPage />
              </SuperAdminRoute>
            }
          />
          <Route
            path="/super-admin/logs"
            element={
              <SuperAdminRoute>
                <SuperAdminLogsPage />
              </SuperAdminRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
