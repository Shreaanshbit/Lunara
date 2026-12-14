const ChatSession = require('../models/ChatSession')
const Cycle = require('../models/Cycle')
const MoodLog = require('../models/moodLog')
const SymptomLog = require('../models/SymptomLog')
const { getCycleSymptomInsightsInternal } = require('../utils/insightHelper')
const { generateChatResponse, extractSymptoms } = require('../services/geminiClient')
const { buildHealthSummary } = require('../utils/chatContext')

const HISTORY_WINDOW_DAYS = 90
const MAX_LOGS = 200
const {
  calculateCycleLengths,
  calculateAverageCycleLength,
  predictNextPeriod,
  calculateOvulationDate,
  getCyclePhase,
  daysBetween
} = require('../utils/cyclePrediction')

exports.getChatHistory = async (req, res, next) => {
  try {
    const session = await ChatSession.findOne({ user: req.user._id })
    res.json({
      success: true,
      messages: session ? session.messages : []
    })
  } catch (err) {
    next(err)
  }
}

exports.chatWithLunara = async (req, res, next) => {
  try {
    const rawMessage = req.body?.message
    if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
      return res.status(400).json({ message: 'Message is required' })
    }
    const message = rawMessage.trim()

    let session = await ChatSession.findOne({ user: req.user._id })
    if (!session) {
      session = await ChatSession.create({
        user: req.user._id,
        messages: []
      })
    }

    const includeHealthContext = req.body?.includeHealthContext === true
    let phase = 'unknown'
    let cycleDay = null
    let avgCycleLength = 28
    let moodContext = ''
    let symptomContext = ''
    let insightContext = ''
    let insightCallout = null
    let healthSummary = null
    let cyclesForSummary = []
    let moodsForSummary = []
    let symptomsForSummary = []

    if (includeHealthContext) {
      const since = new Date(Date.now() - HISTORY_WINDOW_DAYS * 86400000)
      const [cycles, latestMood, recentSymptoms, insight, windowMoods, windowSymptoms] = await Promise.all([
        Cycle.find({ user: req.user._id }).sort({ periodStart: -1 }),
        MoodLog.findOne({ user: req.user._id }).sort({ date: -1, createdAt: -1 }),
        SymptomLog.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5),
        getCycleSymptomInsightsInternal(req.user._id),
        MoodLog.find({ user: req.user._id, $or: [{ date: { $gte: since } }, { createdAt: { $gte: since } }] })
          .sort({ date: -1, createdAt: -1 })
          .limit(MAX_LOGS)
          .lean(),
        SymptomLog.find({ user: req.user._id, $or: [{ date: { $gte: since } }, { createdAt: { $gte: since } }] })
          .sort({ createdAt: -1 })
          .limit(MAX_LOGS)
          .lean()
      ])

      cyclesForSummary = cycles
      moodsForSummary = windowMoods
      symptomsForSummary = windowSymptoms

      avgCycleLength = calculateAverageCycleLength(
        calculateCycleLengths(cycles),
        req.user?.cycleLength || 28
      )

      if (cycles.length) {
        const latestCycle = cycles[0]
        const predictedNext =
          latestCycle.predictedNextPeriod ||
          predictNextPeriod(latestCycle.periodStart, avgCycleLength)
        const ovulation =
          latestCycle.ovulationDate || calculateOvulationDate(predictedNext)
        phase = getCyclePhase(latestCycle.periodStart, predictedNext, ovulation, new Date())
        cycleDay = Math.max(1, daysBetween(latestCycle.periodStart, new Date()) + 1)
      }

      moodContext = latestMood
        ? `${latestMood.mood} (Energy ${latestMood.energyLevel ?? 'n/a'}/10, Stress ${latestMood.stressLevel ?? 'n/a'}/10, Anxiety ${latestMood.anxietyLevel ?? 'n/a'}/10)`
        : ''

      const symptomNames = recentSymptoms
        .flatMap(s => (s.name ? [s.name] : Array.isArray(s.symptoms) ? s.symptoms : []))
        .filter(Boolean)
      symptomContext = symptomNames.length ? [...new Set(symptomNames)].join(', ') : ''

      if (insight && insight.currentPhase === phase) {
        const patterns = [
          ...(insight.topSymptoms || []),
          insight.topMood
        ].filter(Boolean)

        if (patterns.length) {
          insightContext = `The user often experiences ${patterns.join(', ')} during the ${phase} phase. Acknowledge this gently if relevant.`
          insightCallout = {
            title: 'Cycle Pattern Context',
            description: `Across your ${phase} phase logs, ${patterns.join(', ')} appeared most frequently.`
          }
        }
      }
    }

    if (includeHealthContext) {
      healthSummary = buildHealthSummary({
        cycles: cyclesForSummary,
        moods: moodsForSummary,
        symptoms: symptomsForSummary,
        avgCycleLength,
        currentPhase: phase,
        currentCycleDay: cycleDay,
        windowDays: HISTORY_WINDOW_DAYS,
        helpers: { calculateCycleLengths, predictNextPeriod, calculateOvulationDate, getCyclePhase, daysBetween }
      })
    }

    const historySnapshot = includeHealthContext
      ? session.messages.slice(-12).map(m => ({ role: m.role, content: m.content }))
      : []
    session.messages.push({ role: 'user', content: message })

    const reply = await generateChatResponse({
      message,
      phase,
      cycleDay,
      cycleLength: avgCycleLength,
      moodContext,
      symptomContext,
      insightContext,
      healthSummary,
      history: historySnapshot
    })

    session.messages.push({
      role: 'assistant',
      content: reply,
      ...(insightCallout ? { insightCallout } : {})
    })
    await session.save()

    let extracted = null
    let createdLogs = []
    let createdMoods = []
    try {
      extracted = await extractSymptoms({ message })
      if (extracted) {
        const mood =
          typeof extracted.mood === 'string' && extracted.mood.trim()
            ? extracted.mood.trim()
            : null
        const validCategories = ['physical', 'digestive', 'cervical', 'cognitive']
        const symptoms = Array.isArray(extracted.symptoms)
          ? extracted.symptoms
              .map(symptom => {
                if (typeof symptom === 'string') {
                  return { name: symptom.trim(), category: 'physical' }
                }
                if (!symptom || typeof symptom.name !== 'string') return null
                return {
                  name: symptom.name.trim(),
                  category: validCategories.includes(symptom.category)
                    ? symptom.category
                    : 'physical'
                }
              })
              .filter(symptom => symptom && symptom.name)
          : []
        const rawIntensity = extracted.intensity == null ? NaN : Number(extracted.intensity)
        const boundedSeverity = Number.isFinite(rawIntensity)
          ? Math.min(10, Math.max(1, Math.round(rawIntensity <= 5 ? rawIntensity * 2 : rawIntensity)))
          : 5
        const boundedIntensity = Number.isFinite(rawIntensity)
          ? Math.min(5, Math.max(1, Math.round(rawIntensity > 5 ? rawIntensity / 2 : rawIntensity)))
          : 3

        if (mood) {
          createdMoods.push(await MoodLog.create({
            user: req.user._id,
            mood
          }))
        }

        for (const symptom of symptoms.slice(0, 3)) {
          const created = await SymptomLog.create({
            user: req.user._id,
            name: symptom.name,
            category: symptom.category,
            severity: boundedSeverity,
            intensity: boundedIntensity,
            source: 'chat'
          })
          createdLogs.push(created)
        }
      }
    } catch {
      // Non-fatal: chat reply still succeeds
    }

    res.json({
      success: true,
      reply,
      phase,
      cycleDay,
      insightCallout,
      extracted,
      createdLogs,
      createdMoods
    })
  } catch (err) {
    next(err)
  }
}