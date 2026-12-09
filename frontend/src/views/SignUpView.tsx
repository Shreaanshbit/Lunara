import React, { useState } from 'react';
import { NavPath } from '../types';
import { AuthNavbar } from '../components/AuthNavbar';
import { MoonPhases } from '../components/MoonPhases';
import { signup, type AuthResponse } from '../services/authApi';

interface SignUpViewProps {
  onNavigate: (path: NavPath) => void;
  onSignUpSuccess: (auth: AuthResponse) => void;
}

const inputClass =
  'w-full pl-11 pr-space-md py-3 rounded-lg bg-surface-container-low text-on-surface placeholder:text-on-surface-variant/50 font-body-md text-body-md transition-all duration-200 outline-none focus:bg-surface-container-lowest focus:shadow-[0_0_0_2px_#8e4647]';
const iconClass =
  'material-symbols-outlined absolute left-space-sm text-on-surface-variant text-[20px] pointer-events-none';
const labelClass = 'block font-label-md text-label-md text-on-surface';

export const SignUpView: React.FC<SignUpViewProps> = ({ onNavigate, onSignUpSuccess }) => {
  const [preferredName, setPreferredName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const calculateStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (pwd.length >= 12 && score >= 2) score++;
    return score;
  };

  const strengthScore = calculateStrength(password);
  const strengthLabels = ['Password strength', 'Basic', 'Fair', 'Good', 'Strong'];
  const strengthColors = ['bg-error', 'bg-surface-tint', 'bg-tertiary-container', 'bg-tertiary'];

  const passwordsMatch = confirmPassword.length === 0 || password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordsMatch || !termsAccepted) return;

    setError('');
    setIsSubmitting(true);
    try {
      const auth = await signup(preferredName.trim(), email.trim(), password);
      onSignUpSuccess(auth);
    } catch (signupError) {
      setError(signupError instanceof Error ? signupError.message : 'Sign up failed. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-surface font-body-md text-body-md text-on-surface antialiased min-h-screen flex flex-col">
      <AuthNavbar onNavigate={onNavigate} activePage="signup" />

      <main className="relative flex-grow flex items-center justify-center px-margin pt-24 pb-space-xl overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-primary/10 pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[860px] h-[860px] rounded-full border border-primary/5 pointer-events-none" />
        <div className="absolute -top-16 left-1/4 w-96 h-96 bg-primary-fixed/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-secondary-container/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-space-lg">
          <div className="w-full bg-surface-container-lowest rounded-xl border border-surface-container shadow-[0_12px_36px_-4px_rgba(45,41,38,0.06),0_2px_8px_rgba(45,41,38,0.03)] p-space-lg md:p-space-xl">
          <div className="mb-space-lg text-center">
            <img src="/lunara-logo.png" alt="" className="h-16 w-auto mx-auto mb-space-sm" />
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight mb-space-2xs">
              Create your account
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Start your cycle journal in a minute.
            </p>
          </div>

          <form className="flex flex-col gap-space-md" onSubmit={handleSubmit}>
            <div className="space-y-space-2xs">
              <label className={labelClass} htmlFor="signupName">Name</label>
              <div className="relative flex items-center">
                <span className={iconClass}>person</span>
                <input
                  autoComplete="name"
                  className={inputClass}
                  id="signupName"
                  maxLength={100}
                  placeholder="What should we call you?"
                  required
                  type="text"
                  value={preferredName}
                  onChange={(e) => setPreferredName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-space-2xs">
              <label className={labelClass} htmlFor="signupEmail">Email</label>
              <div className="relative flex items-center">
                <span className={iconClass}>mail</span>
                <input
                  autoComplete="email"
                  className={inputClass}
                  id="signupEmail"
                  placeholder="name@example.com"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-space-2xs">
              <label className={labelClass} htmlFor="signupPassword">Password</label>
              <div className="relative flex items-center">
                <span className={iconClass}>lock</span>
                <input
                  autoComplete="new-password"
                  className={`${inputClass} pr-11`}
                  id="signupPassword"
                  minLength={6}
                  placeholder="At least 6 characters"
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
              {password && (
                <div className="flex items-center gap-space-xs pt-1">
                  <div className="grid grid-cols-4 gap-1.5 h-1.5 flex-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`rounded-full transition-colors duration-300 ${
                          strengthScore >= step
                            ? strengthColors[strengthScore - 1] || 'bg-tertiary'
                            : 'bg-surface-container-highest'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-on-surface-variant w-14 text-right">
                    {strengthLabels[strengthScore]}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-space-2xs">
              <label className={labelClass} htmlFor="signupConfirm">Confirm password</label>
              <div className="relative flex items-center">
                <span className={iconClass}>lock_reset</span>
                <input
                  autoComplete="new-password"
                  className={inputClass}
                  id="signupConfirm"
                  placeholder="Re-enter your password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              {!passwordsMatch && (
                <p className="text-xs text-error font-body-sm flex items-center gap-1 pt-1">
                  <span className="material-symbols-outlined text-[14px]">error</span> Passwords do not match
                </p>
              )}
            </div>

            <div className="flex items-start gap-space-xs">
              <input
                className="mt-1 w-4 h-4 rounded cursor-pointer accent-primary"
                id="terms"
                required
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
              />
              <label className="font-body-sm text-body-sm text-on-surface-variant select-none cursor-pointer" htmlFor="terms">
                I agree to the Terms of Service and Privacy Notice.
              </label>
            </div>

            {error && (
              <p className="rounded-lg bg-error-container px-space-sm py-space-xs text-error font-body-sm" role="alert">
                {error}
              </p>
            )}

            <button
              className="w-full py-3.5 px-space-lg rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg transition-all duration-200 flex items-center justify-center gap-space-xs active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!termsAccepted || !passwordsMatch || isSubmitting}
              type="submit"
            >
              {isSubmitting && <span className="material-symbols-outlined text-[18px] animate-spin">sync</span>}
              <span>{isSubmitting ? 'Creating account...' : 'Create account'}</span>
            </button>
          </form>

          <p className="mt-space-lg text-center font-body-sm text-body-sm text-on-surface-variant">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-primary font-label-md text-label-md font-semibold hover:underline cursor-pointer"
            >
              Log in
            </button>
          </p>
          </div>
          <MoonPhases />
        </div>
      </main>
    </div>
  );
};