const SymptomLog = require('../models/SymptomLog')
const MoodLog = require('../models/moodLog')
const Cycle = require('../models/Cycle')
const {
  calculateCycleLengths,
  calculateRegularityMetrics,
  getCyclePhase,
  getPhaseForDate,
  predictNextPeriod,
  calculateOvulationDate
} = require('../utils/cyclePrediction')

const PHASES = ['menstrual', 'follicular', 'ovulatory', 'luteal']

exports.getCycleSymptomInsights = async (req, res, next) => {
  try {
    const cycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: -1
    })

    const fallbackCycleLength = req.user?.cycleLength || 28
    const avgLutealDuration = req.user?.lutealSpan || 14

    if (!cycles.length) {
      return res.json({
        success: true,
        hasCycles: false,
        insight: null,
        cyclesAnalyzed: 0,
        totalCheckIns: 0,
        avgCycleLength: fallbackCycleLength,
        cycleVariation: null,
        avgLutealDuration,
        recentCycleLengths: [],
        phaseAverages: {},
        phaseSymptoms: {},
        dominantSignal: null
      })
    }

    const metrics = calculateRegularityMetrics(cycles, fallbackCycleLength)
    const avgCycleLength = metrics.avgCycleLength
    const currentCycle = cycles[0]
    const predictedNextPeriod =
      currentCycle.predictedNextPeriod ||
      predictNextPeriod(currentCycle.periodStart, avgCycleLength)
    const ovulationDate =
      currentCycle.ovulationDate || calculateOvulationDate(predictedNextPeriod)
    const currentPhase = getCyclePhase(
      currentCycle.periodStart,
      predictedNextPeriod,
      ovulationDate,
      new Date()
    )

    const [symptomLogs, moodLogs] = await Promise.all([
      SymptomLog.find({ user: req.user._id }),
      MoodLog.find({ user: req.user._id })
    ])

    const phaseMap = {}
    const moodBuckets = {}

    PHASES.forEach(phase => {
      phaseMap[phase] = { moods: {}, symptoms: {}, totalLogs: 0 }
      moodBuckets[phase] = { energySum: 0, energyCount: 0, stressSum: 0, stressCount: 0, anxietySum: 0, anxietyCount: 0 }
    })

    symptomLogs.forEach(log => {
      const phase = getPhaseForDate(cycles, log.createdAt, avgCycleLength)
      const targetPhase = PHASES.includes(phase) ? phase : 'luteal'
      phaseMap[targetPhase].totalLogs += 1

      if (log.mood) {
        phaseMap[targetPhase].moods[log.mood] =
          (phaseMap[targetPhase].moods[log.mood] || 0) + 1
      }

      const symptoms = log.name
        ? [log.name]
        : Array.isArray(log.symptoms)
        ? log.symptoms
        : []

      symptoms.forEach(symptom => {
        phaseMap[targetPhase].symptoms[symptom] =
          (phaseMap[targetPhase].symptoms[symptom] || 0) + 1
      })
    })

    moodLogs.forEach(log => {
      const phase = getPhaseForDate(cycles, log.date || log.createdAt, avgCycleLength)
      const targetPhase = PHASES.includes(phase) ? phase : 'luteal'
      const bucket = moodBuckets[targetPhase]

      if (typeof log.mood === 'string' && log.mood.trim()) {
        const mood = log.mood.trim()
        phaseMap[targetPhase].moods[mood] =
          (phaseMap[targetPhase].moods[mood] || 0) + 1
      }

      if (typeof log.energyLevel === 'number') {
        bucket.energySum += log.energyLevel
        bucket.energyCount += 1
      }
      if (typeof log.stressLevel === 'number') {
        bucket.stressSum += log.stressLevel
        bucket.stressCount += 1
      }
      if (typeof log.anxietyLevel === 'number') {
        bucket.anxietySum += log.anxietyLevel
        bucket.anxietyCount += 1
      }
    })

    const phaseAverages = {}
    PHASES.forEach(phase => {
      const b = moodBuckets[phase]
      phaseAverages[phase] = {
        energy: b.energyCount ? Math.round((b.energySum / b.energyCount) * 10) / 10 : null,
        stress: b.stressCount ? Math.round((b.stressSum / b.stressCount) * 10) / 10 : null,
        anxiety: b.anxietyCount ? Math.round((b.anxietySum / b.anxietyCount) * 10) / 10 : null,
        count: Math.max(b.energyCount, b.stressCount, b.anxietyCount)
      }
    })

    const phaseSymptoms = {}
    let dominantSignal = null

    PHASES.forEach(phase => {
      const entries = Object.entries(phaseMap[phase].symptoms).sort((a, b) => b[1] - a[1])
      const total = phaseMap[phase].totalLogs || 1
      phaseSymptoms[phase] = entries.slice(0, 4).map(([name, count]) => {
        const percentage = Math.min(100, Math.round((count / total) * 100))
        if (!dominantSignal || count > dominantSignal.count) {
          dominantSignal = {
            symptom: name,
            phase,
            count,
            percentage,
            avgEnergyDuringPhase: phaseAverages[phase]?.energy ?? null
          }
        }
        return { name, count, percentage }
      })
    })

    const currentPhaseData = phaseMap[currentPhase] || { moods: {}, symptoms: {} }
    const commonSymptoms = Object.entries(currentPhaseData.symptoms)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([symptom]) => symptom)

    const commonMoods = Object.entries(currentPhaseData.moods)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 1)
      .map(([mood]) => mood)

    const totalCheckIns = symptomLogs.length + moodLogs.length
    const confidence =
      cycles.length >= 6 && totalCheckIns >= 10
        ? 'high'
        : cycles.length >= 3 || totalCheckIns >= 4
        ? 'medium'
        : 'low'

    let message = null
    if (commonSymptoms.length || commonMoods.length) {
      message = `You often report ${[...commonSymptoms, ...commonMoods].join(', ')} during this phase. Being gentle with yourself may help.`
    } else if (phaseAverages[currentPhase]?.energy !== null) {
      message = `Your average energy in the ${currentPhase} phase is ${phaseAverages[currentPhase].energy}/10 across your logged check-ins.`
    }

    const recentCycleLengths = calculateCycleLengths(cycles).slice(-4)

    res.json({
      success: true,
      hasCycles: true,
      currentPhase,
      predictedNextPeriod,
      commonSymptoms,
      moodTrend: commonMoods[0] || null,
      confidence,
      message,
      cyclesAnalyzed: cycles.length,
      totalCheckIns,
      avgCycleLength,
      cycleVariation: metrics.variationDays,
      avgLutealDuration,
      recentCycleLengths,
      phaseAverages,
      phaseSymptoms,
      dominantSignal
    })
  } catch (err) {
    next(err)
  }
}