const ChatSession = require('../models/ChatSession')
const Cycle = require('../models/Cycle')
const MoodLog = require('../models/moodLog')
const SymptomLog = require('../models/SymptomLog')
const { getCycleSymptomInsightsInternal } = require('../utils/insightHelper')
const { generateChatResponse, extractSymptoms } = require('../services/geminiClient')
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

    const [cycles, latestMood, recentSymptoms, insight] = await Promise.all([
      Cycle.find({ user: req.user._id }).sort({ periodStart: -1 }),
      MoodLog.findOne({ user: req.user._id }).sort({ date: -1, createdAt: -1 }),
      SymptomLog.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5),
      getCycleSymptomInsightsInternal(req.user._id)
    ])

    const fallbackCycleLength = req.user?.cycleLength || 28
    const avgCycleLength = calculateAverageCycleLength(
      calculateCycleLengths(cycles),
      fallbackCycleLength
    )

    let phase = 'unknown'
    let cycleDay = null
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

    let insightContext = ''
    let insightCallout = null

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

    const moodContext = latestMood
      ? `${latestMood.mood} (Energy ${latestMood.energyLevel ?? 'n/a'}/10, Stress ${latestMood.stressLevel ?? 'n/a'}/10)`
      : ''

    const symptomNames = recentSymptoms
      .flatMap(s => (s.name ? [s.name] : Array.isArray(s.symptoms) ? s.symptoms : []))
      .filter(Boolean)
    const symptomContext = symptomNames.length ? [...new Set(symptomNames)].join(', ') : ''

    const historySnapshot = [...session.messages]
    session.messages.push({ role: 'user', content: message })

    const reply = await generateChatResponse({
      message,
      phase,
      cycleDay,
      cycleLength: avgCycleLength,
      moodContext,
      symptomContext,
      insightContext,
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
    try {
      extracted = await extractSymptoms({ message })
      if (extracted && (extracted.mood || (Array.isArray(extracted.symptoms) && extracted.symptoms.length))) {
        const rawIntensity = Number(extracted.intensity)
        const boundedSeverity = Number.isFinite(rawIntensity)
          ? Math.min(10, Math.max(1, Math.round(rawIntensity <= 5 ? rawIntensity * 2 : rawIntensity)))
          : 5
        const boundedIntensity = Number.isFinite(rawIntensity)
          ? Math.min(5, Math.max(1, Math.round(rawIntensity > 5 ? rawIntensity / 2 : rawIntensity)))
          : 3

        if (Array.isArray(extracted.symptoms) && extracted.symptoms.length) {
          for (const symName of extracted.symptoms.slice(0, 3)) {
            if (typeof symName === 'string' && symName.trim()) {
              const created = await SymptomLog.create({
                user: req.user._id,
                name: symName.trim(),
                category: 'physical',
                severity: boundedSeverity,
                mood: extracted.mood || undefined,
                intensity: boundedIntensity,
                source: 'chat'
              })
              createdLogs.push(created)
            }
          }
        } else if (extracted.mood) {
          const created = await SymptomLog.create({
            user: req.user._id,
            mood: extracted.mood,
            symptoms: [],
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
      createdLogs
    })
  } catch (err) {
    next(err)
  }
}