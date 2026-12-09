const SymptomLog = require('../models/SymptomLog')
const MoodLog = require('../models/moodLog')
const Cycle = require('../models/Cycle')
const {
  calculateAverageCycleLength,
  calculateCycleLengths,
  getCyclePhase,
  getPhaseForDate,
  predictNextPeriod,
  calculateOvulationDate,
  getPredictionConfidence
} = require('./cyclePrediction')

exports.getCycleSymptomInsightsInternal = async userId => {
  const cycles = await Cycle.find({ user: userId }).sort({
    periodStart: -1
  })

  if (!cycles.length) return null

  const avgCycleLength = calculateAverageCycleLength(calculateCycleLengths(cycles), 28)
  const latest = cycles[0]
  const predictedNextPeriod =
    latest.predictedNextPeriod || predictNextPeriod(latest.periodStart, avgCycleLength)
  const ovulationDate =
    latest.ovulationDate || calculateOvulationDate(predictedNextPeriod)
  const currentPhase = getCyclePhase(
    latest.periodStart,
    predictedNextPeriod,
    ovulationDate,
    new Date()
  )
  const confidence = getPredictionConfidence(cycles)

  const [symptomLogs, moodLogs] = await Promise.all([
    SymptomLog.find({ user: userId }),
    MoodLog.find({ user: userId })
  ])
  if (!symptomLogs.length && !moodLogs.length) {
    return {
      currentPhase,
      predictedNextPeriod,
      confidence
    }
  }

  const phaseData = { moods: {}, symptoms: {} }

  symptomLogs.forEach(log => {
    const phase = getPhaseForDate(cycles, log.createdAt, avgCycleLength)
    if (phase !== currentPhase) return

    if (log.mood) {
      phaseData.moods[log.mood] =
        (phaseData.moods[log.mood] || 0) + 1
    }

    const symptoms = log.name
      ? [log.name]
      : Array.isArray(log.symptoms)
      ? log.symptoms
      : []

    symptoms.forEach(s => {
      phaseData.symptoms[s] =
        (phaseData.symptoms[s] || 0) + 1
    })
  })

  moodLogs.forEach(log => {
    if (!log.mood) return
    const phase = getPhaseForDate(cycles, log.date || log.createdAt, avgCycleLength)
    if (phase !== currentPhase) return

    phaseData.moods[log.mood] =
      (phaseData.moods[log.mood] || 0) + 1
  })

  const topMood = Object.entries(phaseData.moods)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null

  const topSymptoms = Object.entries(phaseData.symptoms)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([s]) => s)

  return {
    currentPhase,
    predictedNextPeriod,
    topMood,
    topSymptoms,
    confidence
  }
}