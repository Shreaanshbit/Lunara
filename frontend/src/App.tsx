/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  CycleInsightSummary,
  CycleInsightsAnalytics,
  CycleRecord,
  MoodLog,
  NavPath,
  SymptomLog,
  UserProfile,
} from './types';
import { Navigation } from './components/Navigation';
import { DashboardView } from './views/DashboardView';
import { LunaraAIView } from './views/LunaraAIView';
import { MyCycleView } from './views/MyCycleView';
import { InsightsView } from './views/InsightsView';
import { MoodView } from './views/MoodView';
import { SymptomsView } from './views/SymptomsView';
import { ProfileSettingsView } from './views/ProfileSettingsView';
import { LandingPage } from './views/LandingPage';
import { LoginView } from './views/LoginView';
import { SignUpView } from './views/SignUpView';
import { LogMoodModal } from './components/modals/LogMoodModal';
import { LogSymptomsModal } from './components/modals/LogSymptomsModal';
import { PeriodStartedModal } from './components/modals/PeriodStartedModal';
import { getCurrentCycleLogs } from './utils/cycleLogGrouping';
import {
  clearAuthSession,
  fetchCurrentUser,
  getAuthToken,
  getStoredAuthUser,
  purgeBiologicalData,
  saveAuthSession,
  updateCurrentUser,
  type AuthResponse,
  type AuthUser,
} from './services/authApi';
import {
  createCycle,
  createMoodLog,
  createSymptomLog,
  deleteCycle,
  deleteMoodLog,
  deleteSymptomLog,
  fetchCurrentCycleInsight,
  fetchCycleInsights,
  fetchCycles,
  fetchMoodLogs,
  fetchSymptomLogs,
  updateCycle,
  UnauthorizedError,
} from './services/lunaraApi';

const toUserProfile = (authUser?: AuthUser | null): UserProfile => {
  const name = authUser?.name || 'Friend';
  const preferredName =
    (authUser?.preferredName && authUser.preferredName.trim()) ||
    name.split(/\s+/)[0] ||
    'Friend';

  return {
    id: authUser?.id || '',
    name,
    preferredName,
    email: authUser?.email || '',
    cycleLength: authUser?.cycleLength ?? 28,
    typicalPeriodDays: authUser?.typicalPeriodDays ?? 5,
    lutealSpan: authUser?.lutealSpan ?? 14,
    notificationsEnabled: authUser?.notificationsEnabled ?? true,
    biometricsActive: authUser?.biometricsActive ?? true,
    sleepHours: authUser?.sleepHours ?? '7h 15m',
  };
};

const PUBLIC_PATHS: NavPath[] = ['landing', 'login', 'signup'];

export default function App() {
  const [currentPath, setCurrentPath] = useState<NavPath>(() =>
    getAuthToken() ? 'dashboard' : 'landing'
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    toUserProfile(getStoredAuthUser())
  );
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);
  const [currentMood, setCurrentMood] = useState<MoodLog | null>(null);
  const [symptoms, setSymptoms] = useState<SymptomLog[]>([]);
  const [cycles, setCycles] = useState<CycleRecord[]>([]);
  const [cycleInsight, setCycleInsight] = useState<CycleInsightSummary | null>(null);
  const [insightsAnalytics, setInsightsAnalytics] = useState<CycleInsightsAnalytics | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const hasCycleHistory = cycles.length > 0;
  const currentCycleMood = hasCycleHistory
    ? getCurrentCycleLogs(cycles, moodLogs, (mood) => mood.createdAt)[0] ?? null
    : currentMood;
  const currentCycleSymptoms = hasCycleHistory
    ? getCurrentCycleLogs(cycles, symptoms, (symptom) => symptom.createdAt)
    : symptoms;

  // Modals state
  const [isLogMoodOpen, setIsLogMoodOpen] = useState(false);
  const [isLogSymptomsOpen, setIsLogSymptomsOpen] = useState(false);
  const [symptomCategory, setSymptomCategory] = useState<SymptomLog['category'] | null>(null);
  const [isPeriodStartedOpen, setIsPeriodStartedOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<CycleRecord | null>(null);

  const handleUnauthorized = useCallback(() => {
    clearAuthSession();
    setUserProfile(toUserProfile(null));
    setMoodLogs([]);
    setCurrentMood(null);
    setSymptoms([]);
    setCycles([]);
    setCycleInsight(null);
    setInsightsAnalytics(null);
    setCurrentPath('login');
  }, []);

  const openLogSymptoms = (category?: SymptomLog['category']) => {
    setSymptomCategory(category ?? null);
    setIsLogSymptomsOpen(true);
  };

  const refreshInsights = useCallback(async () => {
    try {
      const [insightSummary, analytics] = await Promise.all([
        fetchCurrentCycleInsight(),
        fetchCycleInsights(),
      ]);
      setCycleInsight(insightSummary);
      setInsightsAnalytics(analytics);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
      }
    }
  }, [handleUnauthorized]);

  const loadSanctuaryData = useCallback(async () => {
    if (!getAuthToken()) return;
    setIsSyncing(true);
    try {
      const results = await Promise.allSettled([
        fetchCurrentUser(),
        fetchMoodLogs(),
        fetchSymptomLogs(),
        fetchCycles(),
        fetchCurrentCycleInsight(),
        fetchCycleInsights(),
      ]);

      for (const r of results) {
        if (r.status === 'rejected' && r.reason instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
      }

      const [userRes, moodRes, symRes, cycleRes, cycleInsightRes, analyticsRes] = results;

      if (userRes.status === 'fulfilled') {
        setUserProfile(toUserProfile(userRes.value));
      }
      if (moodRes.status === 'fulfilled') {
        setMoodLogs(moodRes.value.logs);
        setCurrentMood(moodRes.value.latestLog);
      }
      if (symRes.status === 'fulfilled') {
        setSymptoms(symRes.value);
      }
      if (cycleRes.status === 'fulfilled') {
        setCycles(cycleRes.value.cycles);
      }
      if (cycleInsightRes.status === 'fulfilled') {
        setCycleInsight(cycleInsightRes.value);
      }
      if (analyticsRes.status === 'fulfilled') {
        setInsightsAnalytics(analyticsRes.value);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (getAuthToken()) {
      loadSanctuaryData();
    }
  }, [loadSanctuaryData]);

  const navigate = useCallback(
    (path: NavPath) => {
      if (!PUBLIC_PATHS.includes(path) && !getAuthToken()) {
        setCurrentPath('login');
        return;
      }
      setCurrentPath(path);
    },
    []
  );

  // Handlers wired to backend
  const handleSaveMood = async (payload: {
    primaryMood: string;
    stress: number;
    anxiety: number;
    energy: number;
    creativeInception?: number;
    somaticTension?: number;
    notes?: string;
  }) => {
    try {
      const saved = await createMoodLog(payload);
      setCurrentMood(saved);
      setMoodLogs((prev) => [saved, ...prev]);
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleDeleteMood = async (id: string) => {
    try {
      await deleteMoodLog(id);
      const remaining = moodLogs.filter((log) => log.id !== id);
      setMoodLogs(remaining);
      if (currentMood?.id === id) {
        setCurrentMood(remaining[0] ?? null);
      }
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleAddSymptom = async (payload: {
    name: string;
    category: SymptomLog['category'];
    severity: number;
  }) => {
    try {
      const saved = await createSymptomLog(payload);
      setSymptoms((prev) => [saved, ...prev]);
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleDeleteSymptom = async (id: string) => {
    try {
      await deleteSymptomLog(id);
      setSymptoms((prev) => prev.filter((s) => s.id !== id));
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handlePeriodStarted = async (payload: {
    periodStart: string;
    periodEnd?: string | null;
    flowIntensity: CycleRecord['flowIntensity'];
  }) => {
    try {
      const created = await createCycle(payload);
      setCycles((prev) => [created, ...prev]);
      const [cycleRes] = await Promise.all([fetchCycles(), refreshInsights()]);
      setCycles(cycleRes.cycles);
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleDeleteCycle = async (id: string) => {
    try {
      await deleteCycle(id);
      setCycles((prev) => prev.filter((c) => c.id !== id));
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleEditCycle = async (
    id: string,
    payload: {
      periodStart: string;
      periodEnd?: string | null;
      flowIntensity: CycleRecord['flowIntensity'];
    }
  ) => {
    try {
      await updateCycle(id, payload);
      const [cycleRes] = await Promise.all([fetchCycles(), refreshInsights()]);
      setCycles(cycleRes.cycles);
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    try {
      const updated = await updateCurrentUser(updates);
      setUserProfile(toUserProfile(updated));
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handlePurgeData = async () => {
    try {
      await purgeBiologicalData();
      setMoodLogs([]);
      setCurrentMood(null);
      setSymptoms([]);
      setCycles([]);
      await refreshInsights();
    } catch (err) {
      if (err instanceof UnauthorizedError) handleUnauthorized();
      throw err;
    }
  };

  const handleChatLogsExtracted = (logs: { symptoms: SymptomLog[]; moods: MoodLog[] }) => {
    if (logs.symptoms.length > 0) {
      setSymptoms((prev) => [...logs.symptoms, ...prev]);
    }
    if (logs.moods.length > 0) {
      setMoodLogs((prev) => [...logs.moods, ...prev]);
      setCurrentMood(logs.moods[0]);
    }
    void refreshInsights();
  };

  const handleLoginSuccess = (auth: AuthResponse, rememberMe: boolean) => {
    saveAuthSession(auth, rememberMe);
    setUserProfile(toUserProfile(auth.user));
    setCurrentPath('dashboard');
    loadSanctuaryData();
  };

  const handleSignUpSuccess = (auth: AuthResponse) => {
    saveAuthSession(auth, true);
    setUserProfile(toUserProfile(auth.user));
    setCurrentPath('dashboard');
    loadSanctuaryData();
  };

  const handleSignOut = () => {
    clearAuthSession();
    setUserProfile(toUserProfile(null));
    setMoodLogs([]);
    setCurrentMood(null);
    setSymptoms([]);
    setCycles([]);
    setCycleInsight(null);
    setInsightsAnalytics(null);
    setCurrentPath('login');
  };

  // Full-bleed views (Landing, Sign-in, Sign-up)
  if (currentPath === 'landing') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (currentPath === 'login') {
    return (
      <LoginView
        onNavigate={navigate}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (currentPath === 'signup') {
    return (
      <SignUpView
        onNavigate={navigate}
        onSignUpSuccess={handleSignUpSuccess}
      />
    );
  }

  // Dashboard & Sanctuary Workspace Shell
  return (
    <div className="bg-background font-body-md text-on-surface antialiased selection:bg-primary-fixed selection:text-on-primary-fixed min-h-screen">
      <Navigation
        currentPath={currentPath}
        onNavigate={navigate}
        cycleInsight={cycleInsight}
      />

      <div className="md:pl-80">
        <main className="relative bg-background min-h-screen pb-20 md:pb-0">
          {isSyncing && (
            <div className="fixed bottom-4 right-4 z-40 px-3 py-1.5 rounded-full bg-surface-container-lowest shadow-md border border-surface-container-high flex items-center gap-2 text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[15px] animate-spin text-primary">sync</span>
              <span>Syncing sanctuary...</span>
            </div>
          )}

          {currentPath === 'dashboard' && (
            <DashboardView
              onNavigate={navigate}
              onOpenLogMood={() => setIsLogMoodOpen(true)}
              onOpenLogSymptoms={openLogSymptoms}
              currentMood={currentCycleMood}
              symptoms={symptoms}
              cycles={cycles}
              userProfile={userProfile}
              cycleInsight={cycleInsight}
              insightsAnalytics={insightsAnalytics}
            />
          )}

          {currentPath === 'my-cycle' && (
            <MyCycleView
              onNavigate={navigate}
              onOpenLogSymptoms={openLogSymptoms}
              onOpenPeriodStarted={() => {
                setEditingCycle(null);
                setIsPeriodStartedOpen(true);
              }}
              onEditCycle={(cycle) => {
                setEditingCycle(cycle);
                setIsPeriodStartedOpen(true);
              }}
              cycles={cycles}
              cycleInsight={cycleInsight}
              userProfile={userProfile}
              onDeleteCycle={handleDeleteCycle}
            />
          )}

          {currentPath === 'lunara-ai' && (
            <LunaraAIView
              onNavigate={navigate}
              onOpenLogSymptoms={openLogSymptoms}
              currentMood={currentCycleMood}
              symptoms={currentCycleSymptoms}
              userProfile={userProfile}
              cycleInsight={cycleInsight}
              insightsAnalytics={insightsAnalytics}
              onChatLogsExtracted={handleChatLogsExtracted}
            />
          )}

          {currentPath === 'insights' && (
            <InsightsView
              onNavigate={navigate}
              insightsAnalytics={insightsAnalytics}
              cycleInsight={cycleInsight}
              cycles={cycles}
            />
          )}

          {currentPath === 'mood' && (
            <MoodView
              onNavigate={navigate}
              currentMood={currentCycleMood}
              moodLogs={moodLogs}
              cycles={cycles}
              cycleInsight={cycleInsight}
              onSaveMood={handleSaveMood}
              onDeleteMood={handleDeleteMood}
            />
          )}

          {currentPath === 'symptoms' && (
            <SymptomsView
              onNavigate={navigate}
              onOpenLogSymptoms={openLogSymptoms}
              symptoms={symptoms}
              cycles={cycles}
              onDeleteSymptom={handleDeleteSymptom}
            />
          )}

          {currentPath === 'profile-settings' && (
            <ProfileSettingsView
              onNavigate={navigate}
              userProfile={userProfile}
              onSaveProfile={handleSaveProfile}
              onPurgeData={handlePurgeData}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Interactive Global Modals */}
      <LogMoodModal
        isOpen={isLogMoodOpen}
        onClose={() => setIsLogMoodOpen(false)}
        currentMood={currentCycleMood}
        onSave={handleSaveMood}
      />

      <LogSymptomsModal
        isOpen={isLogSymptomsOpen}
        onClose={() => {
          setIsLogSymptomsOpen(false);
          setSymptomCategory(null);
        }}
        initialCategory={symptomCategory ?? undefined}
        onAddSymptom={handleAddSymptom}
      />

      <PeriodStartedModal
        isOpen={isPeriodStartedOpen}
        onClose={() => {
          setIsPeriodStartedOpen(false);
          setEditingCycle(null);
        }}
        cycleToEdit={editingCycle}
        onPeriodStarted={handlePeriodStarted}
        onEditCycle={handleEditCycle}
      />

    </div>
  );
}
