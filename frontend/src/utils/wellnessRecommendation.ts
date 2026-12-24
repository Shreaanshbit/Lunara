import { CyclePhase } from '../types';

export interface WellnessRecommendation {
  label: string;
  title: string;
  description: string;
}

const symptomSuggestions: {
  match: RegExp;
  title: string;
  description: string;
}[] = [
  {
    match: /cramp|ache|pain|tenderness/i,
    title: 'Try warmth and a comfortable pace',
    description:
      'You have logged aches or cramps. A warm compress, rest, or gentle movement may feel supportive if comfortable for you.',
  },
  {
    match: /bloat|nausea|digest|constipat|diarrh|craving/i,
    title: 'Choose a gentle reset',
    description:
      'You have logged digestive changes. Try sipping water, choosing familiar foods, and taking a gentle walk if you feel up to it.',
  },
  {
    match: /headache|migraine/i,
    title: 'Take a quieter break',
    description:
      'You have logged a headache. A screen break, water, and a quiet place to rest may help you feel more comfortable.',
  },
  {
    match: /fatigue|tired|low energy/i,
    title: 'Give yourself room to recharge',
    description:
      'You have logged low energy. Consider a short rest, a drink of water, and keeping your next task manageable.',
  },
  {
    match: /anxiety|stress|tense|overwhelm/i,
    title: 'Make space for a grounding pause',
    description:
      'You have logged stress or anxiety. A few slow breaths, a gentle stretch, or checking in with someone you trust may feel supportive.',
  },
  {
    match: /sleep|insomnia|restless night/i,
    title: 'Try a gentle wind-down',
    description:
      'You have logged sleep changes. A calm, familiar bedtime routine and a little time away from screens may help you settle.',
  },
];

const phaseSuggestions: Record<CyclePhase, Omit<WellnessRecommendation, 'label'>> = {
  menstrual: {
    title: 'Make room for comfort',
    description:
      'During your menstrual phase, keep your routine flexible. Rest, warmth, or gentle movement may feel supportive.',
  },
  follicular: {
    title: 'Choose a small fresh start',
    description:
      'During your follicular phase, you could try a short walk or a manageable task, with breaks whenever you need them.',
  },
  ovulatory: {
    title: 'Keep your routine steady',
    description:
      'During your ovulatory phase, balance your usual activities with water, rest, and movement that feels comfortable.',
  },
  luteal: {
    title: 'Build in a little downtime',
    description:
      'During your luteal phase, a calm routine and satisfying, regular meals may feel supportive.',
  },
};

export function getWellnessRecommendation(
  phase: CyclePhase | null | undefined,
  symptoms: string[] = [],
): WellnessRecommendation {
  for (const symptom of symptoms) {
    if (typeof symptom !== 'string') continue;
    const suggestion = symptomSuggestions.find(({ match }) => match.test(symptom));
    if (suggestion) {
      return {
        label: 'Based on your logged symptoms',
        title: suggestion.title,
        description: suggestion.description,
      };
    }
  }

  if (phase && phaseSuggestions[phase]) {
    return {
      label: `${phase.charAt(0).toUpperCase()}${phase.slice(1)} phase suggestion`,
      ...phaseSuggestions[phase],
    };
  }

  return {
    label: 'Personalized suggestion',
    title: 'Log a cycle or symptom',
    description:
      'Add a cycle or symptom check-in to see suggestions shaped around your current phase or recent symptoms.',
  };
}
