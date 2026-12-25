import React from 'react';
import { useMemo, useState } from 'react';
import { CycleRecord, NavPath, SymptomLog } from '../types';
import { groupLogsByCycle } from '../utils/cycleLogGrouping';

interface SymptomsViewProps {
  onNavigate: (path: NavPath) => void;
  onOpenLogSymptoms: (category?: SymptomLog['category']) => void;
  symptoms: SymptomLog[];
  cycles: CycleRecord[];
  onDeleteSymptom?: (id: string) => Promise<void> | void;
}

export const SymptomsView: React.FC<SymptomsViewProps> = ({
  onNavigate,
  onOpenLogSymptoms,
  symptoms,
  cycles,
  onDeleteSymptom,
}) => {
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const symptomGroups = useMemo(
    () => groupLogsByCycle(cycles, symptoms, (symptom) => symptom.createdAt),
    [cycles, symptoms],
  );
  const selectedSymptomGroup =
    symptomGroups.find((group) => group.id === selectedCycleId) || symptomGroups[0];

  const categories: {
    id: SymptomLog['category'];
    title: string;
    icon: string;
    color: string;
    examples: string;
  }[] = [
    {
      id: 'physical',
      title: 'Body & Pelvic',
      icon: 'health_metrics',
      color: 'text-primary',
      examples: 'Cramps, back pain, pelvic heaviness, or breast tenderness'
    },
    {
      id: 'cervical',
      title: 'Cervical Fluid',
      icon: 'water_drop',
      color: 'text-secondary',
      examples: 'Creamy or egg-white fluid, or changes in cervical sensation'
    },
    {
      id: 'digestive',
      title: 'Digestion',
      icon: 'restaurant',
      color: 'text-tertiary',
      examples: 'Bloating, nausea, constipation, diarrhea, or food cravings'
    },
    {
      id: 'cognitive',
      title: 'Mind & Focus',
      icon: 'psychology',
      color: 'text-outline',
      examples: 'Headaches, brain fog, anxiety, sensory sensitivity, or sleep changes'
    },
  ];

  return (
    <div className="flex flex-col w-full">
      <div className="max-w-[1240px] w-full mx-auto px-gutter md:px-margin-desktop py-space-xl flex flex-col gap-space-2xl">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div className="flex flex-col gap-space-2xs max-w-2xl">
            <div className="flex items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-secondary" />
              <span>Symptoms</span>
            </div>
            <h1 className="font-headline-xl text-headline-xl text-on-surface tracking-tight">
              Your symptom journal
            </h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Log symptoms and review what your body has been telling you.
            </p>
          </div>

          <button
            onClick={() => onOpenLogSymptoms()}
            className="px-space-lg py-3 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-all font-label-md text-label-md flex items-center gap-space-2xs shadow-md cursor-pointer active:scale-98"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>Log symptom</span>
          </button>
        </section>

        {/* Categories Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
          {categories.map((cat) => (
            <div key={cat.id} className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-col justify-between gap-space-sm border border-surface-container">
              <div className="flex items-center gap-space-xs">
                <span className={`material-symbols-outlined text-[24px] ${cat.color}`}>{cat.icon}</span>
                <span className="font-headline-sm text-headline-sm text-on-surface">{cat.title}</span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant text-xs leading-relaxed">
                {cat.examples}
              </p>
              <button
                onClick={() => onOpenLogSymptoms(cat.id)}
                className="mt-2 text-left font-label-sm text-label-sm text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>Record cue</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </button>
            </div>
          ))}
        </div>

        {/* Cycle-grouped Logged Symptoms */}
        <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm border-b border-surface-container pb-space-xs">
            <div>
              <h3 className="font-headline-md text-headline-md text-on-surface">Symptom log</h3>
              {selectedSymptomGroup && (
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {selectedSymptomGroup.label} · {selectedSymptomGroup.logs.length} symptoms
                </span>
              )}
            </div>
            {selectedSymptomGroup && (
              <select
                aria-label="Choose cycle for symptoms"
                className="max-w-full sm:max-w-[280px] px-space-sm py-2 rounded-lg bg-surface-container-low text-on-surface font-body-sm text-body-sm"
                value={selectedSymptomGroup.id}
                onChange={(event) => setSelectedCycleId(event.target.value)}
              >
                {symptomGroups.map((group) => (
                  <option key={group.id} value={group.id}>{group.label}</option>
                ))}
              </select>
            )}
          </div>

          {!selectedSymptomGroup || selectedSymptomGroup.logs.length === 0 ? (
            <div className="p-space-lg rounded-xl bg-surface-container-low text-center flex flex-col items-center gap-space-sm">
              <span className="material-symbols-outlined text-[32px] text-outline">vital_signs</span>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {selectedSymptomGroup?.id === 'unassigned'
                  ? 'No symptoms logged yet. Record bodily cues or chat with Lunara AI to track patterns.'
                  : 'No symptoms were logged during this cycle.'}
              </p>
              <button
                onClick={() => onOpenLogSymptoms()}
                type="button"
                className="px-space-md py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md cursor-pointer"
              >
                + Log First Symptom
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-md">
              {selectedSymptomGroup.logs.map((s) => (
                <div
                  key={s.id}
                  className="bg-surface-container-low p-space-md rounded-xl flex flex-col justify-between gap-space-sm hover:shadow-xs transition-shadow"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full mt-0.5 shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="font-headline-sm text-headline-sm text-on-surface">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant uppercase text-[10px]">
                        {s.category}
                      </span>
                      {onDeleteSymptom && (
                        <button
                          type="button"
                          onClick={() => onDeleteSymptom(s.id)}
                          title="Remove symptom"
                          className="p-1 rounded-full text-on-surface-variant hover:text-error hover:bg-surface-container transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between font-label-sm text-label-sm">
                      <span className="text-on-surface-variant">Intensity</span>
                      <span className="text-primary font-semibold">{s.severityLabel}</span>
                    </div>
                    <div className="w-full bg-surface-container-highest h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${s.severity * 10}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-surface-container/60 text-xs text-on-surface-variant font-body-sm">
                    <span>{s.timeLogged}</span>
                    <button
                      onClick={() => onNavigate('lunara-ai')}
                      className="text-secondary hover:underline font-label-sm text-label-sm flex items-center gap-1 cursor-pointer"
                    >
                      <span>Analyze</span>
                      <span className="material-symbols-outlined text-[13px]">auto_awesome</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
