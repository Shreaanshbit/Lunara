import type { CycleRecord } from '../types';

export interface CycleLogGroup<T> {
  id: string;
  label: string;
  logs: T[];
}

const toUtcDay = (value?: string | null): number | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const formatCycleStart = (cycle: CycleRecord) => {
  if (!cycle.periodStartIso) return cycle.startDate;
  const date = new Date(cycle.periodStartIso);
  if (Number.isNaN(date.getTime())) return cycle.startDate;
  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

export function groupLogsByCycle<T>(
  cycles: CycleRecord[],
  logs: T[],
  getLoggedAt: (log: T) => string | undefined,
): CycleLogGroup<T>[] {
  const sortedCycles = cycles
    .map((cycle) => ({ cycle, start: toUtcDay(cycle.periodStartIso) }))
    .filter((entry): entry is { cycle: CycleRecord; start: number } => entry.start !== null)
    .sort((a, b) => a.start - b.start);

  if (sortedCycles.length === 0) {
    return [{ id: 'unassigned', label: 'Not assigned to a cycle', logs }];
  }

  const logsByCycle = new Map<string, T[]>(sortedCycles.map(({ cycle }) => [cycle.id, []]));
  const earlierLogs: T[] = [];

  logs.forEach((log) => {
    const loggedAt = toUtcDay(getLoggedAt(log));
    if (loggedAt === null) {
      earlierLogs.push(log);
      return;
    }

    let cycleIndex = sortedCycles.length - 1;
    while (cycleIndex >= 0 && loggedAt < sortedCycles[cycleIndex].start) {
      cycleIndex -= 1;
    }

    if (cycleIndex < 0) {
      earlierLogs.push(log);
      return;
    }

    logsByCycle.get(sortedCycles[cycleIndex].cycle.id)?.push(log);
  });

  const groups = sortedCycles
    .slice()
    .reverse()
    .map(({ cycle }, index) => ({
      id: cycle.id,
      label: index === 0
        ? `Current cycle · started ${formatCycleStart(cycle)}`
        : `Previous cycle · started ${formatCycleStart(cycle)}`,
      logs: logsByCycle.get(cycle.id) || [],
    }));

  if (earlierLogs.length > 0) {
    groups.push({
      id: 'before-tracking',
      label: 'Before cycle tracking',
      logs: earlierLogs,
    });
  }

  return groups;
}

export function getCurrentCycleLogs<T>(
  cycles: CycleRecord[],
  logs: T[],
  getLoggedAt: (log: T) => string | undefined,
): T[] {
  const currentCycle = cycles
    .filter((cycle) => toUtcDay(cycle.periodStartIso) !== null)
    .sort((a, b) => (toUtcDay(b.periodStartIso) || 0) - (toUtcDay(a.periodStartIso) || 0))[0];

  if (!currentCycle) return [];

  return groupLogsByCycle(cycles, logs, getLoggedAt)
    .find((group) => group.id === currentCycle.id)?.logs ?? [];
}
