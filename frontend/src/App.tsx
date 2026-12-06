import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { ProtectedRoute, RequireRole } from './components/RouteGuards';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { TransactionDetailPage } from './pages/TransactionDetailPage';
import { ControlsPage } from './pages/ControlsPage';
import { FindingsPage } from './pages/FindingsPage';
import { FindingDetailPage } from './pages/FindingDetailPage';
import { SupervisorBiPage } from './pages/SupervisorBiPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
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
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
