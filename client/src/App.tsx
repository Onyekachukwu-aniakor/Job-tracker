import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { useMe } from '@/hooks/api';
import { FullPageSpinner } from '@/components/common';
import { AppShell } from '@/components/layout/app-shell';
import LoginPage from '@/pages/auth/login';
import RegisterPage from '@/pages/auth/register';
import ForgotPasswordPage from '@/pages/auth/forgot-password';
import ResetPasswordPage from '@/pages/auth/reset-password';
import DashboardPage from '@/pages/dashboard';

// Split the rest of the app into separate chunks so the first load stays small.
const AllJobsPage = lazy(() => import('@/pages/jobs/all-jobs'));
const JobStatusPage = lazy(() => import('@/pages/jobs/job-status'));
const JobFormPage = lazy(() => import('@/pages/jobs/job-form'));
const JobDetailPage = lazy(() => import('@/pages/jobs/job-detail'));
const CompaniesPage = lazy(() => import('@/pages/companies'));
const ContactsPage = lazy(() => import('@/pages/contacts'));
const CoverLettersPage = lazy(() => import('@/pages/cover-letters'));
const NotFoundPage = lazy(() => import('@/pages/not-found'));

/** Logged-in only: otherwise go to /login and come back afterwards. */
function RequireAuth() {
  const { data: user, isPending } = useMe();
  const location = useLocation();
  if (isPending) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Login/register pages: logged-in users go straight to the app. */
function GuestOnly() {
  const { data: user, isPending } = useMe();
  if (isPending) return <FullPageSpinner />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        {/* Reachable whether or not someone is logged in (link from email). */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="/jobs" element={<AllJobsPage />} />
            <Route path="/jobs/new" element={<JobFormPage />} />
            <Route path="/jobs/status/:status" element={<JobStatusPage />} />
            <Route path="/jobs/:id" element={<JobDetailPage />} />
            <Route path="/jobs/:id/edit" element={<JobFormPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/cover-letters" element={<CoverLettersPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
