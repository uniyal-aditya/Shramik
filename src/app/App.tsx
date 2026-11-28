import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { AppLayout } from '../layouts/AppLayout';
import { useApp } from '../state/AppContext';
import { RouteErrorBoundary } from '../components/RouteFallback';
import Landing from '../pages/public/Landing';

const Login = lazy(() => import('../pages/public/Login'));
const Register = lazy(() => import('../pages/public/Register'));
const ForgotPassword = lazy(() => import('../pages/public/ForgotPassword'));
const Help = lazy(() => import('../pages/public/Help'));
const Contact = lazy(() => import('../pages/public/Contact'));
const Demo = lazy(() => import('../pages/public/Demo'));

const WorkType = lazy(() => import('../pages/public/kaam/WorkType'));
const FieldDetails = lazy(() => import('../pages/public/kaam/FieldDetails'));
const Quotes = lazy(() => import('../pages/public/kaam/Quotes'));
const Book = lazy(() => import('../pages/public/kaam/Book'));
const VendorJoin = lazy(() => import('../pages/public/vendor/VendorJoin'));

const Dashboard = lazy(() => import('../pages/app/Dashboard'));
const Requests = lazy(() => import('../pages/app/Requests'));
const Bookings = lazy(() => import('../pages/app/Bookings'));
const BookingNew = lazy(() => import('../pages/app/BookingNew'));
const BookingDetail = lazy(() => import('../pages/app/BookingDetail'));
const Schedule = lazy(() => import('../pages/app/Schedule'));
const DispatchBoard = lazy(() => import('../pages/app/DispatchBoard'));
const MachineryList = lazy(() => import('../pages/app/MachineryList'));
const MachineryDetail = lazy(() => import('../pages/app/MachineryDetail'));
const Operators = lazy(() => import('../pages/app/Operators'));
const Maintenance = lazy(() => import('../pages/app/Maintenance'));
const Reports = lazy(() => import('../pages/app/Reports'));
const SettingsPage = lazy(() => import('../pages/app/SettingsPage'));

function PageLoading() {
  return (
    <div className="space-y-3 py-6">
      <div className="skeleton h-8 w-64" />
      <div className="skeleton h-24 w-full" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
      </div>
      <p className="text-center text-[13px] text-slate">Loading…</p>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, ready } = useApp();
  const location = useLocation();
  if (!ready) return <PageLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  const { ready } = useApp();
  const { pathname } = useLocation();

  return (
    <Suspense fallback={<PageLoading />}>
      <RouteErrorBoundary resetKey={pathname}>
      <Routes>
        <Route
          path="/"
          element={
            <PublicLayout>
              <Landing />
            </PublicLayout>
          }
        />
        <Route
          path="/login"
          element={
            <PublicLayout>
              <Login />
            </PublicLayout>
          }
        />
        <Route
          path="/register"
          element={
            <PublicLayout>
              <Register />
            </PublicLayout>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicLayout>
              <ForgotPassword />
            </PublicLayout>
          }
        />
        <Route
          path="/help"
          element={
            <PublicLayout>
              <Help />
            </PublicLayout>
          }
        />
        <Route
          path="/demo"
          element={
            <PublicLayout>
              <Demo />
            </PublicLayout>
          }
        />
        <Route
          path="/contact"
          element={
            <PublicLayout>
              <Contact />
            </PublicLayout>
          }
        />

        {/* Farmer flow — own shell, no vendor navigation. */}
        <Route path="/kaam" element={<WorkType />} />
        <Route path="/kaam/khet" element={<FieldDetails />} />
        <Route path="/kaam/quotes" element={<Quotes />} />
        <Route path="/kaam/book" element={<Book />} />

        <Route
          path="/vendor/join"
          element={
            <PublicLayout>
              <VendorJoin />
            </PublicLayout>
          }
        />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="requests" element={<Requests />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="bookings/new" element={<BookingNew />} />
          <Route path="bookings/:id" element={<BookingDetail />} />
          <Route path="bookings/:id/edit" element={<BookingNew />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="dispatch" element={<DispatchBoard />} />
          <Route path="machinery" element={<MachineryList />} />
          <Route path="machinery/:id" element={<MachineryDetail />} />
          <Route path="operators" element={<Operators />} />
          <Route path="maintenance" element={<Maintenance />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={ready ? <Navigate to="/" replace /> : <PageLoading />} />
      </Routes>
      </RouteErrorBoundary>
    </Suspense>
  );
}
