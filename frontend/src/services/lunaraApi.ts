import {
  ChatMessage,
  CycleInsightsAnalytics,
  CycleInsightSummary,
  CyclePhase,
  CycleRecord,
  MoodLog,
  SymptomLog,
} from '../types';
import { API_URL, clearAuthSession, getAuthToken } from './authApi';

export class UnauthorizedError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  if (!token) {
    throw new UnauthorizedError('Please sign in to continue.');
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error('Unable to reach Lunara backend. Make sure the server is running.');
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new Error('Invalid response from server.');
  }

  if (response.status === 401) {
    clearAuthSession();
    throw new UnauthorizedError(typeof data?.message === 'string' ? data.message : undefined);
  }

  if (!response.ok) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'Request failed.');
  }

  return data as T;
}

const formatRelativeTime = (iso?: string): string => {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (isToday) return `Today, ${timeStr}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Yesterday, ${timeStr}`;

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
};

const formatDateLabel = (iso?: string): string => {
  if (!iso) return 'Today';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Today';
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const formatted = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return isToday ? `Today, ${formatted}` : formatted;
};

const getCategoryColor = (category: SymptomLog['category']): string => {
  switch (category) {
    case 'digestive':
      return '#8e4647';
    case 'cervical':
      return '#52604e';
    case 'cognitive':
      return '#867272';
    case 'physical':
    default:
      return '#675491';
  }
};

const getSeverityLabel = (val: number): string => {
  if (val <= 3) return `Mild · ${val}/10`;
  if (val <= 6) return `Moderate · ${val}/10`;
  return `Intense · ${val}/10`;
};

const mapBackendMood = (doc: any): MoodLog => ({
  id: String(doc._id ?? doc.id ?? `m-${Date.now()}`),
  date: formatDateLabel(doc.date || doc.createdAt),
  primaryMood: String(doc.mood || ''),
  stress: typeof doc.stressLevel === 'number' ? doc.stressLevel : 4,
  anxiety: typeof doc.anxietyLevel === 'number' ? doc.anxietyLevel : 3,
  energy: typeof doc.energyLevel === 'number' ? doc.energyLevel : 5,
  creativeInception: typeof doc.creativeInception === 'number' ? doc.creativeInception : 7,
  somaticTension: typeof doc.somaticTension === 'number' ? doc.somaticTension : undefined,
  notes: typeof doc.notes === 'string' ? doc.notes : '',
  createdAt: doc.createdAt || doc.date,
});

const mapBackendSymptom = (doc: any): SymptomLog => {
  const validCategories: SymptomLog['category'][] = ['physical', 'digestive', 'cervical', 'cognitive'];
  const category: SymptomLog['category'] = validCategories.includes(doc.category)
    ? doc.category
    : 'physical';

  const name =
    (typeof doc.name === 'string' && doc.name.trim()) ||
    (Array.isArray(doc.symptoms) && doc.symptoms.length ? doc.symptoms.join(', ') : null) ||
    (typeof doc.mood === 'string' && doc.mood.trim() ? `Mood: ${doc.mood}` : 'Check-in Note');

  const severity =
    typeof doc.severity === 'number'
      ? doc.severity
      : typeof doc.intensity === 'number'
      ? Math.min(10, Math.max(1, doc.intensity * 2))
      : 4;

  return {
    id: String(doc._id ?? doc.id ?? `s-${Date.now()}`),
    name,
    category,
    severity,
    severityLabel: getSeverityLabel(severity),
    timeLogged: formatRelativeTime(doc.createdAt),
    color: getCategoryColor(category),
    source: doc.source,
    createdAt: doc.createdAt,
  };
};

const mapBackendCycle = (doc: any): CycleRecord => {
  const start = new Date(doc.periodStart);
  const validStart = !Number.isNaN(start.getTime()) ? start : new Date();
  const monthNumber = String(validStart.getUTCMonth() + 1).padStart(2, '0');
  const month = validStart.toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const startDate = validStart.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const validFlows: CycleRecord['flowIntensity'][] = ['Spotting', 'Light', 'Medium', 'Regular', 'Heavy'];
  const flowIntensity: CycleRecord['flowIntensity'] = validFlows.includes(doc.flowIntensity)
    ? doc.flowIntensity
    : 'Medium';

  return {
    id: String(doc._id ?? doc.id),
    month,
    monthNumber,
    startDate,
    periodStartIso: doc.periodStart,
    periodEndIso: doc.periodEnd ?? null,
    flowDays: typeof doc.periodLength === 'number' ? doc.periodLength : 5,
    totalLength: typeof doc.cycleLength === 'number' ? doc.cycleLength : 28,
    flowIntensity,
  };
};

// Mood API
export async function fetchMoodLogs(): Promise<{ logs: MoodLog[]; latestLog: MoodLog | null }> {
  const data = await apiRequest<{ success: boolean; logs: any[]; latestLog?: any }>('/mood');
  const logs = Array.isArray(data.logs) ? data.logs.map(mapBackendMood) : [];
  return {
    logs,
    latestLog: logs[0] || null,
  };
}

export async function createMoodLog(payload: {
  primaryMood: string;
  stress: number;
  anxiety: number;
  energy: number;
  creativeInception?: number;
  somaticTension?: number;
  notes?: string;
}): Promise<MoodLog> {
  const data = await apiRequest<{ success: boolean; log: any }>('/mood', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapBackendMood(data.log);
}

export async function deleteMoodLog(id: string): Promise<void> {
  await apiRequest<{ success: boolean }>(`/mood/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Symptoms API
export async function fetchSymptomLogs(): Promise<SymptomLog[]> {
  const data = await apiRequest<{ success: boolean; logs: any[] }>('/symptoms');
  return Array.isArray(data.logs) ? data.logs.map(mapBackendSymptom) : [];
}

export async function createSymptomLog(payload: {
  name: string;
  category: SymptomLog['category'];
  severity: number;
}): Promise<SymptomLog> {
  const data = await apiRequest<{ success: boolean; log: any }>('/symptoms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapBackendSymptom(data.log);
}

export async function deleteSymptomLog(id: string): Promise<void> {
  await apiRequest<{ success: boolean }>(`/symptoms/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Cycles API
export async function fetchCycles(): Promise<{
  cycles: CycleRecord[];
  summary?: {
    avgCycleLength: number;
    avgPeriodLength: number;
    regularityScore: number | null;
    variationDays: number | null;
  };
}> {
  const data = await apiRequest<{ success: boolean; cycles: any[]; summary?: any }>('/cycles');
  return {
    cycles: Array.isArray(data.cycles) ? data.cycles.map(mapBackendCycle) : [],
    summary: data.summary,
  };
}

export async function createCycle(payload: {
  periodStart: string;
  periodEnd?: string | null;
  flowIntensity?: CycleRecord['flowIntensity'];
  notes?: string;
}): Promise<CycleRecord> {
  const data = await apiRequest<{ success: boolean; cycle: any }>('/cycles', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapBackendCycle(data.cycle);
}

export async function deleteCycle(id: string): Promise<void> {
  await apiRequest<{ success: boolean }>(`/cycles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function updateCycle(
  id: string,
  payload: {
    periodStart: string;
    periodEnd?: string | null;
    flowIntensity?: CycleRecord['flowIntensity'];
    notes?: string;
  }
): Promise<CycleRecord> {
  const data = await apiRequest<{ success: boolean; cycle: any }>(`/cycles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return mapBackendCycle(data.cycle);
}

export async function fetchCurrentCycleInsight(): Promise<CycleInsightSummary> {
  const data = await apiRequest<any>('/cycles/insight/current');
  const normalizePhase = (p: any): CyclePhase | null => {
    if (p === 'ovulation') return 'ovulatory';
    if (p === 'menstrual' || p === 'follicular' || p === 'ovulatory' || p === 'luteal') return p;
    return null;
  };

  return {
    hasCycles: Boolean(data.hasCycles),
    currentDay: typeof data.currentDay === 'number' ? data.currentDay : 1,
    cycleLength: typeof data.cycleLength === 'number' ? data.cycleLength : 28,
    periodLength: typeof data.periodLength === 'number' ? data.periodLength : 5,
    lutealSpan: typeof data.lutealSpan === 'number' ? data.lutealSpan : 14,
    currentPhase: normalizePhase(data.currentPhase),
    periodStart: data.periodStart ?? null,
    predictedNextPeriod: data.predictedNextPeriod ?? null,
    nextPeriodInDays: typeof data.nextPeriodInDays === 'number' ? data.nextPeriodInDays : null,
    daysLate: typeof data.daysLate === 'number' ? data.daysLate : 0,
    isPeriodLate: Boolean(data.isPeriodLate),
    ovulationDate: data.ovulationDate ?? null,
    fertileWindow: data.fertileWindow ?? null,
    confidence: data.confidence || 'low',
    regularityScore: typeof data.regularityScore === 'number' ? data.regularityScore : null,
    variationDays: typeof data.variationDays === 'number' ? data.variationDays : null,
  };
}

// Insights API
export async function fetchCycleInsights(): Promise<CycleInsightsAnalytics> {
  return apiRequest<CycleInsightsAnalytics>('/insights/cycle');
}

// Chat API
export async function fetchChatHistory(): Promise<ChatMessage[]> {
  const data = await apiRequest<{ success: boolean; messages: any[] }>('/chat');
  if (!Array.isArray(data.messages)) return [];

  return data.messages.map((m, idx) => ({
    id: String(m._id ?? `msg-${idx}`),
    sender: m.role === 'user' ? 'user' : 'lunara',
    time: m.createdAt
      ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '',
    text: String(m.content || ''),
    insightCallout: m.insightCallout?.title ? m.insightCallout : undefined,
  }));
}

export async function sendChatMessage(message: string, includeHealthContext = false): Promise<{
  reply: string;
  phase: string;
  cycleDay: number | null;
  insightCallout?: { title: string; description: string } | null;
  createdLogs: SymptomLog[];
  createdMoods: MoodLog[];
}> {
  const data = await apiRequest<{
    success: boolean;
    reply: string;
    phase: string;
    cycleDay?: number | null;
    insightCallout?: { title: string; description: string } | null;
    createdLogs?: any[];
    createdMoods?: any[];
  }>('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, includeHealthContext }),
  });

  return {
    reply: data.reply,
    phase: data.phase,
    cycleDay: data.cycleDay ?? null,
    insightCallout: data.insightCallout ?? null,
    createdLogs: Array.isArray(data.createdLogs) ? data.createdLogs.map(mapBackendSymptom) : [],
    createdMoods: Array.isArray(data.createdMoods) ? data.createdMoods.map(mapBackendMood) : [],
  };
}
