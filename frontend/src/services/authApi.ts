import type { UserProfile } from '../types';

export interface AuthUser extends Partial<UserProfile> {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  success: true;
  token: string;
  user: AuthUser;
}

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN_KEY = 'lunara.auth.token';
const USER_KEY = 'lunara.auth.user';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const normalizeAuthUser = (raw: Record<string, unknown>): AuthUser => {
  const name = typeof raw.name === 'string' ? raw.name : 'Friend';
  const preferredName =
    typeof raw.preferredName === 'string' && raw.preferredName.trim()
      ? raw.preferredName
      : name.split(/\s+/)[0] || 'Friend';

  return {
    id: String(raw.id ?? ''),
    name,
    preferredName,
    email: typeof raw.email === 'string' ? raw.email : '',
    cycleLength: typeof raw.cycleLength === 'number' ? raw.cycleLength : 28,
    typicalPeriodDays: typeof raw.typicalPeriodDays === 'number' ? raw.typicalPeriodDays : 5,
    lutealSpan: typeof raw.lutealSpan === 'number' ? raw.lutealSpan : 14,
    notificationsEnabled: typeof raw.notificationsEnabled === 'boolean' ? raw.notificationsEnabled : true,
    biometricsActive: typeof raw.biometricsActive === 'boolean' ? raw.biometricsActive : true,
    sleepHours: typeof raw.sleepHours === 'string' ? raw.sleepHours : '7h 15m',
  };
};

async function postAuth(path: '/auth/login' | '/auth/signup', body: object): Promise<AuthResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Unable to connect to Lunara. Check that the backend is running and try again.');
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an invalid response. Please try again.');
  }

  if (!response.ok) {
    const message = isRecord(data) && typeof data.message === 'string'
      ? data.message
      : 'Authentication failed. Please try again.';
    throw new Error(message);
  }

  if (
    !isRecord(data) ||
    data.success !== true ||
    typeof data.token !== 'string' ||
    !isRecord(data.user) ||
    typeof data.user.id !== 'string' ||
    typeof data.user.name !== 'string' ||
    typeof data.user.email !== 'string'
  ) {
    throw new Error('The server returned an unexpected authentication response.');
  }

  return {
    success: true,
    token: data.token,
    user: normalizeAuthUser(data.user),
  };
}

export const login = (email: string, password: string) =>
  postAuth('/auth/login', { email, password });

export const signup = (name: string, email: string, password: string) =>
  postAuth('/auth/signup', { name, email, password });

export function saveAuthSession(auth: AuthResponse, rememberMe: boolean): void {
  const destination = rememberMe ? window.localStorage : window.sessionStorage;
  const other = rememberMe ? window.sessionStorage : window.localStorage;

  other.removeItem(TOKEN_KEY);
  other.removeItem(USER_KEY);
  destination.setItem(TOKEN_KEY, auth.token);
  destination.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function updateStoredAuthUser(user: AuthUser): void {
  const storage = window.localStorage.getItem(TOKEN_KEY)
    ? window.localStorage
    : window.sessionStorage;
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

export function getAuthToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredAuthUser(): AuthUser | null {
  const raw = window.localStorage.getItem(USER_KEY) ?? window.sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return isRecord(parsed) ? normalizeAuthUser(parsed) : null;
  } catch {
    return null;
  }
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const token = getAuthToken();
  if (!token) throw new Error('Not authenticated');

  const response = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !isRecord(data?.user)) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to load profile');
  }
  const user = normalizeAuthUser(data.user);
  updateStoredAuthUser(user);
  return user;
}

export async function updateCurrentUser(updates: Partial<UserProfile>): Promise<AuthUser> {
  const token = getAuthToken();
  if (!token) throw new Error('Not authenticated');

  const response = await fetch(`${API_URL}/auth/me`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  const data = await response.json();
  if (!response.ok || !isRecord(data?.user)) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to save settings');
  }
  const user = normalizeAuthUser(data.user);
  updateStoredAuthUser(user);
  return user;
}

export async function purgeBiologicalData(): Promise<void> {
  const token = getAuthToken();
  if (!token) throw new Error('Not authenticated');

  const response = await fetch(`${API_URL}/auth/me/data`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'Failed to purge records');
  }
}
