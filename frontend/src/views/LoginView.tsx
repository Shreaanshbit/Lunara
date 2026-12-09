import React, { useState } from 'react';
import { NavPath } from '../types';
import { AuthNavbar } from '../components/AuthNavbar';
import { MoonPhases } from '../components/MoonPhases';
import { login, type AuthResponse } from '../services/authApi';

interface LoginViewProps {
  onNavigate: (path: NavPath) => void;
  onLoginSuccess: (auth: AuthResponse, rememberMe: boolean) => void;
}

const inputClass =
  'w-full pl-11 pr-space-md py-3 rounded-lg bg-surface-container-low text-on-surface placeholder:text-on-surface-variant/50 font-body-md text-body-md transition-all duration-200 outline-none focus:bg-surface-container-lowest focus:shadow-[0_0_0_2px_#8e4647]';
const iconClass =
  'material-symbols-outlined absolute left-space-sm text-on-surface-variant text-[20px] pointer-events-none';

export const LoginView: React.FC<LoginViewProps> = ({ onNavigate, onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authStatus, setAuthStatus] = useState<'idle' | 'verifying' | 'success'>('idle');
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAuthStatus('verifying');

    try {
      const auth = await login(email.trim(), password);
      setAuthStatus('success');
      onLoginSuccess(auth, rememberMe);
    } catch (loginError) {
      setAuthStatus('idle');
      setError(loginError instanceof Error ? loginError.message : 'Login failed. Please try again.');
    }
  };

  const busy = authStatus === 'verifying' || authStatus === 'success';

  return (
    <div className="bg-surface font-body-md text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      <AuthNavbar onNavigate={onNavigate} activePage="login" />

      <main className="relative flex-grow flex items-center justify-center px-margin pt-24 pb-space-xl overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-primary/10 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[860px] h-[860px] rounded-full border border-primary/5 pointer-events-none" />
        <div className="absolute -top-16 left-1/4 w-96 h-96 bg-primary-fixed/25 rounded-full blur-3xl pointer-events-none -z-0" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none -z-0" />

        <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-space-lg">
          <div className="w-full bg-surface-container-lowest rounded-xl border border-surface-container shadow-[0_12px_36px_-4px_rgba(45,41,38,0.06),0_2px_8px_rgba(45,41,38,0.03)] p-space-lg md:p-space-xl">
          <div className="mb-space-lg text-center">
            <img src="/lunara-logo.png" alt="" className="h-16 w-auto mx-auto mb-space-sm" />
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight mb-space-2xs">
              Welcome back
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Log in to continue your journal.
            </p>
          </div>

          <form className="space-y-space-md" onSubmit={handleLogin}>
            <div className="space-y-space-2xs">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="loginEmail">
                Email
              </label>
              <div className="relative flex items-center">
                <span className={iconClass}>mail</span>
                <input
                  autoComplete="email"
                  className={inputClass}
                  id="loginEmail"
                  name="email"
                  placeholder="name@example.com"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-space-2xs">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="loginPassword">
                Password
              </label>
              <div className="relative flex items-center">
                <span className={iconClass}>lock</span>
                <input
                  autoComplete="current-password"
                  className={`${inputClass} pr-11`}
                  id="loginPassword"
                  name="password"
                  placeholder="Your password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-space-sm text-on-surface-variant hover:text-on-surface transition-colors p-space-2xs flex items-center justify-center rounded cursor-pointer"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <label className="flex items-center gap-space-xs cursor-pointer select-none w-fit">
              <input
                className="w-4 h-4 rounded cursor-pointer accent-primary"
                id="rememberDevice"
                name="rememberDevice"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span className="font-body-sm text-body-sm text-on-surface-variant">Remember me</span>
            </label>

            {error && (
              <p className="rounded-lg bg-error-container px-space-sm py-space-xs text-error font-body-sm" role="alert">
                {error}
              </p>
            )}

            <button
              className={`w-full py-3.5 px-space-lg rounded-full font-label-lg text-label-lg flex items-center justify-center gap-space-xs transition-all duration-200 cursor-pointer active:scale-[0.99] disabled:cursor-default ${
                authStatus === 'success'
                  ? 'bg-tertiary text-on-tertiary'
                  : 'bg-primary hover:bg-primary-container text-on-primary'
              }`}
              type="submit"
              disabled={busy}
            >
              {authStatus === 'verifying' && (
                <span className="material-symbols-outlined text-[18px] animate-spin">sync</span>
              )}
              <span>
                {authStatus === 'verifying' ? 'Logging in...' : authStatus === 'success' ? 'Welcome back' : 'Log in'}
              </span>
            </button>
          </form>

          <p className="mt-space-lg text-center font-body-sm text-body-sm text-on-surface-variant">
            New to Lunara?{' '}
            <button
              type="button"
              onClick={() => onNavigate('signup')}
              className="text-primary font-label-md text-label-md font-semibold hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </p>
          </div>
          <MoonPhases />
        </div>
      </main>
    </div>
  );
};