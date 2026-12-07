import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { ProtectedRoute, RequireRole } from './components/RouteGuards';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { FindingsPage } from './pages/FindingsPage';
import { NotificationsPage } from './pages/NotificationsPage';

const TransactionDetailPage = lazy(() =>
  import('./pages/TransactionDetailPage').then((m) => ({
    default: m.TransactionDetailPage,
  }))
);
const ControlsPage = lazy(() =>
  import('./pages/ControlsPage').then((m) => ({ default: m.ControlsPage }))
);
const FindingDetailPage = lazy(() =>
  import('./pages/FindingDetailPage').then((m) => ({ default: m.FindingDetailPage }))
);
const SupervisorBiPage = lazy(() =>
  import('./pages/SupervisorBiPage').then((m) => ({ default: m.SupervisorBiPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-600 shadow-xs">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        Chargement du module...
      </div>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<DashboardPage />} />

              <Route
                path="/suppliers"
                element={
                  <RequireRole allowedRoles={['AUDITOR', 'SUPERVISOR', 'ADMIN']}>
                    <SuppliersPage />
                  </RequireRole>
                }
              />

              <Route
                path="/transactions"
                element={
                  <RequireRole allowedRoles={['AUDITOR', 'SUPERVISOR', 'ADMIN']}>
                    <TransactionsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/transactions/:id"
                element={
                  <RequireRole allowedRoles={['AUDITOR', 'SUPERVISOR', 'ADMIN']}>
                    <TransactionDetailPage />
                  </RequireRole>
                }
              />

              <Route
                path="/controls"
                element={
                  <RequireRole allowedRoles={['AUDITOR', 'SUPERVISOR', 'ADMIN']}>
                    <ControlsPage />
                  </RequireRole>
                }
              />

              <Route path="/findings" element={<FindingsPage />} />
              <Route path="/findings/:id" element={<FindingDetailPage />} />

              <Route
                path="/supervisor"
                element={
                  <RequireRole allowedRoles={['SUPERVISOR', 'DIRECTION', 'ADMIN']}>
                    <SupervisorBiPage />
                  </RequireRole>
                }
              />

              <Route
                path="/notifications"
                element={
                  <RequireRole allowedRoles={['AUDITOR', 'SUPERVISOR', 'ADMIN']}>
                    <NotificationsPage />
                  </RequireRole>
                }
              />

              <Route
                path="/admin"
                element={
                  <RequireRole allowedRoles={['ADMIN']}>
                    <AdminPage />
                  </RequireRole>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
