const { GoogleGenAI } = require('@google/genai')

const getClient = () => {
  if (!process.env.GEMINI_API_KEY) return null
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
}

const stripJsonFences = (text = '') => {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

exports.generateChatResponse = async ({
  message,
  phase = 'unknown',
  cycleDay = null,
  cycleLength = 28,
  moodContext = '',
  symptomContext = '',
  insightContext = '',
  history = []
}) => {
  const ai = getClient()

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map(m => `${m.role === 'user' ? 'User' : 'Lunara'}: ${m.content}`)
        .join('\n')
    : ''

  if (!ai) {
    return `I'm here with you. ${
      phase !== 'unknown'
        ? `Being in your ${phase} phase${cycleDay ? ` (Day ${cycleDay})` : ''} can naturally bring shifts in energy and emotion.`
        : 'Take a gentle breath and notice what your body needs right now.'
    } What feels most supportive for you today?`
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
You are Lunara, an empathetic mental health and emotional wellbeing companion.
Mental health, emotional awareness, and user safety come first. Use menstrual cycle context only as gentle supportive insight.
Use basic medical terms when helpful (e.g. luteal phase, progesterone, ovulation).
Never diagnose or prescribe treatment. Keep responses warm, calm, concise (2-4 sentences), and validating.

Context:
- Cycle phase: ${phase}${cycleDay ? ` (Day ${cycleDay} of ~${cycleLength})` : ''}
${moodContext ? `- Recent mood check-in: ${moodContext}` : ''}
${symptomContext ? `- Recent symptoms: ${symptomContext}` : ''}
${insightContext ? `- Observed pattern: ${insightContext}` : ''}
${recentHistory ? `\nRecent conversation:\n${recentHistory}\n` : ''}

User message: "${message}"
`
    })

    return response.text || "I'm listening. Tell me a bit more about how you're feeling today."
  } catch (err) {
    console.error('Gemini generateChatResponse error:', err?.message || err)
    return `I hear you, and I'm holding space for how you feel right now.${
      phase !== 'unknown'
        ? ` During your ${phase} phase, gentle pacing, hydration, and rest can make a meaningful difference.`
        : ''
    } Would you like to share a bit more about what's on your mind?`
  }
}

exports.extractSymptoms = async ({ message }) => {
  const ai = getClient()
  if (!ai) return null

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
Extract any emotional mood and physical/mental symptoms mentioned in the text below.
Use basic medical/wellbeing terms (e.g. Fatigue, Cramps, Bloating, Headache, Anxiety).
Return ONLY valid JSON with no extra text or markdown.

JSON format:
{
  "mood": string | null,
  "symptoms": string[],
  "intensity": number | null
}

Text:
"${message}"
`
    })

    const cleaned = stripJsonFences(response.text || '')
    if (!cleaned) return null
    return JSON.parse(cleaned)
  } catch {
    return null
  }
}