import React, { useState, useEffect } from 'react';
import { NavPath, UserProfile } from '../types';

interface ProfileSettingsViewProps {
  onNavigate: (path: NavPath) => void;
  userProfile: UserProfile;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void> | void;
  onPurgeData: () => Promise<void> | void;
  onSignOut: () => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  onNavigate,
  userProfile,
  onSaveProfile,
  onPurgeData,
  onSignOut,
}) => {
  const [preferredName, setPreferredName] = useState(userProfile.preferredName);
  const [email, setEmail] = useState(userProfile.email);
  const [cycleLength, setCycleLength] = useState(userProfile.cycleLength);
  const [typicalPeriodDays, setTypicalPeriodDays] = useState(userProfile.typicalPeriodDays);
  const [lutealSpan, setLutealSpan] = useState(userProfile.lutealSpan);
  const [notificationsEnabled, setNotificationsEnabled] = useState(userProfile.notificationsEnabled);
  const [isSaving, setIsSaving] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [showPurgeModal, setShowPurgeModal] = useState(false);

  useEffect(() => {
    setPreferredName(userProfile.preferredName);
    setEmail(userProfile.email);
    setCycleLength(userProfile.cycleLength);
    setTypicalPeriodDays(userProfile.typicalPeriodDays);
    setLutealSpan(userProfile.lutealSpan);
    setNotificationsEnabled(userProfile.notificationsEnabled);
  }, [userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      await onSaveProfile({
        preferredName: preferredName.trim(),
        email: email.trim(),
        cycleLength,
        typicalPeriodDays,
        lutealSpan,
        notificationsEnabled,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmPurge = async () => {
    setError('');
    setIsPurging(true);
    try {
      await onPurgeData();
      setShowPurgeModal(false);
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to purge biological records.');
    } finally {
      setIsPurging(false);
    }
  };

  return (
    <div className="flex flex-col w-full">
      <div className="max-w-[1000px] w-full mx-auto px-gutter md:px-margin-desktop py-space-xl flex flex-col gap-space-2xl">
        {/* Header */}
        <section className="flex flex-col gap-space-2xs">
          <div className="flex items-center gap-space-xs text-primary font-label-md text-label-md uppercase tracking-wider">
            <span className="material-symbols-outlined text-[16px]">settings</span>
            <span>Sanctuary Preferences</span>
          </div>
          <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
            Profile &amp; Security Settings
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            Manage your account, cycle preferences, and data.
          </p>
        </section>

        <form onSubmit={handleSave} className="flex flex-col gap-space-xl">
          {error && (
            <div className="rounded-xl bg-error-container/70 text-on-error-container px-4 py-3 text-sm font-medium">
              {error}
            </div>
          )}
          {/* Identity & Account Card */}
          <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-md">
            <h3 className="font-headline-sm text-headline-sm text-on-surface">Account Identity</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Preferred Name</label>
                <input
                  type="text"
                  value={preferredName}
                  onChange={(e) => setPreferredName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Account Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary outline-none"
                />
              </div>
            </div>
          </div>

          {/* Biological Rhythm Configuration */}
          <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-md">
            <h3 className="font-headline-sm text-headline-sm text-on-surface">Biorhythm Parameters</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Average Cycle Length</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="21"
                    max="45"
                    value={cycleLength}
                    onChange={(e) => setCycleLength(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md font-semibold text-center outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">days</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Typical Period Duration</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={typicalPeriodDays}
                    onChange={(e) => setTypicalPeriodDays(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md font-semibold text-center outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">days</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Average Luteal Span</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="10"
                    max="16"
                    value={lutealSpan}
                    onChange={(e) => setLutealSpan(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md font-semibold text-center outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">days</span>
                </div>
              </div>
            </div>
          </div>

          {/* Notification Preferences */}
          <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-md">
            <h3 className="font-headline-sm text-headline-sm text-on-surface">Notifications</h3>
            <div className="p-space-sm rounded-xl bg-surface-container-low flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="font-label-md text-label-md text-on-surface font-semibold">
                  Notifications
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant text-xs">
                  Turn account notifications on or off.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                  notificationsEnabled ? 'bg-primary' : 'bg-surface-container-highest'
                }`}
              >
                <span
                  className={`absolute top-1 w-4 h-4 rounded-full bg-on-primary transition-all ${
                    notificationsEnabled ? 'left-7' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between pt-space-xs">
            <button
              type="button"
              onClick={() => setShowPurgeModal(true)}
              className="text-error font-label-md text-label-md hover:underline flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">delete_forever</span>
              <span>Instant Biological Data Purge</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-space-xl py-3 rounded-full bg-primary text-on-primary font-label-lg text-label-lg font-semibold hover:bg-primary-container shadow-sm active:scale-98 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]">
                {savedSuccess ? 'check' : 'save'}
              </span>
              <span>
                {isSaving ? 'Saving...' : savedSuccess ? 'Preferences Saved' : 'Save Sanctuary Settings'}
              </span>
            </button>
          </div>
        </form>

        <div className="border-t border-surface-container-high pt-space-lg flex items-center justify-between">
          <div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface">Sign out</h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Lock this sanctuary on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="px-space-lg py-2.5 rounded-full border border-error/40 text-error font-label-md text-label-md font-semibold hover:bg-error-container/40 transition-colors cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Instant Purge Modal */}
      {showPurgeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-background/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl flex flex-col gap-space-md border border-error/30">
            <div className="flex items-center gap-2 text-error">
              <span className="material-symbols-outlined text-[24px]">warning</span>
              <h3 className="font-headline-sm text-headline-sm">Permanent Purge</h3>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              Confirming permanently deletes your cycle, mood, symptom, and chat records from your account. This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-space-xs">
              <button
                type="button"
                onClick={() => setShowPurgeModal(false)}
                className="px-space-md py-2 rounded-full font-label-md text-label-md text-on-surface-variant hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPurging}
                onClick={handleConfirmPurge}
                className="px-space-lg py-2 rounded-full font-label-md text-label-md bg-error text-on-error font-semibold hover:opacity-90 shadow-sm disabled:opacity-60"
              >
                {isPurging ? 'Purging...' : 'Confirm & Purge All Records'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
