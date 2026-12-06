import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Building2,
  CheckCircle2,
  Database,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { canAccessRoute } from '../services/auth';
import type { UserRole } from '../types/audit';

const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/suppliers', label: 'Fournisseurs', icon: Building2 },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/controls', label: 'Contrôle continu', icon: Activity },
  { to: '/findings', label: 'Constats & Audit', icon: AlertTriangle },
  { to: '/supervisor', label: 'Responsable & BI', icon: Database },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin', label: 'Administration', icon: Settings },
];

const ROLE_LABELS: Record<UserRole, string> = {
  AUDITOR: 'Auditeur',
  SUPERVISOR: 'Responsable Audit',
  DIRECTION: 'Direction',
  ADMIN: 'Administrateur',
};

export function Layout() {
  const {
    session,
    logout,
    role,
    mode,
    setMode,
    health,
    refreshData,
    refreshHealth,
    loading,
    toast,
    findings,
    notifications,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openCriticalCount = findings.filter(
    (f) => f.severity === 'CRITICAL' && f.status !== 'CLOSED'
  ).length;

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    canAccessRoute(role, item.to)
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-slate-950 text-slate-100 flex flex-col border-r border-slate-800 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-400/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">
                AuditPulse
              </span>
              <span className="block text-[11px] text-slate-400">
                Contrôle Continu & IA
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/50'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.to === '/findings' && openCriticalCount > 0 && (
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-300 ring-1 ring-rose-500/40">
                    {openCriticalCount}
                  </span>
                )}
                {item.to === '/notifications' && notifications.length > 0 && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    {notifications.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Backend / Mode Status Card */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-slate-900/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Source de données
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                health.gateway ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  health.gateway ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {health.gateway ? 'Gateway :8080 OK' : 'Backend hors ligne'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
            <button
              type="button"
              onClick={() => setMode('DEMO')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'DEMO'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Mode Démo
            </button>
            <button
              type="button"
              onClick={() => setMode('LIVE')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'LIVE'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Backend Live
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {mode === 'DEMO'
              ? 'Données synthétiques & JWT local persistés.'
              : 'Appels REST Bearer JWT via API Gateway (:8080).'}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-slate-700">
                v1.1
              </span>
              <span>Plateforme Contrôle Continu, Audit & Gestion des Risques</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                refreshHealth();
                if (mode === 'LIVE') refreshData();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              title="Actualiser l'état des services"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>

            {/* Authenticated User & JWT Pill */}
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <KeyRound className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <div className="leading-tight">
                <span className="block text-xs font-semibold text-slate-900">
                  {session?.user.fullName}
                </span>
                <span className="block text-[10px] font-mono text-slate-500">
                  {ROLE_LABELS[role]} ·{' '}
                  {session?.source === 'BACKEND_JWT' ? 'JWT Backend' : 'JWT Démo'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => logout('Vous avez été déconnecté.')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
              title="Se déconnecter"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-2">
            <div
              className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ring-1 ${
                toast.type === 'success'
                  ? 'bg-emerald-950 text-emerald-50 ring-emerald-700'
                  : toast.type === 'error'
                  ? 'bg-rose-950 text-rose-50 ring-rose-700'
                  : 'bg-slate-900 text-slate-50 ring-slate-700'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
