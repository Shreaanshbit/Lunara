import React, { useState, useEffect, useMemo } from 'react';
import { CycleInsightSummary, CycleRecord, MoodLog, NavPath } from '../types';
import { groupLogsByCycle } from '../utils/cycleLogGrouping';

interface MoodViewProps {
  onNavigate: (path: NavPath) => void;
  currentMood: MoodLog | null;
  moodLogs: MoodLog[];
  cycles: CycleRecord[];
  cycleInsight: CycleInsightSummary | null;
  onSaveMood: (payload: {
    primaryMood: string;
    stress: number;
    anxiety: number;
    energy: number;
    creativeInception?: number;
    somaticTension?: number;
    notes?: string;
  }) => Promise<void> | void;
  onDeleteMood: (id: string) => Promise<void> | void;
}

export const MoodView: React.FC<MoodViewProps> = ({
  onNavigate,
  currentMood,
  moodLogs,
  cycles,
  cycleInsight,
  onSaveMood,
  onDeleteMood,
}) => {
  const [neuroEnergy, setNeuroEnergy] = useState((currentMood?.energy ?? 0) * 10);
  const [somaticTension, setSomaticTension] = useState((currentMood?.somaticTension ?? currentMood?.stress ?? 0) * 10);
  const [creativeInception, setCreativeInception] = useState((currentMood?.creativeInception ?? 0) * 10);
  const [selectedFeeling, setSelectedFeeling] = useState(currentMood?.primaryMood || '');
  const [reflection, setReflection] = useState(currentMood?.notes || '');
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const moodGroups = useMemo(
    () => groupLogsByCycle(cycles, moodLogs, (log) => log.createdAt),
    [cycles, moodLogs],
  );
  const selectedMoodGroup =
    moodGroups.find((group) => group.id === selectedCycleId) || moodGroups[0];

  useEffect(() => {
    setNeuroEnergy((currentMood?.energy ?? 0) * 10);
    setSomaticTension((currentMood?.somaticTension ?? currentMood?.stress ?? 0) * 10);
    setCreativeInception((currentMood?.creativeInception ?? 0) * 10);
    setSelectedFeeling(currentMood?.primaryMood || '');
    setReflection(currentMood?.notes || '');
  }, [currentMood]);

  const feelings = [
    { label: '“Okay” · Calm Serenity', displayLabel: 'Okay', icon: 'sentiment_neutral', desc: 'Neutral and steady.' },
    { label: '“Calm” · Grounded Stillness', displayLabel: 'Calm', icon: 'sentiment_satisfied', desc: 'Relaxed and grounded.' },
    { label: '“Reflective” · Inward Inception', displayLabel: 'Reflective', icon: 'self_improvement', desc: 'Quiet and thoughtful.' },
    { label: '“Tender” · Vulnerable Softness', displayLabel: 'Tender', icon: 'spa', desc: 'Sensitive and needing gentleness.' },
    { label: '“Radiant” · Clear Vitality', displayLabel: 'Radiant', icon: 'mood', desc: 'Bright and energetic.' },
    { label: '“Restless” · Agitated Waves', displayLabel: 'Restless', icon: 'cyclone', desc: 'Agitated or uneasy.' }
  ];
  const hasValidFeeling = feelings.some((feeling) => feeling.label === selectedFeeling);

  const handleSave = async () => {
    setError('');
    if (!hasValidFeeling) {
      setError('Choose one feeling before saving your check-in.');
      return;
    }
    setIsSaving(true);
    try {
      const tensionScore = Math.round(somaticTension / 10);
      await onSaveMood({
        primaryMood: selectedFeeling,
        energy: Math.round(neuroEnergy / 10),
        stress: tensionScore,
        anxiety: currentMood?.anxiety ?? tensionScore,
        somaticTension: tensionScore,
        creativeInception: Math.round(creativeInception / 10),
        notes: reflection,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save mood check-in.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await onDeleteMood(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete mood check-in.');
    }
  };

  return (
    <div className="flex flex-col w-full">
      <div className="max-w-[1240px] w-full mx-auto px-gutter md:px-margin-desktop py-space-xl flex flex-col gap-space-2xl">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div className="flex flex-col gap-space-2xs max-w-2xl">
            <div className="flex items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span>Mood</span>
            </div>
            <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
              How are you feeling?
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Choose a feeling, adjust the sliders, and add a note if you want.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-xs">
            <button
              onClick={handleSave}
              disabled={isSaving || !hasValidFeeling}
              type="button"
              className="px-space-md py-space-xs rounded-full bg-primary text-on-primary hover:bg-primary-container transition-all font-label-md text-label-md flex items-center gap-space-2xs shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px]">
                {savedSuccess ? 'check' : 'save'}
              </span>
              <span>
                {isSaving ? 'Saving...' : savedSuccess ? 'Check-in saved' : 'Save mood check-in'}
              </span>
            </button>
            <button
              onClick={() => onNavigate('lunara-ai')}
              className="px-space-md py-space-xs rounded-full bg-secondary text-on-secondary hover:bg-on-secondary-container transition-all font-label-md text-label-md flex items-center gap-space-2xs shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              <span>Talk to Lunara</span>
            </button>
          </div>
        </section>

        {/* 2-Column Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-start">
          {/* Left Column: Sliders & Axis Tuning */}
          <div className="lg:col-span-7 flex flex-col gap-space-lg">
            <div className="bg-surface-container-lowest p-space-lg md:p-space-xl rounded-xl shadow-sm flex flex-col gap-space-lg">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-md text-headline-md text-on-surface">Today's mood check-in</h3>
                <span className="font-label-sm text-label-sm text-secondary bg-secondary-container/40 px-space-xs py-space-2xs rounded-full font-semibold capitalize">
                  {cycleInsight?.hasCycles
                    ? `Day ${cycleInsight.currentDay} ${cycleInsight.currentPhase || ''}`
                    : 'Daily Check-in'}
                </span>
              </div>

              {/* Energy */}
              <div className="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
                <div className="flex justify-between items-center font-label-md text-label-md">
                  <span className="text-on-surface font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-secondary">bolt</span>
                    Energy
                  </span>
                  <span className="text-secondary font-bold font-mono">{neuroEnergy}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={neuroEnergy}
                  onChange={(e) => setNeuroEnergy(Number(e.target.value))}
                  aria-label="Energy level"
                  aria-valuetext={`${neuroEnergy}%`}
                  className="w-full accent-secondary cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-on-surface-variant font-label-sm">
                  <span>Low</span>
                  <span>Steady</span>
                  <span>High</span>
                </div>
              </div>

              {/* Body tension */}
              <div className="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
                <div className="flex justify-between items-center font-label-md text-label-md">
                  <span className="text-on-surface font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">spa</span>
                    Body tension
                  </span>
                  <span className="text-primary font-bold font-mono">{somaticTension}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={somaticTension}
                  onChange={(e) => setSomaticTension(Number(e.target.value))}
                  aria-label="Body tension level"
                  aria-valuetext={`${somaticTension}%`}
                  className="w-full accent-primary cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-on-surface-variant font-label-sm">
                  <span>Relaxed</span>
                  <span>A little tense</span>
                  <span>Very tense</span>
                </div>
              </div>

              {/* Creativity */}
              <div className="flex flex-col gap-1.5 bg-surface-container-low p-space-md rounded-xl">
                <div className="flex justify-between items-center font-label-md text-label-md">
                  <span className="text-on-surface font-semibold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-tertiary">lightbulb</span>
                    Creativity
                  </span>
                  <span className="text-tertiary font-bold font-mono">{creativeInception}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={creativeInception}
                  onChange={(e) => setCreativeInception(Number(e.target.value))}
                  aria-label="Creativity level"
                  aria-valuetext={`${creativeInception}%`}
                  className="w-full accent-tertiary cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-on-surface-variant font-label-sm">
                  <span>Low</span>
                  <span>Some ideas</span>
                  <span>High</span>
                </div>
              </div>

              {/* Notes */}
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface">Notes (optional)</label>
                <textarea
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  rows={3}
                  placeholder="What is affecting your mood or body today?"
                  className="w-full p-space-sm rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm placeholder:text-on-surface-variant/60 focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-error-container/70 text-on-error-container px-3 py-2 text-xs font-medium">
                  {error}
                </div>
              )}

            </div>
          </div>

          {/* Right Column: Mood States & Archetypes */}
          <div className="lg:col-span-5 flex flex-col gap-space-lg">
            {/* Feeling Picker */}
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <h3 className="font-headline-sm text-headline-sm text-on-surface">Choose one feeling</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Select the option that feels closest right now.
              </p>
              <div className="flex flex-col gap-2">
                {feelings.map((f) => {
                  const isSelected = selectedFeeling === f.label;
                  return (
                    <button
                      key={f.label}
                      onClick={() => setSelectedFeeling(f.label)}
                      type="button"
                      aria-pressed={isSelected}
                      className={`p-space-sm rounded-xl text-left transition-all border flex items-start gap-space-sm cursor-pointer ${
                        isSelected
                          ? 'border-primary bg-primary-fixed/30 shadow-xs'
                          : 'border-transparent bg-surface-container-low hover:bg-surface-container'
                      }`}
                    >
                      <div className={`p-2 rounded-full ${isSelected ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                        <span className="material-symbols-outlined text-[20px]">{f.icon}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label-md text-label-md font-semibold text-on-surface">{f.displayLabel}</span>
                        <span className="font-body-sm text-body-sm text-xs text-on-surface-variant mt-0.5">{f.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recent Mood History */}
            {selectedMoodGroup && (
              <div className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col gap-space-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-xs">
                  <div className="flex flex-col gap-1">
                    <span className="font-label-sm text-label-sm font-bold uppercase tracking-wider text-on-surface-variant">
                      Mood check-ins
                    </span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      {selectedMoodGroup.label} · {selectedMoodGroup.logs.length} check-ins
                    </span>
                  </div>
                  <select
                    aria-label="Choose cycle for mood check-ins"
                    className="max-w-full sm:max-w-[260px] px-space-sm py-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm"
                    value={selectedMoodGroup.id}
                    onChange={(event) => setSelectedCycleId(event.target.value)}
                  >
                    {moodGroups.map((group) => (
                      <option key={group.id} value={group.id}>{group.label}</option>
                    ))}
                  </select>
                </div>
                {selectedMoodGroup.logs.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {selectedMoodGroup.logs.slice(0, 8).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-on-surface">{log.primaryMood}</span>
                          <span className="text-on-surface-variant">{log.date}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-secondary font-medium">
                            Energy {log.energy}/10 · Stress {log.stress}/10
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDelete(log.id)}
                            title="Delete mood check-in"
                            className="p-1 rounded-full text-on-surface-variant hover:text-error hover:bg-surface-container-highest transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-low rounded-lg p-space-sm">
                    No mood check-ins in this cycle yet.
                  </p>
                )}
              </div>
            )}

            {/* Pattern Note */}
            <div className="bg-surface-container-low p-space-md rounded-xl flex flex-col gap-space-xs">
              <div className="flex items-center gap-2 text-secondary">
                <span className="material-symbols-outlined text-[18px]">insights</span>
                <span className="font-label-sm text-label-sm font-bold uppercase tracking-wider">About your check-ins</span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                Your saved check-ins are used to show mood and symptom patterns in the Insights page.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
