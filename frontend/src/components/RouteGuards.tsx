import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types/audit';

export function ProtectedRoute() {
  const { isAuthenticated } = useApp();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { role, session, logout } = useApp();

  if (!allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg mt-12 rounded-2xl bg-white p-8 border border-rose-200 shadow-sm text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <span className="font-mono text-xs font-bold text-rose-600">
            HTTP 403 · RNF-01 / BF-ADM-02
          </span>
          <h1 className="text-xl font-bold text-slate-900">
            Accès refusé (Moindre privilège)
          </h1>
          <p className="text-sm text-slate-600">
            Votre profil actuel (<strong>{session?.user.role}</strong>) n’est pas habilité à consulter cette ressource.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Retour à l’accueil
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Changer de compte
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
