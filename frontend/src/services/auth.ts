import type { AuthSession, AuthUser, UserRole } from '../types/audit';

const AUTH_STORAGE_KEY = 'audit_platform_auth_session_v1';

export interface DemoAccount {
  user: AuthUser;
  password: string;
  label: string;
  description: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    user: {
      id: 'u-auditor-1',
      username: 'anwar.auditor',
      fullName: 'Anwar Dahbi Skali',
      email: 'anwar.auditor@audit-platform.internal',
      role: 'AUDITOR',
    },
    password: 'Audit@2026',
    label: 'Auditeur',
    description: 'Investigation des constats, preuves et assistance IA',
  },
  {
    user: {
      id: 'u-supervisor-1',
      username: 'mehdi.responsable',
      fullName: 'Mehdi El Bidaoui',
      email: 'mehdi.responsable@audit-platform.internal',
      role: 'SUPERVISOR',
    },
    password: 'Audit@2026',
    label: 'Responsable d’Audit',
    description: 'Supervision, validation de clôture, ETL et BI',
  },
  {
    user: {
      id: 'u-direction-1',
      username: 'direction',
      fullName: 'Direction Générale',
      email: 'direction@audit-platform.internal',
      role: 'DIRECTION',
    },
    password: 'Audit@2026',
    label: 'Direction',
    description: 'Tableaux de bord exécutifs et indicateurs BI (lecture)',
  },
  {
    user: {
      id: 'u-admin-1',
      username: 'admin',
      fullName: 'Administrateur Système',
      email: 'admin@audit-platform.internal',
      role: 'ADMIN',
    },
    password: 'Admin@2026',
    label: 'Administrateur',
    description: 'Accès complet, RBAC, journaux et santé microservices',
  },
];

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = decodeURIComponent(
      Array.from(atob(padded))
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function buildDemoJwt(user: AuthUser, ttlSeconds = 8 * 3600): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.username,
      uid: user.id,
      name: user.fullName,
      email: user.email,
      role: user.role,
      iss: 'audit-platform-demo',
      iat: nowSec,
      exp: nowSec + ttlSeconds,
    })
  );
  const signature = toBase64Url(`demo-sig-${user.id}-${nowSec}`);
  return `${header}.${payload}.${signature}`;
}

export function normalizeRole(rawRole: unknown): UserRole {
  const str = String(rawRole || 'AUDITOR')
    .toUpperCase()
    .replace(/^ROLE_/, '');
  if (str === 'SUPERVISOR' || str === 'RESPONSABLE') return 'SUPERVISOR';
  if (str === 'DIRECTION') return 'DIRECTION';
  if (str === 'ADMIN' || str === 'ADMINISTRATOR') return 'ADMIN';
  return 'AUDITOR';
}

export function isSessionValid(session: AuthSession | null): boolean {
  if (!session || !session.token) return false;
  return session.expiresAt > Date.now();
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!isSessionValid(parsed)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function authenticateDemoAccount(
  usernameOrEmail: string,
  password: string
): AuthSession {
  const identifier = usernameOrEmail.trim().toLowerCase();
  const match = DEMO_ACCOUNTS.find(
    (acc) =>
      (acc.user.username.toLowerCase() === identifier ||
        acc.user.email.toLowerCase() === identifier) &&
      acc.password === password
  );

  if (!match) {
    throw new Error('Identifiant ou mot de passe incorrect.');
  }

  const ttlSeconds = 8 * 3600;
  const token = buildDemoJwt(match.user, ttlSeconds);
  return {
    token,
    user: match.user,
    expiresAt: Date.now() + ttlSeconds * 1000,
    source: 'DEMO_JWT',
  };
}

export const ROUTE_PERMISSIONS: Record<string, UserRole[]> = {
  '/': ['AUDITOR', 'SUPERVISOR', 'DIRECTION', 'ADMIN'],
  '/suppliers': ['AUDITOR', 'SUPERVISOR', 'ADMIN'],
  '/transactions': ['AUDITOR', 'SUPERVISOR', 'ADMIN'],
  '/controls': ['AUDITOR', 'SUPERVISOR', 'ADMIN'],
  '/findings': ['AUDITOR', 'SUPERVISOR', 'DIRECTION', 'ADMIN'],
  '/supervisor': ['SUPERVISOR', 'DIRECTION', 'ADMIN'],
  '/notifications': ['AUDITOR', 'SUPERVISOR', 'ADMIN'],
  '/admin': ['ADMIN'],
};

export function canAccessRoute(role: UserRole, path: string): boolean {
  const allowed = ROUTE_PERMISSIONS[path];
  if (!allowed) return true;
  return allowed.includes(role);
}
