import React from 'react';
import {
  CycleInsightSummary,
  CycleInsightsAnalytics,
  CycleRecord,
  MoodLog,
  NavPath,
  SymptomLog,
  UserProfile,
} from '../types';
import { getCurrentCycleLogs } from '../utils/cycleLogGrouping';

interface DashboardViewProps {
  onNavigate: (path: NavPath) => void;
  onOpenLogMood: () => void;
  onOpenLogSymptoms: () => void;
  currentMood: MoodLog | null;
  symptoms: SymptomLog[];
  cycles: CycleRecord[];
  userProfile: UserProfile;
  cycleInsight: CycleInsightSummary | null;
  insightsAnalytics: CycleInsightsAnalytics | null;
}

const PHASE_DETAILS: Record<
  string,
  { name: string; title: string; advice: string; curveTitle: string }
> = {
  menstrual: {
    name: 'Menstrual',
    title: 'Restorative warmth & gentle release',
    advice:
      'Estrogen and progesterone are at baseline. Honour slower pacing, warm fluids, and comforting rest.',
    curveTitle: 'Hormone Baseline',
  },
  follicular: {
    name: 'Follicular',
    title: 'Rising clarity & creative momentum',
    advice:
      'Gradually rising estradiol supports mental focus, fresh ideas, and lighter physical movement.',
    curveTitle: 'Estradiol Rising',
  },
  ovulatory: {
    name: 'Ovulatory',
    title: 'Peak vitality & outward resonance',
    advice:
      'Estrogen and luteinizing hormone peak around mid-cycle. Great window for connection and steady hydration.',
    curveTitle: 'Ovulatory Peak',
  },
  luteal: {
    name: 'Luteal',
    title: 'Restful rhythm encouraged',
    advice:
      'Progesterone levels are naturally elevated. You may feel a desire for calmer routines, earlier bedtimes, and grounding meals.',
    curveTitle: 'Progesterone Peak',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenLogMood,
  onOpenLogSymptoms,
  currentMood,
  symptoms,
  cycles,
  userProfile,
  cycleInsight,
  insightsAnalytics,
}) => {
  const [reportExported, setReportExported] = React.useState(false);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const activePhase = cycleInsight?.hasCycles ? cycleInsight.currentPhase : null;
  const phaseInfo = PHASE_DETAILS[activePhase || 'luteal'] || PHASE_DETAILS.luteal;
  const currentDay = cycleInsight?.hasCycles ? cycleInsight.currentDay : 1;
  const cycleLength = cycleInsight?.cycleLength || userProfile.cycleLength || 28;
  const nextPeriodInDays = cycleInsight?.nextPeriodInDays;
  const currentCycleSymptoms = cycles.length > 0
    ? getCurrentCycleLogs(cycles, symptoms, (symptom) => symptom.createdAt)
    : symptoms;
  const clampedDay = Math.max(1, Math.min(currentDay, cycleLength));
  const progressPositionPercent = ((clampedDay - 0.5) / cycleLength) * 100;
  const lutealDays = Math.max(1, cycleLength - 16);
  const markerColor = activePhase === 'menstrual'
    ? 'bg-primary'
    : activePhase === 'follicular'
    ? 'bg-tertiary'
    : activePhase === 'ovulatory'
    ? 'bg-outline'
    : 'bg-secondary';

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: { name: userProfile.name, email: userProfile.email },
      cycleInsight,
      currentMood,
      symptoms,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunara-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setReportExported(true);
    setTimeout(() => setReportExported(false), 3000);
  };

  return (
    <div className="flex flex-col w-full">
      <div className="px-gutter md:px-gutter-desktop py-space-lg flex flex-col gap-space-xl max-w-[1240px] mx-auto w-full">
        {/* Dashboard Greeting & Quick Actions */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div className="flex flex-col gap-space-2xs">
            <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
              {greeting}, {userProfile.preferredName}
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant max-w-2xl">
              {cycleInsight?.hasCycles ? (
                <>
                  Day {currentDay} ·{' '}
                  <span className="text-secondary font-medium">{phaseInfo.name} phase</span>
                </>
              ) : (
                'Log your last period start in My Cycle to personalize your daily phase guidance.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-xs md:justify-end">
            <button
              onClick={onOpenLogMood}
              className="flex items-center gap-space-xs bg-primary text-on-primary px-space-md py-space-xs rounded-full font-label-md text-label-md hover:bg-primary-container transition-all active:scale-[0.98] cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">add_reaction</span>
              <span>Log Mood</span>
            </button>
            <button
              onClick={onOpenLogSymptoms}
              className="flex items-center gap-space-xs bg-surface-container-high text-on-surface hover:bg-surface-container-highest px-space-md py-space-xs rounded-full font-label-md text-label-md transition-all active:scale-[0.98] cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">vital_signs</span>
              <span>Log Symptoms</span>
            </button>
            <button
              onClick={() => onNavigate('my-cycle')}
              className="flex items-center gap-space-xs px-space-sm py-space-xs rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label-md text-label-md transition-colors cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">calendar_month</span>
              <span>Cycle</span>
            </button>
            <button
              onClick={handleExport}
              className="relative flex items-center justify-center w-9 h-9 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full transition-colors cursor-pointer"
              title="Export local JSON snapshot"
              type="button"
              aria-label="Export local JSON snapshot"
            >
              <span className="material-symbols-outlined text-[20px]">ios_share</span>
              {reportExported && (
                <span className="absolute -top-8 right-0 bg-inverse-surface text-inverse-on-surface text-[11px] font-label-sm px-2 py-1 rounded shadow-md whitespace-nowrap">
                  Snapshot downloaded
                </span>
              )}
            </button>
          </div>
        </section>

        {/* Main Content Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          {/* Left / Main Column (8 of 12 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-space-lg min-w-0">
            {/* 1. Current Cycle Card */}
            <article className="bg-surface-container-lowest rounded-xl p-space-lg md:p-space-xl shadow-sm flex flex-col gap-space-lg relative overflow-hidden">
              <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />

              {/* Top Meta Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md border-b-0 pb-0">
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">
                    Active Hormone Phase
                  </span>
                  <div className="flex items-baseline gap-space-xs">
                    <h2 className="font-headline-lg text-headline-lg text-on-surface font-normal">
                      {cycleInsight?.hasCycles ? `Cycle Day ${currentDay}` : 'Cycle Tracking'}
                    </h2>
                    <span className="font-headline-sm text-headline-sm text-on-surface-variant italic">
                      · {cycleInsight?.hasCycles ? phaseInfo.name : 'Ready to start'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-space-lg self-start sm:self-auto bg-surface-container-low px-space-md py-space-xs rounded-lg">
                  <div className="flex flex-col">
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      {cycleInsight?.isPeriodLate ? 'Period Status' : 'Next Period'}
                    </span>
                    <span className="font-label-lg text-label-lg text-primary font-bold">
                      {cycleInsight?.isPeriodLate
                        ? `${cycleInsight.daysLate} day${cycleInsight.daysLate === 1 ? '' : 's'} late`
                        : nextPeriodInDays === 0
                        ? 'Expected today'
                        : nextPeriodInDays !== null && nextPeriodInDays !== undefined
                        ? `in ${nextPeriodInDays} days`
                        : 'Log a cycle'}
                    </span>
                  </div>
                  <div className="w-px h-6 bg-surface-container-highest" />
                  <div className="flex flex-col">
                    <span className="font-label-sm text-label-sm text-on-surface-variant">Cycle Length</span>
                    <span className="font-label-lg text-label-lg text-on-surface font-semibold">
                      {cycleLength} days avg
                    </span>
                  </div>
                </div>
              </div>

              {/* Phase Visualization (Linear & Interactive Aesthetic) */}
              <div className="flex flex-col gap-space-sm pt-space-xs">
                <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm flex-wrap gap-y-1">
                  <div className={`flex items-center gap-space-2xs ${activePhase === 'menstrual' ? 'text-primary font-bold' : 'text-primary/80'}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    <span>Menstrual (1–5)</span>
                  </div>
                  <div className={`flex items-center gap-space-2xs ${activePhase === 'follicular' ? 'text-tertiary font-bold' : 'text-tertiary/80'}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                    <span>Follicular (6–13)</span>
                  </div>
                  <div className={`flex items-center gap-space-2xs ${activePhase === 'ovulatory' ? 'text-outline font-bold' : 'text-outline/80'}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-outline" />
                    <span>Ovulation (14–16)</span>
                  </div>
                  <div className={`flex items-center gap-space-2xs ${activePhase === 'luteal' ? 'text-secondary font-bold' : 'text-secondary/80'}`}>
                    <span className="w-2 h-2 rounded-full bg-secondary" />
                    <span>Luteal (17–{cycleLength})</span>
                  </div>
                </div>

                {/* Segmented Progress Bar */}
                <div
                  className="relative w-full h-4 bg-surface-container rounded-full flex p-0.5 gap-1"
                  role={cycleInsight?.hasCycles ? 'progressbar' : undefined}
                  aria-label={cycleInsight?.hasCycles ? 'Cycle day progress' : undefined}
                  aria-valuemin={cycleInsight?.hasCycles ? 1 : undefined}
                  aria-valuemax={cycleInsight?.hasCycles ? cycleLength : undefined}
                  aria-valuenow={cycleInsight?.hasCycles ? clampedDay : undefined}
                >
                  <div className="h-full bg-primary/80 rounded-full" style={{ flex: '5 1 0%' }} />
                  <div className="h-full bg-tertiary/70 rounded-full" style={{ flex: '8 1 0%' }} />
                  <div className="h-full bg-outline/60 rounded-full" style={{ flex: '3 1 0%' }} />
                  <div className="h-full bg-secondary/70 rounded-full" style={{ flex: `${lutealDays} 1 0%` }} />
                  {cycleInsight?.hasCycles && (
                    <div
                      aria-hidden="true"
                      className={`absolute top-1/2 z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-container-lowest shadow-sm transition-all duration-500 ${markerColor}`}
                      style={{ left: `${progressPositionPercent}%` }}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between font-label-sm text-label-sm text-on-surface-variant px-space-2xs">
                  <span>Day 1</span>
                  <span className="text-secondary font-semibold">
                    {cycleInsight?.hasCycles
                      ? cycleInsight.isPeriodLate
                        ? `Today · Day ${currentDay} (+${cycleInsight.daysLate}d past predicted)`
                        : `Today · Day ${currentDay}`
                      : 'Awaiting first cycle log'}
                  </span>
                  <span>
                    {cycleInsight?.isPeriodLate ? `Avg ${cycleLength}d` : `Day ${cycleLength}`}
                  </span>
                </div>
              </div>

              {/* Hormonal Arc Graphic & Editorial Narrative */}
              <div className="bg-surface-container-low rounded-lg p-space-md flex flex-col md:flex-row items-center gap-space-md">
                <div className="w-full md:w-44 flex-shrink-0 flex flex-col items-center justify-center p-space-xs bg-surface-container-lowest rounded-md">
                  <svg className="w-full h-12 overflow-visible" fill="none" viewBox="0 0 160 50">
                    <path
                      className="text-secondary/30"
                      d="M 0,40 Q 30,38 50,25 T 90,10 Q 115,12 135,32 T 160,42"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="2.5"
                    />
                    <path
                      className="text-secondary"
                      d="M 80,45 Q 100,20 120,8 Q 140,15 160,35"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="2.5"
                    />
                    <circle className="fill-surface-container-lowest stroke-secondary" cx="112" cy="11" r="5" strokeWidth="2" />
                  </svg>
                  <span className="font-label-sm text-label-sm text-secondary font-semibold mt-1">
                    {phaseInfo.curveTitle}
                  </span>
                </div>
                <div className="flex flex-col gap-space-2xs text-left">
                  <p className="font-headline-sm text-headline-sm text-on-surface leading-snug">
                    {phaseInfo.title}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                    {phaseInfo.advice}
                  </p>
                </div>
              </div>
            </article>

            {/* 2. Personalized Pattern Insight Card */}
            <article className="bg-secondary-fixed/30 rounded-xl p-space-lg flex flex-col gap-space-md relative overflow-hidden shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-space-xs">
                  <div className="w-8 h-8 rounded-full bg-secondary/10 flex items-center justify-center text-secondary">
                    <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                  </div>
                  <span className="font-headline-sm text-headline-sm text-on-surface font-medium">Your Pattern</span>
                </div>
                <span className="font-label-sm text-label-sm bg-surface-container-lowest text-secondary px-space-xs py-space-2xs rounded-full shadow-sm">
                  Hormone-Mood Correlation
                </span>
              </div>
              <p className="font-headline-sm text-headline-sm text-on-surface font-normal leading-relaxed italic">
                “
                {insightsAnalytics?.message ||
                  'As you log cycles, moods, and symptoms, Lunara will highlight recurring patterns across your phases here.'}
                ”
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pt-space-xs">
                <div className="flex flex-wrap items-center gap-space-xs font-label-sm text-label-sm text-on-surface-variant">
                  <span>Based on {insightsAnalytics?.cyclesAnalyzed ?? 0} logged cycles</span>
                  <span>·</span>
                  <span className="font-semibold text-secondary capitalize">
                    {insightsAnalytics?.confidence || 'low'} confidence
                  </span>
                  <span>·</span>
                  <span className="italic">Not medical advice</span>
                </div>
                <button
                  onClick={() => onNavigate('insights')}
                  className="inline-flex items-center gap-space-2xs font-label-lg text-label-lg text-secondary hover:text-on-secondary-container transition-colors font-semibold self-start sm:self-auto cursor-pointer"
                >
                  <span>View Full Insights</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
            </article>

            {/* 3. Recent Symptoms Logged Card */}
            <article className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-primary text-[22px]">health_metrics</span>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface">Symptoms</h3>
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {cycles.length > 0 ? 'Current cycle' : 'Not assigned to a cycle'}
                </span>
              </div>

              <div className="flex flex-wrap gap-space-xs">
                {currentCycleSymptoms.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-space-xs bg-surface-container-low px-space-md py-space-xs rounded-xl hover:bg-surface-container transition-colors"
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                    <div className="flex flex-col">
                      <span className="font-label-md text-label-md text-on-surface">{s.name}</span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">{s.severityLabel}</span>
                    </div>
                  </div>
                ))}

                {currentCycleSymptoms.length === 0 && (
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {cycles.length > 0
                      ? 'No symptoms logged in this cycle yet.'
                      : 'Log a cycle to group symptoms by cycle.'}
                  </p>
                )}

                {/* Add new tag trigger */}
                <button
                  onClick={onOpenLogSymptoms}
                  className="flex items-center gap-space-2xs px-space-sm py-space-xs rounded-xl text-on-surface-variant hover:text-on-surface bg-surface-container-lowest hover:bg-surface-container transition-colors font-label-md text-label-md cursor-pointer border border-dashed border-outline-variant/60"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  <span>Add tag</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-space-xs text-on-surface-variant border-t border-surface-container/60">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  {currentCycleSymptoms.length > 0
                    ? `Last check-in: ${currentCycleSymptoms[0].timeLogged}`
                    : 'No symptoms logged yet'}
                </span>
                <button
                  onClick={onOpenLogSymptoms}
                  className="font-label-md text-label-md text-primary hover:text-primary-container font-semibold transition-colors flex items-center gap-space-2xs cursor-pointer"
                >
                  <span>Log or edit today's symptoms</span>
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                </button>
              </div>
            </article>
          </div>

          {/* Right Column (4 of 12 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-space-lg min-w-0">
            {/* 1. Today's Mood & State Card */}
            <article className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Today's State</h3>
                <span className="font-label-sm text-label-sm text-secondary font-semibold bg-secondary-container/40 px-space-xs py-space-2xs rounded-full">
                  Updated
                </span>
              </div>

              {currentMood ? (
                <>
                  <div className="flex items-center gap-space-md p-space-sm bg-surface-container-low rounded-lg">
                    <div className="w-12 h-12 rounded-full bg-surface-container-lowest flex items-center justify-center text-primary shadow-sm flex-shrink-0">
                      <span className="material-symbols-outlined text-[28px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                        sentiment_neutral
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-label-sm text-label-sm text-on-surface-variant">Primary Feeling</span>
                      <span className="font-headline-sm text-headline-sm text-on-surface font-medium">
                        {currentMood.primaryMood}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-space-sm pt-space-xs">
                    <div className="flex flex-col gap-space-2xs">
                      <div className="flex justify-between items-center font-label-sm text-label-sm">
                        <span className="text-on-surface font-medium">Stress</span>
                        <span className="text-on-surface-variant">
                          {currentMood.stress} / 10{' '}
                          <span className="text-on-surface-variant/70">
                            ({currentMood.stress <= 3 ? 'Mild' : currentMood.stress <= 6 ? 'Low-Moderate' : 'Elevated'})
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                        <div className="h-full bg-outline rounded-full transition-all duration-300" style={{ width: `${currentMood.stress * 10}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-col gap-space-2xs">
                      <div className="flex justify-between items-center font-label-sm text-label-sm">
                        <span className="text-on-surface font-medium">Anxiety</span>
                        <span className="text-on-surface-variant">
                          {currentMood.anxiety} / 10{' '}
                          <span className="text-on-surface-variant/70">
                            ({currentMood.anxiety <= 3 ? 'Mild' : currentMood.anxiety <= 6 ? 'Moderate' : 'High'})
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                        <div className="h-full bg-secondary rounded-full transition-all duration-300" style={{ width: `${currentMood.anxiety * 10}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-col gap-space-2xs">
                      <div className="flex justify-between items-center font-label-sm text-label-sm">
                        <span className="text-on-surface font-medium">Energy</span>
                        <span className="text-on-surface-variant">
                          {currentMood.energy} / 10{' '}
                          <span className="text-on-surface-variant/70">
                            ({currentMood.energy <= 3 ? 'Resting' : currentMood.energy <= 6 ? 'Steady' : 'Vibrant'})
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-container rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${currentMood.energy * 10}%` }} />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-low rounded-lg p-space-sm">
                  No mood check-in logged yet.
                </p>
              )}

              <button
                onClick={onOpenLogMood}
                className="w-full mt-space-xs py-space-xs bg-surface-container-high hover:bg-surface-container-highest text-on-surface rounded-lg font-label-md text-label-md transition-all active:scale-[0.99] flex items-center justify-center gap-space-2xs cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">tune</span>
                <span>Update Today's Check-in</span>
              </button>
            </article>

            {/* 2. Lunara AI Companion Card */}
            <article className="bg-gradient-to-br from-primary-fixed/40 via-surface-container-low to-secondary-fixed/40 rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md relative overflow-hidden">
              <div className="absolute right-3 top-3 opacity-20 text-secondary pointer-events-none">
                <span className="material-symbols-outlined text-[72px]">bedtime</span>
              </div>
              <div className="flex flex-col gap-space-2xs z-10">
                <div className="flex items-center gap-space-xs">
                  <span className="material-symbols-outlined text-secondary text-[20px]">auto_awesome</span>
                  <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-bold">
                    Lunara AI
                  </span>
                </div>
                <h3 className="font-headline-md text-headline-md text-on-surface font-normal">Talk to Lunara</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Have a question, feeling, or symptom you'd like to unpack?
                </p>
              </div>

              <button
                onClick={() => onNavigate('lunara-ai')}
                className="w-full py-space-xs px-space-md bg-secondary text-on-secondary rounded-lg font-label-md text-label-md font-semibold hover:bg-on-secondary-container transition-all shadow-sm flex items-center justify-center gap-space-xs z-10 active:scale-[0.98] cursor-pointer"
                type="button"
              >
                <span>Chat with Lunara AI</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};