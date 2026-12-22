const Cycle = require('../models/Cycle')
const {
  calculatePeriodLength,
  calculateCycleLength,
  calculateAverageCycleLength,
  calculateCycleLengths,
  calculateRegularityMetrics,
  daysBetween,
  predictNextPeriod,
  calculateOvulationDate,
  getFertileWindow,
  getCyclePhase,
  getPredictionConfidence
} = require('../utils/cyclePrediction')

exports.addCycle = async (req, res, next) => {
  try {
    const { periodStart, periodEnd, flowIntensity, notes } = req.body

    if (!periodStart) {
      return res.status(400).json({ message: 'Period start date is required' })
    }

    const start = new Date(periodStart)
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ message: 'Invalid period start date' })
    }

    let end = null
    if (periodEnd) {
      end = new Date(periodEnd)
      if (Number.isNaN(end.getTime())) {
        return res.status(400).json({ message: 'Invalid period end date' })
      }
      if (end < start) {
        return res.status(400).json({ message: 'Period end date cannot be before start date' })
      }
    }

    const fallbackPeriodDays = req.user?.typicalPeriodDays || 5
    const fallbackCycleLength = req.user?.cycleLength || 28
    const periodLength = end ? calculatePeriodLength(start, end) : fallbackPeriodDays

    const previousCycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: 1
    })

    const mostRecentPreviousStart = previousCycles.length
      ? previousCycles[previousCycles.length - 1].periodStart
      : null

    const currentCycleLengthFromPrevious = mostRecentPreviousStart
      ? calculateCycleLength(start, mostRecentPreviousStart)
      : null

    const validHistoricalLengths = calculateCycleLengths(previousCycles, start)
    const avgCycleLength = calculateAverageCycleLength(validHistoricalLengths, fallbackCycleLength)

    const cycleLength =
      currentCycleLengthFromPrevious &&
      currentCycleLengthFromPrevious >= 21 &&
      currentCycleLengthFromPrevious <= 45
        ? currentCycleLengthFromPrevious
        : avgCycleLength

    const predictedNextPeriod = predictNextPeriod(start, avgCycleLength)
    const ovulationDate = calculateOvulationDate(predictedNextPeriod)
    const fertileWindow = getFertileWindow(ovulationDate)
    const phase = getCyclePhase(start, predictedNextPeriod, ovulationDate, new Date())

    const validFlows = ['Spotting', 'Light', 'Medium', 'Regular', 'Heavy']
    const normalizedFlow = validFlows.includes(flowIntensity) ? flowIntensity : 'Medium'

    const cycle = await Cycle.create({
      user: req.user._id,
      periodStart: start,
      periodEnd: end,
      periodLength,
      flowIntensity: normalizedFlow,
      notes: typeof notes === 'string' ? notes.trim() : undefined,
      cycleLength,
      predictedNextPeriod,
      phase,
      ovulationDate,
      fertileWindow
    })

    res.status(201).json({
      success: true,
      cycle,
      avgCycleLength
    })
  } catch (err) {
    next(err)
  }
}

exports.getCycles = async (req, res, next) => {
  try {
    const cycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: -1
    })
    const fallbackCycleLength = req.user?.cycleLength || 28
    const metrics = calculateRegularityMetrics(cycles, fallbackCycleLength)
    const avgPeriodLength = cycles.length
      ? Math.round(
          cycles.reduce((sum, c) => sum + (c.periodLength || req.user?.typicalPeriodDays || 5), 0) /
            cycles.length
        )
      : req.user?.typicalPeriodDays || 5

    res.json({
      success: true,
      cycles,
      summary: {
        ...metrics,
        avgPeriodLength
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.deleteCycle = async (req, res, next) => {
  try {
    await Cycle.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    })
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
}

exports.updateCycle = async (req, res, next) => {
  try {
    const cycle = await Cycle.findOne({
      _id: req.params.id,
      user: req.user._id
    })

    if (!cycle) {
      return res.status(404).json({ message: 'Cycle record not found' })
    }

    const { periodStart, periodEnd, flowIntensity, notes } = req.body
    if (!periodStart) {
      return res.status(400).json({ message: 'Period start date is required' })
    }

    const start = new Date(periodStart)
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ message: 'Invalid period start date' })
    }

    let end = null
    if (periodEnd) {
      end = new Date(periodEnd)
      if (Number.isNaN(end.getTime())) {
        return res.status(400).json({ message: 'Invalid period end date' })
      }
      if (end < start) {
        return res.status(400).json({ message: 'Period end date cannot be before start date' })
      }
    }

    const validFlows = ['Spotting', 'Light', 'Medium', 'Regular', 'Heavy']
    cycle.periodStart = start
    cycle.periodEnd = end
    cycle.periodLength = end
      ? calculatePeriodLength(start, end)
      : req.user?.typicalPeriodDays || 5
    if (validFlows.includes(flowIntensity)) {
      cycle.flowIntensity = flowIntensity
    }
    if (typeof notes === 'string') {
      cycle.notes = notes.trim()
    }

    await cycle.save()

    const cycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: 1
    })
    const fallbackCycleLength = req.user?.cycleLength || 28
    const avgCycleLength = calculateAverageCycleLength(
      calculateCycleLengths(cycles),
      fallbackCycleLength
    )

    for (let i = 0; i < cycles.length; i += 1) {
      const item = cycles[i]
      const previous = i > 0 ? cycles[i - 1] : null
      const calculatedLength = previous
        ? calculateCycleLength(item.periodStart, previous.periodStart)
        : fallbackCycleLength
      item.cycleLength =
        calculatedLength >= 21 && calculatedLength <= 45
          ? calculatedLength
          : fallbackCycleLength
      item.predictedNextPeriod = predictNextPeriod(item.periodStart, avgCycleLength)
      item.ovulationDate = calculateOvulationDate(item.predictedNextPeriod)
      item.fertileWindow = getFertileWindow(item.ovulationDate)
      item.phase = getCyclePhase(
        item.periodStart,
        item.predictedNextPeriod,
        item.ovulationDate,
        new Date()
      )
      await item.save()
    }

    const updated = await Cycle.findOne({
      _id: req.params.id,
      user: req.user._id
    })

    res.json({ success: true, cycle: updated })
  } catch (err) {
    next(err)
  }
}

exports.getCurrentCycleInsight = async (req, res, next) => {
  try {
    const cycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: -1
    })

    const fallbackCycleLength = req.user?.cycleLength || 28
    const fallbackPeriodDays = req.user?.typicalPeriodDays || 5
    const lutealSpan = req.user?.lutealSpan || 14

    if (!cycles.length) {
      return res.json({
        success: true,
        hasCycles: false,
        insight: null,
        currentDay: 1,
        cycleLength: fallbackCycleLength,
        periodLength: fallbackPeriodDays,
        lutealSpan,
        currentPhase: null,
        predictedNextPeriod: null,
        nextPeriodInDays: null,
        daysLate: 0,
        isPeriodLate: false,
        ovulationDate: null,
        fertileWindow: null,
        confidence: 'low',
        regularityScore: null,
        variationDays: null
      })
    }

    const latest = cycles[0]
    const metrics = calculateRegularityMetrics(cycles, fallbackCycleLength)
    const avgCycleLength = metrics.avgCycleLength
    const predictedNextPeriod =
      latest.predictedNextPeriod || predictNextPeriod(latest.periodStart, avgCycleLength)
    const ovulationDate =
      latest.ovulationDate || calculateOvulationDate(predictedNextPeriod)
    const fertileWindow =
      latest.fertileWindow || getFertileWindow(ovulationDate)

    const today = new Date()
    const phase = getCyclePhase(
      latest.periodStart,
      predictedNextPeriod,
      ovulationDate,
      today
    )
    const rawDay = daysBetween(latest.periodStart, today) + 1
    const currentDay = Math.max(1, rawDay)
    const rawDaysUntilNext = daysBetween(today, predictedNextPeriod)
    const nextPeriodInDays = Math.max(0, rawDaysUntilNext)
    const daysLate = rawDaysUntilNext < 0 ? Math.abs(rawDaysUntilNext) : 0
    const isPeriodLate = daysLate > 0
    const confidence = getPredictionConfidence(cycles)

    res.json({
      success: true,
      hasCycles: true,
      currentDay,
      cycleLength: avgCycleLength,
      periodLength: latest.periodLength || fallbackPeriodDays,
      lutealSpan,
      currentPhase: phase,
      periodStart: latest.periodStart,
      predictedNextPeriod,
      nextPeriodInDays,
      daysLate,
      isPeriodLate,
      ovulationDate,
      fertileWindow,
      confidence,
      regularityScore: metrics.regularityScore,
      variationDays: metrics.variationDays
    })
  } catch (err) {
    next(err)
  }
}

exports.getCurrentCyclePhase = async (req, res, next) => {
  try {
    const cycles = await Cycle.find({ user: req.user._id }).sort({
      periodStart: -1
    })

    if (!cycles.length) {
      return res.json({ success: true, phase: null })
    }

    const latest = cycles[0]
    const avgCycleLength = calculateAverageCycleLength(
      calculateCycleLengths(cycles),
      req.user?.cycleLength || 28
    )
    const predictedNextPeriod =
      latest.predictedNextPeriod || predictNextPeriod(latest.periodStart, avgCycleLength)
    const ovulationDate =
      latest.ovulationDate || calculateOvulationDate(predictedNextPeriod)

    res.json({
      success: true,
      phase: getCyclePhase(latest.periodStart, predictedNextPeriod, ovulationDate, new Date())
    })
  } catch (err) {
    next(err)
  }
}