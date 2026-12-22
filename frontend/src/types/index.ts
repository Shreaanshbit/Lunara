export type NavPath = 
  | 'dashboard' 
  | 'my-cycle' 
  | 'mood' 
  | 'symptoms' 
  | 'insights' 
  | 'lunara-ai' 
  | 'profile-settings'
  | 'landing'
  | 'login'
  | 'signup';

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';

export interface UserProfile {
  id: string;
  name: string;
  preferredName: string;
  email: string;
  cycleLength: number;
  typicalPeriodDays: number;
  lutealSpan: number;
  notificationsEnabled: boolean;
  biometricsActive: boolean;
  sleepHours: string;
}

export interface SymptomLog {
  id: string;
  name: string;
  category: 'physical' | 'digestive' | 'cervical' | 'cognitive';
  severity: number; // 1-10
  severityLabel: string;
  timeLogged: string;
  color: string;
  source?: string;
  createdAt?: string;
}

export interface MoodLog {
  id: string;
  date: string;
  primaryMood: string;
  stress: number; // 1-10
  anxiety: number; // 1-10
  energy: number; // 1-10
  creativeInception?: number; // 1-10
  somaticTension?: number; // 1-10
  notes?: string;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'lunara' | 'user';
  time: string;
  text: string;
  insightCallout?: {
    title: string;
    description: string;
  };
  sparklineData?: {
    matchRate: string;
    points: { phase: string; value: number }[];
  };
  actionChips?: {
    label: string;
    icon: string;
    action: string;
  }[];
}

export interface CycleRecord {
  id: string;
  month: string;
  monthNumber: string;
  startDate: string;
  periodStartIso?: string;
  periodEndIso?: string | null;
  flowDays: number;
  totalLength: number;
  flowIntensity: 'Spotting' | 'Light' | 'Medium' | 'Regular' | 'Heavy';
}

export interface CycleInsightSummary {
  hasCycles: boolean;
  currentDay: number;
  cycleLength: number;
  periodLength: number;
  lutealSpan: number;
  currentPhase: CyclePhase | null;
  periodStart: string | null;
  predictedNextPeriod: string | null;
  nextPeriodInDays: number | null;
  daysLate: number;
  isPeriodLate: boolean;
  ovulationDate: string | null;
  fertileWindow: { start: string | null; end: string | null } | null;
  confidence: 'low' | 'medium' | 'high';
  regularityScore: number | null;
  variationDays: number | null;
}

export interface PhaseAverageMetrics {
  energy: number | null;
  stress: number | null;
  anxiety: number | null;
  count: number;
}

export interface PhaseSymptomStat {
  name: string;
  count: number;
  percentage: number;
}

export interface CycleInsightsAnalytics {
  hasCycles: boolean;
  currentPhase: CyclePhase | null;
  predictedNextPeriod: string | null;
  commonSymptoms: string[];
  moodTrend: string | null;
  confidence: 'low' | 'medium' | 'high';
  message: string | null;
  cyclesAnalyzed: number;
  totalCheckIns: number;
  avgCycleLength: number;
  cycleVariation: number | null;
  avgLutealDuration: number;
  recentCycleLengths: number[];
  phaseAverages: Record<CyclePhase, PhaseAverageMetrics>;
  phaseSymptoms: Record<CyclePhase, PhaseSymptomStat[]>;
  dominantSignal: {
    symptom: string;
    phase: CyclePhase;
    count: number;
    percentage: number;
    avgEnergyDuringPhase: number | null;
  } | null;
}
