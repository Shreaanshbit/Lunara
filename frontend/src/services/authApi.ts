export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  success: true;
  token: string;
  user: AuthUser;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const TOKEN_KEY = 'lunara.auth.token';
const USER_KEY = 'lunara.auth.user';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

async function postAuth(path: '/auth/login' | '/auth/signup', body: object): Promise<AuthResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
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
    user: {
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
    },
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

export function clearAuthSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

export function getAuthToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}
