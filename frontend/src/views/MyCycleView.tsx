import React, { useMemo, useState } from 'react';
import { CycleInsightSummary, CycleRecord, NavPath, UserProfile } from '../types';

interface MyCycleViewProps {
  onNavigate: (path: NavPath) => void;
  onOpenLogSymptoms: () => void;
  onOpenPeriodStarted: () => void;
  cycles: CycleRecord[];
  cycleInsight: CycleInsightSummary | null;
  userProfile: UserProfile;
  onDeleteCycle?: (id: string) => Promise<void> | void;
  onEditCycle: (cycle: CycleRecord) => void;
}

const PHASE_COPY: Record<
  string,
  { label: string; headline: string; body: string; recommendation: string }
> = {
  menstrual: {
    label: 'Menstrual Phase',
    headline: 'Gentle Release & Baseline Rest',
    body: 'Estrogen and progesterone are at their lowest point. Prioritize warmth, iron-rich nourishment, and unhurried rest.',
    recommendation: 'Recommended today: Warm herbal tea, gentle heat pad, and restorative sleep.',
  },
  follicular: {
    label: 'Follicular Phase',
    headline: 'Rising Estradiol & Cognitive Clarity',
    body: 'Estrogen climbs steadily, supporting focus, curiosity, and physical resilience as your body prepares for ovulation.',
    recommendation: 'Recommended today: Fresh greens, creative planning, and light-to-moderate movement.',
  },
  ovulatory: {
    label: 'Ovulatory Phase',
    headline: 'Peak Vitality & Outward Connection',
    body: 'Estrogen and luteinizing hormone crest around mid-cycle. Energy and sociability are often at their highest.',
    recommendation: 'Recommended today: Steady hydration, zinc-rich foods, and expressive movement.',
  },
  luteal: {
    label: 'Luteal Phase',
    headline: 'Progesterone Peak & Metabolic Restoration',
    body: 'Progesterone rises and basal temperature lifts slightly. Your nervous system often favours calmer routines and grounding nutrition.',
    recommendation: 'Recommended today: Complex carbohydrates, gentle somatic yoga, and magnesium before bed.',
  },
};

const toDateKey = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate()
  ).padStart(2, '0')}`;

const formatShortDate = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

export const MyCycleView: React.FC<MyCycleViewProps> = ({
  onNavigate,
  onOpenLogSymptoms,
  onOpenPeriodStarted,
  cycles,
  cycleInsight,
  userProfile,
  onDeleteCycle,
  onEditCycle,
}) => {
  const today = useMemo(() => new Date(), []);
  const [calendarDate, setCalendarDate] = useState(
    () => new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1))
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))));
  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  const hasCycles = Boolean(cycleInsight?.hasCycles);
  const currentDay = hasCycles ? cycleInsight!.currentDay : 1;
  const cycleLength = cycleInsight?.cycleLength || userProfile.cycleLength || 28;
  const periodLength = cycleInsight?.periodLength || userProfile.typicalPeriodDays || 5;
  const activePhase = cycleInsight?.currentPhase || 'luteal';
  const phaseCopy = PHASE_COPY[activePhase] || PHASE_COPY.luteal;
  const regularityScore = cycleInsight?.regularityScore ?? null;
  const variationDays = cycleInsight?.variationDays ?? null;

  // Dynamic orbit indicator coordinates on circle r=132 centered at (160,160)
  const angleRad = ((Math.min(currentDay, cycleLength) - 1) / Math.max(1, cycleLength)) * 2 * Math.PI;
  const markerX = Math.round(160 + 132 * Math.cos(angleRad));
  const markerY = Math.round(160 + 132 * Math.sin(angleRad));

  const todayKey = useMemo(
    () => toDateKey(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))),
    [today]
  );

  // Build lookup sets for calendar highlights
  const { periodDayKeys, predictedDayKeys, fertileDayKeys, ovulationKey } = useMemo(() => {
    const pKeys = new Set<string>();
    const predKeys = new Set<string>();
    const fKeys = new Set<string>();

    cycles.forEach((c) => {
      if (!c.periodStartIso) return;
      const start = new Date(c.periodStartIso);
      if (Number.isNaN(start.getTime())) return;
      const span = Math.max(1, c.flowDays || 5);
      for (let i = 0; i < span; i++) {
        const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i));
        pKeys.add(toDateKey(d));
      }
    });

    if (cycleInsight?.predictedNextPeriod) {
      const predStart = new Date(cycleInsight.predictedNextPeriod);
      if (!Number.isNaN(predStart.getTime())) {
        for (let i = 0; i < periodLength; i++) {
          const d = new Date(Date.UTC(predStart.getUTCFullYear(), predStart.getUTCMonth(), predStart.getUTCDate() + i));
          predKeys.add(toDateKey(d));
        }
      }
    }

    if (cycleInsight?.fertileWindow?.start && cycleInsight?.fertileWindow?.end) {
      const fStart = new Date(cycleInsight.fertileWindow.start);
      const fEnd = new Date(cycleInsight.fertileWindow.end);
      if (!Number.isNaN(fStart.getTime()) && !Number.isNaN(fEnd.getTime())) {
        const cursor = new Date(Date.UTC(fStart.getUTCFullYear(), fStart.getUTCMonth(), fStart.getUTCDate()));
        while (cursor <= fEnd) {
          fKeys.add(toDateKey(cursor));
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
      }
    }

    let ovKey: string | null = null;
    if (cycleInsight?.ovulationDate) {
      const ov = new Date(cycleInsight.ovulationDate);
      if (!Number.isNaN(ov.getTime())) {
        ovKey = toDateKey(ov);
      }
    }

    return {
      periodDayKeys: pKeys,
      predictedDayKeys: predKeys,
      fertileDayKeys: fKeys,
      ovulationKey: ovKey,
    };
  }, [cycles, cycleInsight, periodLength]);

  const calendarCells = useMemo(() => {
    const year = calendarDate.getUTCFullYear();
    const month = calendarDate.getUTCMonth();
    const firstDayOfWeek = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const daysInPrevMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const cells: { day: number; inMonth: boolean; key: string }[] = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dt = new Date(Date.UTC(year, month - 1, d));
      cells.push({ day: d, inMonth: false, key: toDateKey(dt) });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(Date.UTC(year, month, d));
      cells.push({ day: d, inMonth: true, key: toDateKey(dt) });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dt = new Date(Date.UTC(year, month + 1, d));
      cells.push({ day: d, inMonth: false, key: toDateKey(dt) });
    }

    return cells;
  }, [calendarDate]);

  const calendarTitle = calendarDate.toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const getSelectedDateSummary = (key: string) => {
    if (periodDayKeys.has(key)) return 'Recorded Menstrual Day · Lower hormone baseline.';
    if (ovulationKey === key) return 'Estimated Ovulation Day · Peak luteinizing hormone & fertility.';
    if (fertileDayKeys.has(key)) return 'Estimated Fertile Window · Rising estradiol & peak receptivity.';
    if (predictedDayKeys.has(key)) return 'Predicted Period Window · Anticipated onset based on cycle history.';
    if (key === todayKey && hasCycles) return `Cycle Day ${currentDay} · ${phaseCopy.label}.`;
    return 'Standard cycle tracking day · Log symptoms or cues anytime.';
  };

  const handleExport = () => {
    setExporting(true);
    const headers = ['Month', 'Start Date', 'Flow Days', 'Cycle Length (Days)', 'Flow Intensity'];
    const rows = cycles.map((c) => [
      c.month,
      c.periodStartIso ? c.periodStartIso.slice(0, 10) : c.startDate,
      String(c.flowDays),
      String(c.totalLength),
      c.flowIntensity,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunara-cycle-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    setExporting(false);
    setExportSuccess(true);
    setTimeout(() => setExportSuccess(false), 3000);
  };

  return (
    <div className="flex flex-col w-full">
      <div className="max-w-[1240px] w-full mx-auto px-gutter md:px-margin-desktop py-space-xl flex flex-col gap-space-2xl">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div className="flex flex-col gap-space-2xs max-w-2xl">
            <div className="flex items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span>Cycle</span>
            </div>
            <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">Your cycle</h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Track your period dates and see your current cycle overview.
            </p>
          </div>
          <div className="flex items-center gap-space-xs self-start md:self-auto">
            <button
              onClick={onOpenLogSymptoms}
              className="px-space-md py-space-xs rounded-full bg-surface-container-high text-on-surface hover:bg-surface-variant transition-all font-label-md text-label-md flex items-center gap-space-2xs shadow-sm cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">edit_calendar</span>
              <span>Log Symptoms</span>
            </button>
            <button
              onClick={onOpenPeriodStarted}
              className="px-space-md py-space-xs rounded-full bg-primary text-on-primary hover:bg-primary-container transition-all font-label-md text-label-md flex items-center gap-space-2xs shadow-md cursor-pointer active:scale-98"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span>Period Started</span>
            </button>
          </div>
        </section>

        {/* Top Cycle Phase Overview Card (Hero Wheel Track) */}
        <section className="relative bg-surface-container-lowest rounded-xl p-space-lg md:p-space-2xl shadow-sm overflow-hidden">
          <div className="absolute -right-20 -top-20 w-96 h-96 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />
          <div className="absolute -left-20 -bottom-20 w-96 h-96 rounded-full bg-primary-fixed/40 blur-3xl pointer-events-none" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-center">
            {/* Left: The Visual Cycle Orbit (Inline SVG Radial Wheel) */}
            <div className="lg:col-span-6 flex flex-col items-center justify-center">
              <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 320 320">
                  <circle cx="160" cy="160" fill="none" r="132" stroke="#efe6e2" strokeLinecap="round" strokeWidth="14" />
                  <circle cx="160" cy="160" fill="none" r="132" stroke="#8e4647" strokeDasharray="142 829" strokeDashoffset="0" strokeLinecap="round" strokeWidth="14" />
                  <circle cx="160" cy="160" fill="none" r="132" stroke="#bbcbb5" strokeDasharray="142 829" strokeDashoffset="-148" strokeLinecap="round" strokeWidth="14" />
                  <circle cx="160" cy="160" fill="none" r="132" stroke="#ceb9fd" strokeDasharray="171 829" strokeDashoffset="-296" strokeLinecap="round" strokeWidth="14" />
                  <circle cx="160" cy="160" fill="none" r="132" stroke="#675491" strokeDasharray="350 829" strokeDashoffset="-474" strokeLinecap="round" strokeWidth="14" />

                  <g stroke="#ffffff" strokeWidth="2">
                    <line x1="160" x2="160" y1="18" y2="38" />
                    <line x1="260" x2="246" y1="60" y2="74" />
                    <line x1="302" x2="282" y1="160" y2="160" />
                    <line x1="260" x2="246" y1="260" y2="246" />
                    <line x1="160" x2="160" y1="302" y2="282" />
                    <line x1="60" x2="74" y1="260" y2="246" />
                    <line x1="18" x2="38" y1="160" y2="160" />
                  </g>

                  {hasCycles && (
                    <g transform={`translate(${markerX}, ${markerY})`}>
                      <circle cx="0" cy="0" fill="#ffffff" filter="drop-shadow(0 2px 5px rgba(30,27,24,0.18))" r="13" />
                      <circle cx="0" cy="0" fill="#8e4647" r="8" />
                      <circle cx="0" cy="0" fill="#ffffff" r="3" />
                    </g>
                  )}
                </svg>

                {/* Center Metric Core */}
                <div className="absolute inset-0 m-auto w-48 h-48 rounded-full bg-surface-container-low flex flex-col items-center justify-center text-center p-space-xs shadow-inner">
                  <span className="font-label-sm text-label-sm uppercase text-secondary font-semibold tracking-wider">
                    {hasCycles ? 'Current Cycle' : 'Cycle Orbit'}
                  </span>
                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className="font-headline-xl text-headline-xl text-on-surface font-semibold">
                      {hasCycles ? currentDay : '—'}
                    </span>
                    <span className="font-body-md text-body-md text-on-surface-variant font-medium">
                      / {cycleLength}
                    </span>
                  </div>
                  <div className="px-space-xs py-space-2xs rounded-full bg-secondary-container text-on-secondary-container font-label-md text-label-md flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                    <span>{hasCycles ? phaseCopy.label : 'Awaiting Start'}</span>
                  </div>
                  <p className="font-label-sm text-label-sm text-on-surface-variant mt-1.5">
                    {cycleInsight?.isPeriodLate
                      ? `${cycleInsight.daysLate} day${cycleInsight.daysLate === 1 ? '' : 's'} past predicted`
                      : cycleInsight?.nextPeriodInDays === 0
                      ? 'Period expected today'
                      : cycleInsight?.nextPeriodInDays !== null && cycleInsight?.nextPeriodInDays !== undefined
                      ? `Next period in ${cycleInsight.nextPeriodInDays} days`
                      : 'Tap Period Started to begin'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-space-sm mt-space-md font-label-sm text-label-sm text-on-surface-variant">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                  <span>Menstrual (1–{periodLength})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed-dim" />
                  <span>Follicular</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary-container" />
                  <span>Fertile</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                  <span>Luteal</span>
                </div>
              </div>
            </div>

            {/* Right: Diagnostic Phase Breakdown */}
            <div className="lg:col-span-6 flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">
                  Phase Assessment
                </span>
                <span className="font-label-md text-label-md text-primary font-medium">
                  {new Date().toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
              <div className="flex flex-col gap-space-2xs">
                <h2 className="font-headline-lg text-headline-lg text-on-surface leading-snug">
                  {hasCycles ? phaseCopy.headline : 'Begin Your Personal Cycle Timeline'}
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                  {hasCycles
                    ? phaseCopy.body
                    : 'Log your most recent period start date so Lunara can map your phases, estimate ovulation, and tailor emotional insights.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm pt-space-xs">
                <div className="bg-surface-container p-space-sm rounded-xl flex items-start gap-space-xs">
                  <div className="p-space-2xs rounded-lg bg-primary-fixed text-primary">
                    <span className="material-symbols-outlined text-[20px]">water_drop</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label-sm text-label-sm uppercase text-on-surface-variant font-semibold">
                      {cycleInsight?.isPeriodLate ? 'Period Status' : 'Predicted Period'}
                    </span>
                    <span className="font-body-md text-body-md font-medium text-on-surface">
                      {cycleInsight?.predictedNextPeriod
                        ? cycleInsight.isPeriodLate
                          ? `${formatShortDate(cycleInsight.predictedNextPeriod)} (${cycleInsight.daysLate}d late)`
                          : cycleInsight.nextPeriodInDays === 0
                          ? `${formatShortDate(cycleInsight.predictedNextPeriod)} (today)`
                          : `${formatShortDate(cycleInsight.predictedNextPeriod)} (in ${cycleInsight.nextPeriodInDays}d)`
                        : 'Log first cycle'}
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant capitalize">
                      {cycleInsight?.confidence || 'low'} confidence
                    </span>
                  </div>
                </div>

                <div className="bg-surface-container p-space-sm rounded-xl flex items-start gap-space-xs">
                  <div className="p-space-2xs rounded-lg bg-secondary-fixed text-secondary">
                    <span className="material-symbols-outlined text-[20px]">stars</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label-sm text-label-sm uppercase text-on-surface-variant font-semibold">
                      Estimated Ovulation
                    </span>
                    <span className="font-body-md text-body-md font-medium text-on-surface">
                      {formatShortDate(cycleInsight?.ovulationDate)}
                    </span>
                    <span className="font-label-sm text-label-sm text-on-surface-variant">Calendar estimate</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-container-high/60 rounded-xl p-space-sm flex items-center justify-between gap-space-md">
                <div className="flex items-center gap-space-sm">
                  <span className="material-symbols-outlined text-secondary text-[24px]">self_improvement</span>
                  <p className="font-body-sm text-body-sm text-on-surface leading-tight">
                    {phaseCopy.recommendation}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('insights')}
                  className="shrink-0 p-space-2xs rounded-full hover:bg-surface-container text-on-surface-variant cursor-pointer"
                  type="button"
                  title="View insights"
                >
                  <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Key Metrics Cards Row */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between gap-space-md hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Current Phase
              </span>
              <span className="w-8 h-8 rounded-full bg-secondary-container/40 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">bedtime</span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline-md text-headline-md text-on-surface">
                {hasCycles ? phaseCopy.label : 'Unset'}
              </span>
              <span className="font-body-sm text-body-sm text-secondary font-medium">
                {hasCycles ? `Day ${currentDay} of ${cycleLength}` : 'No active cycle'}
              </span>
            </div>
            <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-secondary h-full rounded-full"
                style={{ width: `${hasCycles ? Math.min(100, Math.round((currentDay / cycleLength) * 100)) : 0}%` }}
              />
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between gap-space-md hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Cycle Length
              </span>
              <span className="w-8 h-8 rounded-full bg-tertiary-fixed/60 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">timelapse</span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline-md text-headline-md text-on-surface">{cycleLength} Days</span>
              <span className="font-body-sm text-body-sm text-tertiary font-medium">
                {cycles.length >= 3 && variationDays !== null
                  ? `±${variationDays} day variation`
                  : 'Not enough data for variation'}
              </span>
            </div>
            <div className="flex items-center gap-1 text-on-surface-variant font-label-sm text-label-sm">
              <span className="material-symbols-outlined text-[16px] text-tertiary">check_circle</span>
              <span>Typical range (21–35d)</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between gap-space-md hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Average Period
              </span>
              <span className="w-8 h-8 rounded-full bg-primary-fixed text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">opacity</span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline-md text-headline-md text-on-surface">{periodLength} Days</span>
              <span className="font-body-sm text-body-sm text-primary font-medium">
                {cycles[0]?.flowIntensity || 'Medium'} Flow
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: Math.min(7, periodLength) }).map((_, idx) => (
                <span key={idx} className="h-2 w-2 rounded-full bg-primary" />
              ))}
              <span className="font-label-sm text-label-sm text-on-surface-variant ml-1">Logged flow span</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between gap-space-md hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Fertile Window
              </span>
              <span className="w-8 h-8 rounded-full bg-secondary-fixed text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">nest_eco_leaf</span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline-md text-headline-md text-on-surface">
                {cycleInsight?.fertileWindow?.start
                  ? `${formatShortDate(cycleInsight.fertileWindow.start)} – ${formatShortDate(
                      cycleInsight.fertileWindow.end
                    )}`
                  : '—'}
              </span>
              <span className="font-body-sm text-body-sm text-on-surface-variant font-medium">
                {cycleInsight?.ovulationDate
                  ? `Ovulation ~${formatShortDate(cycleInsight.ovulationDate)}`
                  : 'Needs cycle start'}
              </span>
            </div>
            <div className="flex items-center gap-1 text-on-surface-variant font-label-sm text-label-sm">
              <span className="material-symbols-outlined text-[16px] text-secondary">event_upcoming</span>
              <span>{cycles.length} logged cycle{cycles.length === 1 ? '' : 's'}</span>
            </div>
          </div>
        </section>

        {/* Two-Column Detailed Section: Calendar & History */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
          {/* Left Column: Calendar View */}
          <section className="lg:col-span-7 bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-xs">
                <h3 className="font-headline-md text-headline-md text-on-surface">{calendarTitle}</h3>
                {hasCycles && (
                  <span className="px-space-xs py-space-2xs rounded-full bg-surface-container text-on-surface-variant font-label-sm text-label-sm">
                    Today Day {currentDay}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-space-2xs">
                <button
                  aria-label="Previous Month"
                  onClick={() =>
                    setCalendarDate(
                      (prev) => new Date(Date.UTC(prev.getUTCFullYear(), prev.getUTCMonth() - 1, 1))
                    )
                  }
                  className="p-space-2xs rounded-full hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[20px]">chevron_left</span>
                </button>
                <button
                  aria-label="Next Month"
                  onClick={() =>
                    setCalendarDate(
                      (prev) => new Date(Date.UTC(prev.getUTCFullYear(), prev.getUTCMonth() + 1, 1))
                    )
                  }
                  className="p-space-2xs rounded-full hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                </button>
              </div>
            </div>

            {selectedDateKey && (
              <div className="p-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-xs flex items-center justify-between gap-2">
                <span>
                  <strong>{formatShortDate(selectedDateKey)}:</strong> {getSelectedDateSummary(selectedDateKey)}
                </span>
                <button
                  onClick={() => onOpenLogSymptoms()}
                  type="button"
                  className="text-primary font-semibold hover:underline cursor-pointer shrink-0"
                >
                  Log cues
                </button>
              </div>
            )}

            <div className="w-full flex flex-col gap-space-xs">
              <div className="grid grid-cols-7 text-center font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider pb-space-xs">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {calendarCells.map((cell) => {
                  const isToday = cell.key === todayKey;
                  const isPeriod = periodDayKeys.has(cell.key);
                  const isPredicted = !isPeriod && predictedDayKeys.has(cell.key);
                  const isOvulation = ovulationKey === cell.key;
                  const isFertile = !isOvulation && fertileDayKeys.has(cell.key);
                  const isSelected = selectedDateKey === cell.key;

                  let cellClasses = 'bg-surface-container text-on-surface hover:bg-surface-container-high';
                  if (!cell.inMonth) {
                    cellClasses = 'bg-surface-container-low/40 text-on-surface-variant/40';
                  } else if (isToday) {
                    cellClasses =
                      'bg-primary-container text-on-primary-container font-semibold shadow-md transform scale-[1.03]';
                  } else if (isPeriod) {
                    cellClasses = 'bg-primary/10 text-on-surface font-medium hover:bg-primary/20';
                  } else if (isOvulation) {
                    cellClasses = 'bg-secondary-container/40 text-secondary font-bold hover:bg-secondary-container/60';
                  } else if (isFertile) {
                    cellClasses = 'bg-secondary-container/30 text-on-surface font-medium hover:bg-secondary-container/50';
                  } else if (isPredicted) {
                    cellClasses = 'bg-surface-container-high text-primary font-medium shadow-inner hover:bg-primary-fixed';
                  }

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`h-12 sm:h-14 rounded-lg flex flex-col items-center justify-center relative font-body-sm text-body-sm transition-all cursor-pointer ${cellClasses} ${
                        isSelected && !isToday ? 'ring-2 ring-primary' : ''
                      }`}
                    >
                      <span>{cell.day}</span>
                      {isToday && (
                        <span className="font-label-sm text-[9px] uppercase tracking-tighter">Today</span>
                      )}
                      {!isToday && isPeriod && <span className="w-1.5 h-1.5 rounded-full bg-primary mt-0.5" />}
                      {!isToday && isOvulation && (
                        <span className="material-symbols-outlined text-[13px] text-secondary">star</span>
                      )}
                      {!isToday && isFertile && <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-0.5" />}
                      {!isToday && isPredicted && <span className="w-1.5 h-1.5 rounded-full bg-primary/60 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-space-xs flex flex-wrap items-center gap-x-space-md gap-y-space-xs font-label-sm text-label-sm text-on-surface-variant">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-primary" />
                <span>Recorded Period</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-secondary-container" />
                <span>Fertile Window</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px] text-secondary">star</span>
                <span>Ovulation Day</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-primary-container" />
                <span>Today (Active)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-surface-container-high flex items-center justify-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/60" />
                </span>
                <span>Predicted Window</span>
              </div>
            </div>
          </section>

          {/* Right Column: Cycle History, Regularity & Logs */}
          <section className="lg:col-span-5 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-sm relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">
                    Biological Regularity
                  </span>
                  <h3 className="font-headline-md text-headline-md text-on-surface">
                    {cycles.length >= 3 && regularityScore !== null
                      ? `${regularityScore}% Regularity`
                      : hasCycles
                      ? 'More data needed'
                      : 'No Data Yet'}
                  </h3>
                </div>
                <div className="p-space-xs rounded-full bg-secondary-container/40 text-secondary">
                  <span className="material-symbols-outlined text-[24px]">verified</span>
                </div>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                {cycles.length >= 3 && variationDays !== null
                  ? `Your cycle variation is ±${variationDays} days across ${cycles.length} logged cycles.`
                  : 'Log at least three cycle start dates to estimate your cycle regularity and variation.'}
              </p>
              <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden mt-space-2xs">
                <div
                  className="bg-secondary h-full rounded-full transition-all duration-500"
                  style={{ width: `${hasCycles && regularityScore !== null ? regularityScore : 0}%` }}
                />
              </div>
            </div>

            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <h4 className="font-headline-sm text-headline-sm text-on-surface">Recorded Cycles</h4>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    {cycles.length} logged cycle{cycles.length === 1 ? '' : 's'}
                  </span>
                </div>
                <span className="font-label-sm text-label-sm text-tertiary bg-tertiary-fixed/40 px-space-xs py-space-2xs rounded-full font-medium">
                  {cycles.length >= 3 ? 'Calibrated' : 'Building History'}
                </span>
              </div>

              {cycles.length === 0 ? (
                <div className="p-space-md rounded-xl bg-surface-container-low text-center flex flex-col items-center gap-space-xs">
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    No cycles logged yet. Click &ldquo;Period Started&rdquo; to record your first cycle.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-space-xs">
                  {cycles.map((cycle) => (
                    <div
                      key={cycle.id}
                      className="bg-surface-container p-space-sm rounded-xl flex items-center justify-between hover:bg-surface-container-high transition-colors gap-2"
                    >
                      <div className="flex items-center gap-space-sm">
                        <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary font-label-md text-label-md font-semibold shrink-0">
                          {cycle.monthNumber}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label-lg text-label-lg text-on-surface">{cycle.month}</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">
                            Started {cycle.startDate} · {cycle.flowDays} days flow
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex flex-col items-end">
                          <span className="font-label-lg text-label-lg text-on-surface font-semibold">
                            {cycle.totalLength} Days
                          </span>
                          <span className="font-label-sm text-label-sm text-tertiary font-medium">
                            {cycle.flowIntensity} Flow
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditCycle(cycle)}
                          title="Edit cycle record"
                          className="p-1.5 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container-lowest transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        {onDeleteCycle && (
                          <button
                            type="button"
                            onClick={() => onDeleteCycle(cycle.id)}
                            title="Delete cycle record"
                            className="p-1.5 rounded-full text-on-surface-variant hover:text-error hover:bg-surface-container-lowest transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-space-xs">
                <button
                  onClick={handleExport}
                  disabled={exporting || cycles.length === 0}
                  className="w-full py-space-sm px-space-md rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg hover:bg-surface-variant transition-all flex items-center justify-center gap-space-xs shadow-sm cursor-pointer active:scale-98 disabled:opacity-50"
                  type="button"
                >
                  <span className={`material-symbols-outlined text-[18px] ${exporting ? 'animate-spin' : ''}`}>
                    {exporting ? 'progress_activity' : 'file_download'}
                  </span>
                  <span>
                    {exporting
                      ? 'Generating CSV...'
                      : exportSuccess
                      ? 'Export Ready & Downloaded!'
                      : 'Export Cycle History (CSV)'}
                  </span>
                </button>
              </div>
            </div>

            <div className="px-space-sm py-space-xs rounded-xl bg-surface-container-low flex items-center gap-space-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-[20px] text-tertiary">shield_lock</span>
              <p className="font-label-sm text-label-sm leading-tight">
                Private cycle biometric logs stored securely in your account. Ready to share with your healthcare specialist.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
