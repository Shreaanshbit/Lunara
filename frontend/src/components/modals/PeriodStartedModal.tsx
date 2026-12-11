import React, { useState, useEffect } from 'react';
import type { CycleRecord } from '../../types';

interface PeriodStartedModalProps {
  isOpen: boolean;
  onClose: () => void;
  cycleToEdit: CycleRecord | null;
  onPeriodStarted: (payload: {
    periodStart: string;
    periodEnd?: string | null;
    flowIntensity: CycleRecord['flowIntensity'];
  }) => Promise<void> | void;
  onEditCycle: (
    id: string,
    payload: {
      periodStart: string;
      periodEnd?: string | null;
      flowIntensity: CycleRecord['flowIntensity'];
    }
  ) => Promise<void> | void;
}

const getTodayIso = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const toDateInput = (iso?: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export const PeriodStartedModal: React.FC<PeriodStartedModalProps> = ({
  isOpen,
  onClose,
  cycleToEdit,
  onPeriodStarted,
  onEditCycle,
}) => {
  const [date, setDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState('');
  const [flow, setFlow] = useState<CycleRecord['flowIntensity']>('Medium');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDate(cycleToEdit ? toDateInput(cycleToEdit.periodStartIso) : getTodayIso());
      setEndDate(cycleToEdit ? toDateInput(cycleToEdit.periodEndIso) : '');
      setFlow(cycleToEdit?.flowIntensity || 'Medium');
      setError('');
    }
  }, [isOpen, cycleToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      const payload = {
        periodStart: date,
        periodEnd: endDate || null,
        flowIntensity: flow,
      };
      if (cycleToEdit) {
        await onEditCycle(cycleToEdit.id, payload);
      } else {
        await onPeriodStarted(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save cycle record.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-background/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl flex flex-col gap-space-md border border-surface-container-high"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-surface-container pb-space-xs">
          <div className="flex items-center gap-space-xs">
            <span className="material-symbols-outlined text-primary text-[22px]">water_drop</span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface">
              {cycleToEdit ? 'Edit Cycle Log' : 'Period Started'}
            </h3>
          </div>
          <button 
            onClick={onClose} 
            type="button"
            className="p-1 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
          {cycleToEdit
            ? 'Update this cycle’s dates or flow intensity. Your cycle timeline and predictions will be recalculated.'
            : 'Logging the first day sets your cycle timeline to Day 1 (Menstrual Phase) and updates your cycle predictions.'}
        </p>

        {error && (
          <div className="rounded-xl bg-error-container/70 text-on-error-container px-3 py-2 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-space-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
            <div className="flex flex-col gap-1">
              <label className="font-label-md text-label-md text-on-surface">Start Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-label-md text-label-md text-on-surface">
                End Date <span className="text-on-surface-variant font-normal">(optional)</span>
              </label>
              <input
                type="date"
                value={endDate}
                min={date}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-label-md text-label-md text-on-surface">
              {cycleToEdit ? 'Flow Intensity' : 'Initial Flow Intensity'}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {(['Spotting', 'Light', 'Medium', 'Regular', 'Heavy'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setFlow(level)}
                  className={`py-2 rounded-xl font-label-sm text-label-sm transition-all ${
                    flow === level
                      ? 'bg-primary text-on-primary font-bold shadow-xs'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-space-xs">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-space-md py-2 rounded-full font-label-md text-label-md text-on-surface-variant hover:bg-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-space-lg py-2 rounded-full font-label-md text-label-md bg-primary text-on-primary hover:bg-primary-container shadow-sm active:scale-98 transition-all disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : cycleToEdit ? 'Save Changes' : 'Log Period Start'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
