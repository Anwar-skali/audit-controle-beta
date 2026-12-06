import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ACCOUNTS } from '../services/auth';

export function LoginPage() {
  const { isAuthenticated, login, mode, setMode, health } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/';

  const [username, setUsername] = useState('anwar.auditor');
  const [password, setPassword] = useState('Audit@2026');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de connexion');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = async (demoUsername: string, demoPassword: string) => {
    setUsername(demoUsername);
    setPassword(demoPassword);
    setError(null);
    if (mode === 'DEMO') {
      setSubmitting(true);
      try {
        await login(demoUsername, demoPassword);
        navigate(from, { replace: true });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Échec de connexion');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-3xl overflow-hidden bg-white shadow-2xl ring-1 ring-slate-800/50">
        {/* Left Branding & Mode Panel */}
        <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">AuditPulse</h1>
              <p className="mt-1 text-xs text-indigo-200 leading-relaxed">
                Plateforme Intelligente de Contrôle Continu, d’Audit et de Gestion des Risques
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
              Mode d’authentification (BF-ADM-01)
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/70 p-1 ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => setMode('DEMO')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === 'DEMO'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                JWT Démo
              </button>
              <button
                type="button"
                onClick={() => setMode('LIVE')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === 'LIVE'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Backend Live
              </button>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {mode === 'DEMO'
                ? 'Génère un jeton JWT local (HS256 structuré) avec expiration et contrôle RBAC.'
                : `Envoie POST /api/auth/login vers API Gateway (:8080 · ${
                    health.gateway ? 'En ligne' : 'Hors ligne'
                  }) et attache Bearer JWT.`}
            </p>
          </div>

          <div className="text-[11px] text-slate-400 border-t border-white/10 pt-4">
            RNF-01 · RNF-02 — Authentification & moindre privilège par rôle.
          </div>
        </div>

        {/* Right Login Form & Quick Demo Accounts */}
        <div className="lg:col-span-3 p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Connexion</h2>
            <p className="mt-1 text-xs text-slate-500">
              Identifiez-vous pour accéder à votre espace habilité.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Identifiant ou email
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex: anwar.auditor"
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Authentification...' : 'Se connecter'}
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-indigo-600" />
                Comptes de démonstration (RBAC)
              </span>
              <span className="text-[11px] text-slate-400">
                {mode === 'DEMO' ? 'Connexion en 1 clic' : 'Pré-remplir'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.user.id}
                  type="button"
                  onClick={() => handleQuickFill(acc.user.username, acc.password)}
                  className="text-left rounded-xl border border-slate-200 p-3 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {acc.label}
                    </span>
                    <span className="font-mono text-[10px] rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                      {acc.user.role}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-mono text-indigo-600 truncate">
                    {acc.user.username} / {acc.password}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
