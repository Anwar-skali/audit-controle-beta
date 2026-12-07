import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ApiError, backendApi, setUnauthorizedListener } from '../services/api';
import {
  authenticateDemoAccount,
  clearSession,
  getStoredSession,
  isSessionValid,
  normalizeRole,
  parseJwtPayload,
  saveSession,
} from '../services/auth';
import type { AuthSession, UserRole } from '../types/audit';
import { useToast } from './ToastContext';

export type DataMode = 'DEMO' | 'LIVE';

const MODE_STORAGE_KEY = 'audit_platform_mode_v1';
const LEGACY_STORAGE_KEY = 'audit_platform_frontend_state_v1';

function loadPersistedMode(): DataMode {
  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === 'DEMO' || raw === 'LIVE') return raw;
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (parsed?.mode === 'LIVE') return 'LIVE';
    }
  } catch {
    // ignore storage errors
  }
  return 'DEMO';
}

interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  role: UserRole;
  currentUserName: string;
  mode: DataMode;
  setMode: (mode: DataMode) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: (reason?: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { notifyToast } = useToast();
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [mode, setModeState] = useState<DataMode>(() => loadPersistedMode());

  const isAuthenticated = isSessionValid(session);
  const role: UserRole = session?.user.role || 'AUDITOR';
  const currentUserName = session?.user.fullName || 'Utilisateur non connecté';

  const setMode = useCallback((nextMode: DataMode) => {
    setModeState(nextMode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const logout = useCallback(
    (reason?: string) => {
      clearSession();
      setSession(null);
      if (reason) {
        notifyToast('info', reason);
      }
    },
    [notifyToast]
  );

  const login = useCallback(
    async (username: string, password: string) => {
      if (mode === 'LIVE') {
        try {
          const res = await backendApi.login({ username, password });
          const rawToken = res.token || res.accessToken;
          if (!rawToken) {
            throw new Error('Réponse d’authentification invalide : token JWT absent.');
          }
          const claims = parseJwtPayload(rawToken);
          const expSec =
            typeof claims?.exp === 'number'
              ? claims.exp
              : Math.floor(Date.now() / 1000) + (res.expiresIn || 8 * 3600);
          const claimsRole = Array.isArray(claims?.roles)
            ? claims.roles[0]
            : claims?.role;
          const resolvedRole = normalizeRole(res.user?.role || claimsRole);
          const resolvedUser = {
            id: res.user?.id || String(claims?.uid || claims?.sub || username),
            username: res.user?.username || String(claims?.sub || username),
            fullName:
              res.user?.fullName ||
              String(claims?.name || claims?.sub || username),
            email:
              res.user?.email ||
              String(claims?.email || `${username}@audit-platform.internal`),
            role: resolvedRole,
          };
          const nextSession: AuthSession = {
            token: rawToken,
            user: resolvedUser,
            expiresAt: expSec * 1000,
            source: 'BACKEND_JWT',
          };
          saveSession(nextSession);
          setSession(nextSession);
          notifyToast('success', `Bienvenue ${resolvedUser.fullName} (JWT Backend).`);
          return;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            throw new Error('Identifiants refusés par le serveur d’authentification.');
          }
          if (err instanceof ApiError && err.status !== 404) {
            throw err;
          }
          throw new Error(
            'Endpoint /api/auth/login non disponible sur la Gateway. Passez en Mode Démo ou activez Spring Security /auth/login.'
          );
        }
      }

      const demoSession = authenticateDemoAccount(username, password);
      saveSession(demoSession);
      setSession(demoSession);
      notifyToast('success', `Connecté en tant que ${demoSession.user.fullName}.`);
    },
    [mode, notifyToast]
  );

  useEffect(() => {
    setUnauthorizedListener(() => {
      logout('Session JWT expirée ou non autorisée (401). Veuillez vous reconnecter.');
    });
    return () => setUnauthorizedListener(null);
  }, [logout]);

  useEffect(() => {
    if (!session) return;
    const msLeft = session.expiresAt - Date.now();
    if (msLeft <= 0) {
      logout('Votre session JWT a expiré.');
      return;
    }
    const timer = setTimeout(() => {
      logout('Votre session JWT a expiré.');
    }, Math.min(msLeft, 2147483647));
    return () => clearTimeout(timer);
  }, [session, logout]);

  return (
    <AuthContext.Provider
      value={{
        session,
        isAuthenticated,
        role,
        currentUserName,
        mode,
        setMode,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
