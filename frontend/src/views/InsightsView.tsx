import React, { useMemo, useState } from 'react';
import {
  CycleInsightSummary,
  CycleInsightsAnalytics,
  CyclePhase,
  CycleRecord,
  NavPath,
} from '../types';
import { SITE_ASSETS } from '../data/siteAssets';

interface InsightsViewProps {
  onNavigate: (path: NavPath) => void;
  insightsAnalytics: CycleInsightsAnalytics | null;
  cycleInsight: CycleInsightSummary | null;
  cycles: CycleRecord[];
}

const PHASE_ORDER: { key: CyclePhase; label: string; days: string; colorClass: string; barClass: string }[] = [
  { key: 'luteal', label: 'Luteal Phase', days: 'Days 17–28', colorClass: 'bg-secondary', barClass: 'bg-secondary' },
  { key: 'menstrual', label: 'Menstrual Phase', days: 'Days 1–5', colorClass: 'bg-primary', barClass: 'bg-primary' },
  { key: 'follicular', label: 'Follicular Phase', days: 'Days 6–13', colorClass: 'bg-tertiary', barClass: 'bg-tertiary' },
  { key: 'ovulatory', label: 'Ovulatory Phase', days: 'Days 14–16', colorClass: 'bg-secondary-container', barClass: 'bg-secondary' },
];

const scoreToY = (score: number | null | undefined, fallback: number) => {
  const val = typeof score === 'number' ? score : fallback;
  // Map 0..10 to y 180..25
  return Math.round(180 - Math.min(10, Math.max(0, val)) * 15.5);
};

const buildSmoothPath = (points: { x: number; y: number }[]) => {
  if (points.length < 2) return '';
  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = Math.round((curr.x + next.x) / 2);
    d += ` C ${midX},${curr.y} ${midX},${next.y} ${next.x},${next.y}`;
  }
  return d;
};

export const InsightsView: React.FC<InsightsViewProps> = ({
  onNavigate,
  insightsAnalytics,
  cycleInsight,
  cycles,
}) => {
  const [timeframe, setTimeframe] = useState<'6m' | '3c' | '1y'>('6m');
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const cyclesAnalyzed = insightsAnalytics?.cyclesAnalyzed ?? cycles.length ?? 0;
  const totalCheckIns = insightsAnalytics?.totalCheckIns ?? 0;
  const confidence = insightsAnalytics?.confidence || cycleInsight?.confidence || 'low';
  const dominant = insightsAnalytics?.dominantSignal || null;
  const avgCycleLength = insightsAnalytics?.avgCycleLength ?? cycleInsight?.cycleLength ?? 28;
  const cycleVariation = insightsAnalytics?.cycleVariation ?? cycleInsight?.variationDays ?? null;
  const avgLutealDuration = insightsAnalytics?.avgLutealDuration ?? cycleInsight?.lutealSpan ?? 14;
  const recentLengths = insightsAnalytics?.recentCycleLengths ?? [];

  const { energyPath, energyAreaPath, stressPath, anxietyPath, hasMoodData } = useMemo(() => {
    const phases: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
    const xs = [60, 220, 380, 540];
    const avgs = insightsAnalytics?.phaseAverages;
    const anyMood = Boolean(
      avgs && phases.some((p) => (avgs[p]?.count ?? 0) > 0)
    );

    const ePts = phases.map((p, idx) => ({
      x: xs[idx],
      y: scoreToY(avgs?.[p]?.energy, [5, 7.5, 8, 5.2][idx]),
    }));
    const sPts = phases.map((p, idx) => ({
      x: xs[idx],
      y: scoreToY(avgs?.[p]?.stress, [5.5, 3.5, 3.2, 6.2][idx]),
    }));
    const aPts = phases.map((p, idx) => ({
      x: xs[idx],
      y: scoreToY(avgs?.[p]?.anxiety, [4.8, 3.0, 2.8, 5.5][idx]),
    }));

    const ePath = buildSmoothPath(ePts);
    const eArea = `${ePath} L ${xs[xs.length - 1]},200 L ${xs[0]},200 Z`;

    return {
      energyPath: ePath,
      energyAreaPath: eArea,
      stressPath: buildSmoothPath(sPts),
      anxietyPath: buildSmoothPath(aPts),
      hasMoodData: anyMood,
    };
  }, [insightsAnalytics]);

  const handleDownload = () => {
    setDownloading(true);
    const summaryReport = {
      generatedAt: new Date().toISOString(),
      timeframe,
      cyclesAnalyzed,
      totalCheckIns,
      confidence,
      avgCycleLength,
      cycleVariation,
      avgLutealDuration,
      dominantSignal: dominant,
      phaseAverages: insightsAnalytics?.phaseAverages || {},
      phaseSymptoms: insightsAnalytics?.phaseSymptoms || {},
      recentCycles: cycles,
    };

    const blob = new Blob([JSON.stringify(summaryReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunara-health-summary-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setDownloading(false);
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  const dominantPct = dominant ? dominant.percentage : 0;
  const strokeDashoffset = Math.round(263.89 * (1 - dominantPct / 100));

  return (
    <div className="flex flex-col w-full">
      <div className="px-gutter md:px-gutter-desktop max-w-[1240px] mx-auto w-full py-space-xl md:py-space-2xl flex flex-col gap-space-2xl">
        {/* Top Editorial Header & Timeframe Switcher */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs max-w-2xl">
            <div className="flex items-center gap-space-xs text-primary font-label-sm text-label-sm uppercase tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>
                {cyclesAnalyzed} Cycle{cyclesAnalyzed === 1 ? '' : 's'} · {totalCheckIns} Check-ins Synthesized
              </span>
            </div>
            <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
              Your Insights &amp; Patterns
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
              Personalized correlations between your cycle phases, mood, energy, and symptoms.
            </p>
          </div>

          <div className="flex items-center gap-space-sm self-start md:self-auto bg-surface-container-high p-1 rounded-full shadow-sm">
            <button
              onClick={() => setTimeframe('6m')}
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all cursor-pointer ${
                timeframe === '6m' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              6 Months
            </button>
            <button
              onClick={() => setTimeframe('3c')}
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all cursor-pointer ${
                timeframe === '3c' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              3 Cycles
            </button>
            <button
              onClick={() => setTimeframe('1y')}
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all cursor-pointer ${
                timeframe === '1y' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Yearly
            </button>
          </div>
        </section>

        {/* Key Highlight Hero Card */}
        <section className="relative overflow-hidden rounded-xl bg-surface-container-low shadow-sm">
          <div className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-secondary-container/20 blur-3xl pointer-events-none" />
          <div className="absolute right-1/4 -bottom-20 w-64 h-64 rounded-full bg-primary-fixed/30 blur-2xl pointer-events-none" />

          <div className="relative p-space-lg md:p-space-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-space-xl">
            <div className="flex flex-col gap-space-md max-w-2xl">
              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="inline-flex items-center gap-1.5 px-space-sm py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm font-semibold tracking-wider uppercase">
                  <span className="material-symbols-outlined text-[14px]">insights</span>
                  Dominant Signal
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant capitalize">
                  {confidence} Confidence · {cyclesAnalyzed} Cycle{cyclesAnalyzed === 1 ? '' : 's'} Analyzed · Informational only
                </span>
              </div>

              {dominant ? (
                <>
                  <h2 className="font-headline-lg text-headline-lg text-on-surface leading-snug">
                    {dominant.symptom} appears{' '}
                    <span className="text-primary font-headline-lg italic">{dominant.percentage}% of the time</span>{' '}
                    during your {dominant.phase} phase
                  </h2>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                    {insightsAnalytics?.message ||
                      `Logged ${dominant.count} time${dominant.count === 1 ? '' : 's'} during the ${dominant.phase} phase.`}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="font-headline-lg text-headline-lg text-on-surface leading-snug">
                    Your personal pattern engine is ready to learn
                  </h2>
                  <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                    Log a cycle start date plus a few mood or symptom check-ins, and Lunara will compute your phase-by-phase signals here.
                  </p>
                </>
              )}
            </div>

            {/* Inline Visual Stat Cluster */}
            <div className="flex sm:flex-row items-center gap-space-lg bg-surface-container-lowest p-space-lg rounded-xl shadow-sm border-0 min-w-[280px]">
              <div className="relative flex items-center justify-center">
                <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
                  <circle className="text-surface-container-high fill-none" cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="8" />
                  <circle
                    className="text-primary fill-none"
                    cx="50"
                    cy="50"
                    r="42"
                    stroke="currentColor"
                    strokeDasharray="263.89"
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    strokeWidth="8"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-headline-sm text-headline-sm text-on-surface font-medium leading-none">
                    {dominant ? `${dominantPct}%` : '—'}
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant uppercase mt-1">
                    {dominant ? dominant.phase : 'Pending'}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary font-semibold">
                  Phase Telemetry
                </span>
                <span className="font-body-sm text-body-sm text-on-surface font-medium">
                  {dominant?.avgEnergyDuringPhase !== null && dominant?.avgEnergyDuringPhase !== undefined
                    ? `Avg Phase Energy: ${dominant.avgEnergyDuringPhase}/10`
                    : `${totalCheckIns} check-ins recorded`}
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {insightsAnalytics?.moodTrend
                    ? `Frequent mood: ${insightsAnalytics.moodTrend}`
                    : 'Consistent logging sharpens confidence'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
          {/* Left Column (8 Col) */}
          <div className="lg:col-span-8 flex flex-col gap-space-2xl">
            {/* 1. Mood & Energy Across Phases Chart */}
            <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary font-semibold">
                    Biorhythm Analysis
                  </span>
                  <h3 className="font-headline-sm text-headline-sm text-on-surface">
                    Mood &amp; Energy Across Phases
                  </h3>
                </div>

                <div className="flex items-center gap-space-md font-label-sm text-label-sm text-on-surface-variant flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded bg-primary" /> Energy
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded bg-secondary" /> Stress
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded bg-tertiary" /> Anxiety
                  </span>
                </div>
              </div>

              <div className="w-full relative pt-2">
                <div className="h-60 w-full relative">
                  <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 600 200">
                    <defs>
                      <linearGradient id="energyFill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#8e4647" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#8e4647" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    <line stroke="#f5ece7" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="600" y1="40" y2="40" />
                    <line stroke="#f5ece7" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="600" y1="90" y2="90" />
                    <line stroke="#f5ece7" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="600" y1="140" y2="140" />

                    <path d={energyAreaPath} fill="url(#energyFill)" />
                    <path d={energyPath} fill="none" stroke="#8e4647" strokeLinecap="round" strokeWidth="2.5" />
                    <path d={stressPath} fill="none" stroke="#675491" strokeLinecap="round" strokeWidth="2.2" />
                    <path
                      d={anxietyPath}
                      fill="none"
                      stroke="#52604e"
                      strokeDasharray="3 3"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>

                <div className="grid grid-cols-4 pt-space-sm text-center font-label-md text-label-md text-on-surface-variant">
                  <div className="flex flex-col items-center">
                    <span className="font-medium text-on-surface">Menstrual</span>
                    <span className="font-label-sm text-label-sm text-outline">Days 1–5</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="font-medium text-on-surface">Follicular</span>
                    <span className="font-label-sm text-label-sm text-outline">Days 6–13</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="font-medium text-on-surface">Ovulatory</span>
                    <span className="font-label-sm text-label-sm text-outline">Days 14–16</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="font-medium text-on-surface">Luteal</span>
                    <span className="font-label-sm text-label-sm text-outline">Days 17–{avgCycleLength}</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-container p-space-md rounded-xl flex items-start gap-space-sm mt-space-xs">
                <span className="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5">
                  psychology
                </span>
                <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                  {hasMoodData
                    ? 'Curves reflect your recorded mood check-ins averaged across each cycle phase.'
                    : 'Showing a baseline reference curve until you record mood check-ins across your cycle.'}
                </p>
              </div>
            </div>

            {/* 2. Symptom Patterns by Cycle Phase */}
            <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-lg">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-semibold">
                  Frequency Matrix
                </span>
                <h3 className="font-headline-sm text-headline-sm text-on-surface">Symptom Patterns by Cycle Phase</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                  Calculated from {totalCheckIns} logged check-in{totalCheckIns === 1 ? '' : 's'}.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                {PHASE_ORDER.map((phaseMeta) => {
                  const items = insightsAnalytics?.phaseSymptoms?.[phaseMeta.key] || [];
                  return (
                    <div key={phaseMeta.key} className="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-space-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-space-xs">
                          <span className={`w-2.5 h-2.5 rounded-full ${phaseMeta.colorClass}`} />
                          <span className="font-headline-sm text-headline-sm text-on-surface">{phaseMeta.label}</span>
                        </div>
                        <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">
                          {phaseMeta.days}
                        </span>
                      </div>
                      {items.length === 0 ? (
                        <p className="font-body-sm text-xs text-on-surface-variant py-2">
                          No symptoms logged during this phase yet.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-space-xs pt-1">
                          {items.map((item) => (
                            <div key={item.name}>
                              <div className="flex justify-between font-label-sm text-label-sm text-on-surface mb-1">
                                <span>{item.name}</span>
                                <span className="font-semibold text-primary">{item.percentage}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${phaseMeta.barClass} rounded-full`}
                                  style={{ width: `${item.percentage}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column (4 Col) */}
          <div className="lg:col-span-4 flex flex-col gap-space-xl">
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-tertiary font-semibold">
                  Cycle Regularity
                </span>
                <span className="material-symbols-outlined text-tertiary text-[20px]">verified</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Cycle Statistics</h3>
              <div className="flex flex-col divide-y-0 gap-space-md pt-space-xs">
                <div className="flex items-baseline justify-between bg-surface-container-low p-space-sm rounded-lg">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">Average Cycle Length</span>
                  <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                    {avgCycleLength}{' '}
                    <span className="font-body-sm text-body-sm font-normal text-on-surface-variant">days</span>
                  </span>
                </div>
                <div className="flex flex-col bg-surface-container-low p-space-sm rounded-lg gap-1">
                  <div className="flex items-baseline justify-between">
                    <span className="font-body-sm text-body-sm text-on-surface-variant">Cycle Variation</span>
                    <span className="font-headline-sm text-headline-sm text-tertiary font-semibold">
                      {cycleVariation === null ? '—' : `±${cycleVariation}`}{' '}
                      {cycleVariation !== null && (
                        <span className="font-body-sm text-body-sm font-normal text-on-surface-variant">days</span>
                      )}
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-tertiary flex items-center gap-1 font-medium">
                    <span className="material-symbols-outlined text-[14px]">check_circle</span>
                    {cycleVariation === null
                      ? 'More cycle data needed'
                      : cycleVariation <= 2
                      ? 'Considered regular'
                      : 'Natural cycle variability'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between bg-surface-container-low p-space-sm rounded-lg">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">Average Luteal Duration</span>
                  <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                    {avgLutealDuration}{' '}
                    <span className="font-body-sm text-body-sm font-normal text-on-surface-variant">days</span>
                  </span>
                </div>
              </div>

              {recentLengths.length > 0 && (
                <div className="pt-2 flex flex-col gap-1.5">
                  <span className="font-label-sm text-label-sm uppercase text-outline">
                    Recent Cycle Windows
                  </span>
                  <div className="flex items-center gap-1.5 w-full">
                    {recentLengths.map((len, idx) => (
                      <div
                        key={idx}
                        className="flex-1 h-5 rounded-full bg-tertiary-fixed flex items-center justify-center font-label-sm text-label-sm text-on-tertiary-fixed font-semibold"
                      >
                        {len}d
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-lg">
              <div className="flex items-center gap-space-xs text-secondary font-label-sm text-label-sm font-semibold uppercase tracking-wider">
                <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                <span>Lunara AI Pattern Summary</span>
              </div>

              <div className="flex flex-col gap-space-sm">
                <h4 className="font-headline-sm text-headline-sm text-on-surface">Cycle &amp; Wellbeing Synthesis</h4>
                <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                  {insightsAnalytics?.message ||
                    'Chat with Lunara AI or log daily check-ins to build a personalized summary of your hormonal and emotional rhythms.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('lunara-ai')}
                  className="text-left text-secondary font-label-md font-semibold hover:underline cursor-pointer"
                >
                  Explore with Lunara AI →
                </button>
              </div>

              <div className="relative w-full h-36 rounded-xl overflow-hidden shadow-sm">
                <img
                  className="w-full h-full object-cover"
                  alt="Herbal chamomile tea in soft sunlight"
                  src={SITE_ASSETS.insightsHerbalRest}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/60 via-transparent to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 text-inverse-on-surface font-label-sm text-label-sm">
                  Phase Harmony: Herbal infusions paired with restorative rest
                </div>
              </div>

              <div className="bg-surface-container p-space-md rounded-xl flex flex-col gap-space-sm">
                <div className="flex items-center gap-2 text-on-surface">
                  <span className="material-symbols-outlined text-primary text-[20px]">clinical_notes</span>
                  <span className="font-label-lg text-label-lg font-semibold">Provider Communication</span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Download a structured summary of your logged cycles, symptoms, and regularity metrics.
                </p>
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="mt-1 flex items-center justify-center gap-space-xs w-full py-2.5 px-space-md rounded-xl bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm hover:bg-surface-container-high transition-all active:scale-[0.98] cursor-pointer"
                  type="button"
                >
                  <span className={`material-symbols-outlined text-[18px] text-primary ${downloading ? 'animate-spin' : ''}`}>
                    {downloading ? 'progress_activity' : downloadSuccess ? 'check' : 'download'}
                  </span>
                  <span>
                    {downloading
                      ? 'Preparing Summary...'
                      : downloadSuccess
                      ? 'Health Summary Exported'
                      : 'Download Health Summary'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
