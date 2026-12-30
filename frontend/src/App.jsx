import React, { Suspense, lazy, useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/ToastContext';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { CompanySettingsProvider } from './context/CompanySettingsContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { siteConfig } from './config/siteConfig';
import { checkBackendHealth } from './api/apiClient';

// Layouts
import { AppLayout } from './layouts/AppLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { BackendStatusBanner } from './components/common/BackendStatusBanner';

// Core Landing Page - Statically loaded for instant First Contentful Paint
import { HomePage } from './pages/public/HomePage';
// Core Admin Sidebar Pages - Statically loaded for instant sidebar switching (no lazy suspension)
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminCrmEntitiesPage } from './pages/admin/AdminCrmEntitiesPage';
import { AdminQuotesPage } from './pages/admin/AdminQuotesPage';
import { AdminJobsPage } from './pages/admin/AdminJobsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminMessagesPage } from './pages/admin/AdminMessagesPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

// Lazy loader helper for named exports (auto-recovers once on stale chunk after deploy)
const lazyNamed = (fn, name) =>
  lazy(() =>
    fn()
      .then((m) => {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('njs_chunk_reload_once');
        }
        return { default: m[name] };
      })
      .catch((err) => {
        const msg = String(err?.message || err || '');
        const isChunkErr =
          msg.includes('dynamically imported module') ||
          msg.includes('Importing a module script failed') ||
          msg.includes('Loading chunk');
        if (isChunkErr && typeof window !== 'undefined') {
          const key = 'njs_chunk_reload_once';
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, '1');
            window.location.reload();
            return new Promise(() => {});
          }
        }
        throw err;
      })
  );

// Public Marketing Subpages (Lazy loaded on demand)
const HomebuyerSurveyPage = lazyNamed(() => import('./pages/public/HomebuyerSurveyPage'), 'HomebuyerSurveyPage');
const BuildingSurveyPage = lazyNamed(() => import('./pages/public/BuildingSurveyPage'), 'BuildingSurveyPage');
const SnaggingReportPage = lazyNamed(() => import('./pages/public/SnaggingReportPage'), 'SnaggingReportPage');
const ValuationReportPage = lazyNamed(() => import('./pages/public/ValuationReportPage'), 'ValuationReportPage');
const DampSurveyPage = lazyNamed(() => import('./pages/public/DampSurveyPage'), 'DampSurveyPage');
const ExpertWitnessPage = lazyNamed(() => import('./pages/public/ExpertWitnessPage'), 'ExpertWitnessPage');
const WhichSurveyPage = lazyNamed(() => import('./pages/public/WhichSurveyPage'), 'WhichSurveyPage');
const SampleReportsPage = lazyNamed(() => import('./pages/public/SampleReportsPage'), 'SampleReportsPage');
const BuyerResourcesPage = lazyNamed(() => import('./pages/public/BuyerResourcesPage'), 'BuyerResourcesPage');
const LocationPage = lazyNamed(() => import('./pages/public/LocationPage'), 'LocationPage');
const PropertyIntelligencePage = lazyNamed(() => import('./pages/public/PropertyIntelligencePage'), 'PropertyIntelligencePage');
const PropertyPulsePage = lazyNamed(() => import('./pages/public/PropertyPulsePage'), 'PropertyPulsePage');
const PropertyPulseArticlePage = lazyNamed(() => import('./pages/public/PropertyPulseArticlePage'), 'PropertyPulseArticlePage');
const ComplaintsProcedurePage = lazyNamed(() => import('./pages/public/ComplaintsProcedurePage'), 'ComplaintsProcedurePage');
const AboutPage = lazyNamed(() => import('./pages/public/AboutPage'), 'AboutPage');
const TeamPage = lazyNamed(() => import('./pages/public/TeamPage'), 'TeamPage');
const ContactPage = lazyNamed(() => import('./pages/public/ContactPage'), 'ContactPage');
const RequestQuotePage = lazyNamed(() => import('./pages/public/RequestQuotePage'), 'RequestQuotePage');
const ProfessionalStandardsPage = lazyNamed(() => import('./pages/public/ProfessionalStandardsPage'), 'ProfessionalStandardsPage');
const PrivacyPolicyPage = lazyNamed(() => import('./pages/public/PrivacyPolicyPage'), 'PrivacyPolicyPage');
const WebsiteTermsPage = lazyNamed(() => import('./pages/public/WebsiteTermsPage'), 'WebsiteTermsPage');
const RedirectsPage = lazyNamed(() => import('./pages/public/RedirectsPage'), 'RedirectsPage');
const NotFoundPage = lazyNamed(() => import('./pages/public/NotFoundPage'), 'NotFoundPage');

// Auth Pages (Lazy loaded)
const LoginPage = lazyNamed(() => import('./pages/auth/LoginPage'), 'LoginPage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyNamed(() => import('./pages/auth/ResetPasswordPage'), 'ResetPasswordPage');
const RegisterPage = lazyNamed(() => import('./pages/auth/RegisterPage'), 'RegisterPage');
const ActivatePage = lazyNamed(() => import('./pages/auth/ActivatePage'), 'ActivatePage');

// Error Pages (Lazy loaded)
const Forbidden403Page = lazyNamed(() => import('./pages/error/Forbidden403Page'), 'Forbidden403Page');
const NotFound404Page = lazyNamed(() => import('./pages/error/NotFound404Page'), 'NotFound404Page');

// Common Pages (Lazy loaded)
const ProfilePage = lazyNamed(() => import('./pages/profile/ProfilePage'), 'ProfilePage');
const ChangePasswordPage = lazyNamed(() => import('./pages/profile/ChangePasswordPage'), 'ChangePasswordPage');

// Super Admin Pages (Lazy loaded for secondary routes; core sidebar pages imported statically above)
const Admin2faSetupPage = lazyNamed(() => import('./pages/admin/Admin2faSetupPage'), 'Admin2faSetupPage');
const Admin2faVerifyPage = lazyNamed(() => import('./pages/admin/Admin2faVerifyPage'), 'Admin2faVerifyPage');
const AdminUsersPage = lazyNamed(() => import('./pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminCompaniesPage = lazyNamed(() => import('./pages/admin/AdminCompaniesPage'), 'AdminCompaniesPage');
const AdminSurveyorsPage = lazyNamed(() => import('./pages/admin/AdminSurveyorsPage'), 'AdminSurveyorsPage');
const AdminLeadsPage = lazyNamed(() => import('./pages/admin/AdminLeadsPage'), 'AdminLeadsPage');
const AdminClientFilePage = lazyNamed(() => import('./pages/admin/AdminClientFilePage'), 'AdminClientFilePage');
const JobDetailsPage = lazyNamed(() => import('./pages/jobs/JobDetailsPage'), 'JobDetailsPage');
const JobFilePage = lazyNamed(() => import('./pages/jobs/JobFilePage'), 'JobFilePage');
const AdminTermsPage = lazyNamed(() => import('./pages/admin/AdminTermsPage'), 'AdminTermsPage');
const AdminImportReportPage = lazyNamed(() => import('./pages/admin/AdminImportReportPage'), 'AdminImportReportPage');
const AdminBookedAppointmentsPage = lazyNamed(() => import('./pages/admin/AdminBookedAppointmentsPage'), 'AdminBookedAppointmentsPage');

// Admin / Staff Pages (Lazy loaded)
const StaffDashboardPage = lazyNamed(() => import('./pages/staff/StaffDashboardPage'), 'StaffDashboardPage');
const StaffCalendarPage = lazyNamed(() => import('./pages/staff/StaffCalendarPage'), 'StaffCalendarPage');
const StaffCompaniesPage = lazyNamed(() => import('./pages/staff/StaffModules'), 'StaffCompaniesPage');
const StaffLeadsPage = lazyNamed(() => import('./pages/staff/StaffModules'), 'StaffLeadsPage');
const StaffQuotesPage = lazyNamed(() => import('./pages/staff/StaffModules'), 'StaffQuotesPage');
const StaffTermsPage = lazyNamed(() => import('./pages/staff/StaffModules'), 'StaffTermsPage');
const StaffReportsPage = lazyNamed(() => import('./pages/staff/StaffModules'), 'StaffReportsPage');

// Surveyor Pages (Lazy loaded)
const SurveyorDashboardPage = lazyNamed(() => import('./pages/surveyor/SurveyorDashboardPage'), 'SurveyorDashboardPage');
const SurveyorCalendarPage = lazyNamed(() => import('./pages/surveyor/SurveyorModules'), 'SurveyorCalendarPage');
const SurveyorJobsPage = lazyNamed(() => import('./pages/surveyor/SurveyorModules'), 'SurveyorJobsPage');
const SurveyorSiteVisitsPage = lazyNamed(() => import('./pages/surveyor/SurveyorModules'), 'SurveyorSiteVisitsPage');
const SurveyorUploadReportsPage = lazyNamed(() => import('./pages/surveyor/SurveyorModules'), 'SurveyorUploadReportsPage');
const SurveyorAvailabilityPage = lazyNamed(() => import('./pages/surveyor/SurveyorModules'), 'SurveyorAvailabilityPage');

// Customer Pages (Lazy loaded)
const CustomerDashboardPage = lazyNamed(() => import('./pages/customer/CustomerDashboardPage'), 'CustomerDashboardPage');
const CustomerBookingsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerBookingsPage');
const CustomerQuotationsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerQuotationsPage');
const CustomerTermsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerTermsPage');
const CustomerInvoicesPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerInvoicesPage');
const CustomerReportsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerReportsPage');
const CustomerDetailsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerDetailsPage');
const CustomerSupportPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerSupportPage');
const CustomerTrackSurveyPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerTrackSurveyPage');
const CustomerAppointmentDetailsPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerAppointmentDetailsPage');
const CustomerAssignedSurveyorPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerAssignedSurveyorPage');
const CustomerMessagesPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerMessagesPage');
const CustomerReviewPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerReviewPage');
const CustomerPreviousSurveysPage = lazyNamed(() => import('./pages/customer/CustomerModules'), 'CustomerPreviousSurveysPage');

// Minimal Page Transition Loader
const PageLoader = () => (
  <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{
      width: '26px',
      height: '26px',
      border: '2.5px solid rgba(255, 255, 255, 0.15)',
      borderTopColor: '#FFFFFF',
      borderRadius: '50%',
      animation: 'spin 0.7s linear infinite'
    }} />
  </div>
);

// Helper component for logged in user redirect to their portal role dashboard
const PortalRedirect = () => {
  const { user, isAuthenticated, isLoading, getRoleDashboard } = useAuth();
  if (isLoading) return null;
  if (isAuthenticated && user) {
    return <Navigate to={getRoleDashboard(user.role)} replace />;
  }
  return <Navigate to="/login" replace />;
};

function AppRoutes() {
  const [recoveryKey, setRecoveryKey] = useState(0);

  const handleBackendRecover = useCallback(() => {
    setRecoveryKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) {
      checkBackendHealth({ logOnDown: true });
    }
  }, []);

  return (
    <Suspense fallback={<PageLoader />}>
      <BackendStatusBanner onRecover={handleBackendRecover} />
      <CookieConsentBanner />
      <Routes key={recoveryKey}>
        {/* 1. Public Marketing Website Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<HomePage />} />
          <Route path="/services/homebuyer-survey-level-2" element={<HomebuyerSurveyPage />} />
          <Route path="/services/building-survey-level-3" element={<BuildingSurveyPage />} />
          <Route path="/services/snagging-report" element={<SnaggingReportPage />} />
          <Route path="/services/valuation-report" element={<ValuationReportPage />} />
          <Route path="/services/damp-survey" element={<DampSurveyPage />} />
          <Route path="/expert-witness" element={<ExpertWitnessPage />} />
          <Route path="/what-survey-do-i-need" element={<WhichSurveyPage />} />
          <Route path="/which-survey-do-i-need" element={<WhichSurveyPage />} />
          <Route path="/what-survey" element={<Navigate to="/what-survey-do-i-need" replace />} />
          <Route path="/which-survey" element={<Navigate to="/what-survey-do-i-need" replace />} />
          <Route path="/sample-reports" element={<SampleReportsPage defaultLevel="level-2" pageMode="overview" />} />
          <Route path="/sample-reports/level-2" element={<SampleReportsPage defaultLevel="level-2" pageMode="level-2" />} />
          <Route path="/sample-reports/level-3" element={<SampleReportsPage defaultLevel="level-3" pageMode="level-3" />} />
          <Route path="/buyer-resources" element={<BuyerResourcesPage />} />
          <Route path="/locations/:slug" element={<LocationPage />} />
          <Route path="/property-intelligence" element={<PropertyIntelligencePage />} />
          <Route path="/property-pulse" element={<PropertyPulsePage />} />
          <Route path="/property-pulse/:slug" element={<PropertyPulseArticlePage />} />
          <Route path="/about-us" element={<AboutPage />} />
          <Route path="/about" element={<Navigate to="/about-us" replace />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/our-team" element={<Navigate to="/team" replace />} />
          <Route path="/meet-the-team" element={<Navigate to="/team" replace />} />
          <Route path="/about-us/team" element={<Navigate to="/team" replace />} />
          <Route path="/professional-standards-notice" element={<ProfessionalStandardsPage />} />
          <Route path="/professional-standards" element={<Navigate to="/professional-standards-notice" replace />} />
          <Route path="/request-quote" element={<RequestQuotePage />} />
          <Route path="/quote" element={<Navigate to="/request-quote" replace />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/redirects" element={<RedirectsPage />} />
          <Route path="/REDIRECTS.md" element={<RedirectsPage />} />
          <Route path="/redirects.md" element={<RedirectsPage />} />

          {/* Privacy Policy Routes */}
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-use" element={<WebsiteTermsPage />} />
          <Route path="/complaints-procedure" element={<ComplaintsProcedurePage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy-notice" element={<PrivacyPolicyPage />} />

          {/* 8 Broken Destinations Fixed with Canonical RICS Routing (Client Feedback Section 3) */}
          <Route path="/renovations" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/renovation" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/repairs-extensions" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/repairs" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/extensions" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/new-homes" element={<Navigate to="/services/snagging-report" replace />} />
          <Route path="/new-builds" element={<Navigate to="/services/snagging-report" replace />} />
          <Route path="/sell" element={<Navigate to="/services/valuation-report" replace />} />
          <Route path="/selling" element={<Navigate to="/services/valuation-report" replace />} />
          <Route path="/buy" element={<Navigate to="/what-survey-do-i-need" replace />} />
          <Route path="/buying" element={<Navigate to="/what-survey-do-i-need" replace />} />
          <Route path="/let" element={<Navigate to="/services/homebuyer-survey-level-2" replace />} />
          <Route path="/letting" element={<Navigate to="/services/homebuyer-survey-level-2" replace />} />
          <Route path="/buying-agent-enquiries" element={<Navigate to="/contact" replace />} />
          <Route path="/buying-agent" element={<Navigate to="/contact" replace />} />
          <Route path="/buying-agents" element={<Navigate to="/contact" replace />} />

          {/* Legacy Retired Services Redirects (Master Spec Part 4 & 9) */}
          <Route path="/construction" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/construction/*" element={<Navigate to="/services/building-survey-level-3" replace />} />
          <Route path="/real-estate" element={<Navigate to="/services/valuation-report" replace />} />
          <Route path="/real-estate/*" element={<Navigate to="/services/valuation-report" replace />} />
          {/* Public 404 with Header & Footer */}
          <Route path="/404" element={<NotFoundPage />} />
        </Route>

        {/* 2. Portal Shortcut for Dashboard Navigation */}
        <Route path="/portal" element={<PortalRedirect />} />
        <Route path="/superadmin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/staff" element={<Navigate to="/staff/dashboard" replace />} />
        <Route path="/surveyor" element={<Navigate to="/surveyor/my-calendar" replace />} />
        <Route
          path="/customer"
          element={<Navigate to="/customer/my-dashboard" replace />}
        />

        {/* 3. Public Auth Routes */}
        <Route
          path="/login"
          element={<LoginPage roleProp="customer" />}
        />
        <Route path="/login/:role" element={<LoginPage />} />
        <Route path="/admin/login" element={<LoginPage roleProp="super_admin" />} />
        <Route path="/surveyor/login" element={<LoginPage roleProp="surveyor" />} />
        <Route
          path="/customer/login"
          element={<LoginPage roleProp="customer" />}
        />
        <Route path="/backoffice" element={<Navigate to="/login/admin" replace />} />
        <Route path="/admin-login" element={<Navigate to="/login/admin" replace />} />
        <Route path="/surveyor-login" element={<Navigate to="/login/surveyor" replace />} />
        <Route path="/staff-login" element={<Navigate to="/login/admin" replace />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/activate" element={<ActivatePage />} />
        <Route
          path="/register"
          element={<LoginPage roleProp="customer" initialTab="register" />}
        />

        {/* 4. Error Routes */}
        <Route path="/403" element={<Forbidden403Page />} />
        <Route path="/404" element={<NotFound404Page />} />

        {/* 4b. Staff (Admin & Surveyor) 2FA Gate Routes (outside AppLayout so portal APIs do not fire pre-2FA) */}
        <Route element={<ProtectedRoute allowedRoles={['super_admin', 'admin', 'surveyor']} />}>
          <Route path="/admin/2fa-setup" element={<Admin2faSetupPage />} />
          <Route path="/admin/2fa-verify" element={<Admin2faVerifyPage />} />
        </Route>

        {/* 5. Authenticated Application Shell */}
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          {/* Common Authenticated Routes */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/change-password" element={<ChangePasswordPage />} />

          {/* Admin Routes (10 primary menus) under /admin/* */}
          <Route element={<ProtectedRoute allowedRoles={['super_admin', 'admin']} />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />

            {/* CRM & Leads + Friendly Aliases */}
            <Route path="/admin/leads" element={<AdminLeadsPage />} />
            <Route path="/admin/client-file" element={<AdminClientFilePage />} />
            <Route path="/admin/lead" element={<AdminLeadsPage />} />
            <Route path="/admin/crm-and-leads" element={<AdminLeadsPage />} />
            <Route path="/admin/leads/enquiries" element={<Navigate to="/admin/leads" replace />} />

            {/* Survey Jobs + Friendly Aliases */}
            <Route path="/admin/jobs" element={<AdminJobsPage />} />
            <Route path="/admin/properties" element={<AdminCrmEntitiesPage mode="properties" />} />
            <Route path="/admin/contacts" element={<AdminCrmEntitiesPage mode="contacts" />} />
            <Route path="/admin/job" element={<AdminJobsPage />} />
            <Route path="/admin/survey-jobs" element={<AdminJobsPage />} />
            <Route path="/admin/jobs/:jobId" element={<JobFilePage />} />
            <Route path="/admin/job/:jobId" element={<JobFilePage />} />
            <Route path="/admin/survey-jobs/:jobId" element={<JobFilePage />} />

            {/* Booking Calendar + Friendly Aliases */}
            <Route path="/admin/booked-appointments" element={<AdminBookedAppointmentsPage />} />
            <Route path="/admin/calendar" element={<StaffCalendarPage />} />
            <Route path="/admin/booking-calendar" element={<StaffCalendarPage />} />
            <Route path="/admin/surveys/schedule" element={<Navigate to="/admin/calendar" replace />} />
            <Route path="/staff/calendar" element={<Navigate to="/admin/calendar" replace />} />

            {/* Quotations & Payments + Friendly Aliases */}
            <Route path="/admin/quotes" element={<AdminQuotesPage />} />
            <Route path="/admin/quote" element={<AdminQuotesPage />} />
            <Route path="/admin/quotations-and-payments" element={<AdminQuotesPage />} />
            <Route path="/admin/finance/quotations" element={<Navigate to="/admin/quotes" replace />} />
            <Route path="/admin/finance/invoices" element={<Navigate to="/admin/quotes" replace />} />

            {/* Terms & Documents + Friendly Aliases */}
            <Route path="/admin/terms" element={<AdminTermsPage />} />
            <Route path="/admin/term" element={<AdminTermsPage />} />
            <Route path="/admin/terms-and-documents" element={<AdminTermsPage />} />

            {/* Reports & Analytics + Friendly Aliases */}
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/report" element={<AdminReportsPage />} />
            <Route path="/admin/reports-and-analytics" element={<AdminReportsPage />} />
            <Route path="/admin/reports/qa-review" element={<Navigate to="/admin/reports" replace />} />

            {/* Users & Roles + Friendly Aliases */}
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/user" element={<AdminUsersPage />} />
            <Route path="/admin/users-and-roles" element={<AdminUsersPage />} />

            {/* Messages Inbox + Friendly Aliases */}
            <Route path="/admin/messages" element={<AdminMessagesPage />} />
            <Route path="/admin/message" element={<AdminMessagesPage />} />
            <Route path="/admin/messages-inbox" element={<Navigate to="/admin/messages" replace />} />
            <Route path="/admin/inbox" element={<Navigate to="/admin/messages" replace />} />

            {/* Companies & Surveyors & Settings */}
            <Route path="/admin/companies" element={<AdminCompaniesPage />} />
            <Route path="/admin/company" element={<AdminCompaniesPage />} />
            <Route path="/admin/surveyors" element={<AdminSurveyorsPage />} />
            <Route path="/admin/surveyor" element={<AdminSurveyorsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
            <Route path="/admin/import-report" element={<AdminImportReportPage />} />
            <Route path="/admin/setting" element={<AdminSettingsPage />} />

            {/* Seamless /superadmin/* backwards-compatibility redirects */}
            <Route path="/superadmin/dashboard" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/superadmin/leads" element={<Navigate to="/admin/leads" replace />} />
            <Route path="/superadmin/lead" element={<Navigate to="/admin/leads" replace />} />
            <Route path="/superadmin/crm-and-leads" element={<Navigate to="/admin/leads" replace />} />
            <Route path="/superadmin/jobs" element={<Navigate to="/admin/jobs" replace />} />
            <Route path="/superadmin/job" element={<Navigate to="/admin/jobs" replace />} />
            <Route path="/superadmin/survey-jobs" element={<Navigate to="/admin/jobs" replace />} />
            <Route path="/superadmin/jobs/:jobId" element={<JobDetailsPage />} />
            <Route path="/superadmin/job/:jobId" element={<JobDetailsPage />} />
            <Route path="/superadmin/survey-jobs/:jobId" element={<JobDetailsPage />} />
            <Route path="/superadmin/calendar" element={<Navigate to="/admin/calendar" replace />} />
            <Route path="/superadmin/booking-calendar" element={<Navigate to="/admin/calendar" replace />} />
            <Route path="/superadmin/quotes" element={<Navigate to="/admin/quotes" replace />} />
            <Route path="/superadmin/quote" element={<Navigate to="/admin/quotes" replace />} />
            <Route path="/superadmin/quotations-and-payments" element={<Navigate to="/admin/quotes" replace />} />
            <Route path="/superadmin/terms" element={<Navigate to="/admin/terms" replace />} />
            <Route path="/superadmin/term" element={<Navigate to="/admin/terms" replace />} />
            <Route path="/superadmin/terms-and-documents" element={<Navigate to="/admin/terms" replace />} />
            <Route path="/superadmin/reports" element={<Navigate to="/admin/reports" replace />} />
            <Route path="/superadmin/report" element={<Navigate to="/admin/reports" replace />} />
            <Route path="/superadmin/reports-and-analytics" element={<Navigate to="/admin/reports" replace />} />
            <Route path="/superadmin/users" element={<Navigate to="/admin/users" replace />} />
            <Route path="/superadmin/user" element={<Navigate to="/admin/users" replace />} />
            <Route path="/superadmin/users-and-roles" element={<Navigate to="/admin/users" replace />} />
            <Route path="/superadmin/companies" element={<Navigate to="/admin/companies" replace />} />
            <Route path="/superadmin/surveyors" element={<Navigate to="/admin/surveyors" replace />} />
            <Route path="/superadmin/settings" element={<Navigate to="/admin/settings" replace />} />
          </Route>

          {/* Admin / Staff Routes (8 menus) */}
          <Route element={<ProtectedRoute allowedRoles={['admin_staff', 'super_admin']} />}>
            <Route path="/staff/dashboard" element={<StaffDashboardPage />} />
            <Route path="/staff/companies" element={<StaffCompaniesPage />} />
            <Route path="/staff/crm-and-leads" element={<StaffLeadsPage />} />
            <Route path="/staff/calendar" element={<StaffCalendarPage />} />
            <Route path="/staff/booking-calendar" element={<StaffCalendarPage />} />
            <Route path="/staff/survey-jobs" element={<AdminJobsPage />} />
            <Route path="/staff/survey-jobs/:jobId" element={<JobDetailsPage />} />
            <Route path="/staff/quotations-and-payments" element={<StaffQuotesPage />} />
            <Route path="/staff/terms-and-documents" element={<StaffTermsPage />} />
            <Route path="/staff/reports" element={<StaffReportsPage />} />
          </Route>

          {/* Direct Job Route accessible by authenticated users */}
          <Route path="/jobs/:jobId" element={<JobDetailsPage />} />

          {/* Surveyor Routes (Privacy Lockdown: Default landing on My Diary/Calendar, direct report upload) */}
          <Route element={<ProtectedRoute allowedRoles={['surveyor', 'super_admin']} />}>
            <Route path="/surveyor/dashboard" element={<SurveyorDashboardPage />} />
            <Route path="/surveyor/my-calendar" element={<SurveyorCalendarPage />} />
            <Route path="/surveyor/my-jobs" element={<SurveyorJobsPage />} />
            <Route path="/surveyor/jobs" element={<Navigate to="/surveyor/my-jobs" replace />} />
            <Route path="/surveyor/jobs/:jobId" element={<SurveyorJobsPage />} />
            <Route path="/surveyor/site-visits" element={<SurveyorSiteVisitsPage />} />
            <Route path="/surveyor/upload-reports" element={<SurveyorUploadReportsPage />} />
            <Route path="/surveyor/my-availability" element={<SurveyorAvailabilityPage />} />
            <Route path="/surveyor/messages" element={<CustomerMessagesPage />} />
          </Route>

          {/* Customer Routes (14 menus per Client Requirement Point 12) */}
          <Route element={<ProtectedRoute allowedRoles={['customer', 'super_admin']} />}>
            <Route path="/customer/my-dashboard" element={<CustomerDashboardPage />} />
            <Route path="/customer/dashboard" element={<Navigate to="/customer/my-dashboard" replace />} />
            <Route path="/customer/quotations" element={<CustomerQuotationsPage />} />
            <Route path="/customer/my-quotations" element={<Navigate to="/customer/quotations" replace />} />
            <Route path="/customer/my-bookings" element={<CustomerBookingsPage />} />
            <Route path="/customer/bookings" element={<Navigate to="/customer/my-bookings" replace />} />
            <Route path="/customer/track-my-survey" element={<CustomerTrackSurveyPage />} />
            <Route path="/customer/track-survey" element={<Navigate to="/customer/track-my-survey" replace />} />
            <Route path="/customer/appointment-details" element={<CustomerAppointmentDetailsPage />} />
            <Route path="/customer/assigned-surveyor" element={<CustomerAssignedSurveyorPage />} />
            <Route path="/customer/terms-to-sign" element={<CustomerTermsPage />} />
            <Route path="/customer/invoices-and-payments" element={<CustomerInvoicesPage />} />
            <Route path="/customer/invoices" element={<Navigate to="/customer/invoices-and-payments" replace />} />
            <Route path="/customer/reports" element={<CustomerReportsPage />} />
            <Route path="/customer/my-reports" element={<Navigate to="/customer/reports" replace />} />
            <Route path="/customer/messages" element={<CustomerMessagesPage />} />
            <Route path="/customer/leave-review" element={<CustomerReviewPage />} />
            <Route path="/customer/support" element={<CustomerSupportPage />} />
            <Route path="/customer/my-details" element={<CustomerDetailsPage />} />
            <Route path="/customer/previous-surveys" element={<CustomerPreviousSurveysPage />} />
          </Route>
        </Route>

        {/* Fallback Catch-All */}
        <Route element={<PublicLayout />}><Route path="*" element={<NotFoundPage />} /></Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CompanySettingsProvider>
            <AppRoutes />
          </CompanySettingsProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
