// Builds a compact, server-side summary of the user's history for the chatbot.
// Pure functions: all cycle helpers are injected so this is easy to test.

const DAY_MS = 86400000
const PHASES = ['menstrual', 'follicular', 'ovulatory', 'luteal']
const CATEGORIES = ['physical', 'digestive', 'cervical', 'cognitive']

const round1 = n => Math.round(n * 10) / 10
const toNum = v => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const avg = values => {
  const nums = values.map(toNum).filter(v => v !== null)
  return nums.length ? round1(nums.reduce((a, b) => a + b, 0) / nums.length) : null
}
const countBy = (items, keyFn) =>
  items.reduce((acc, item) => {
    const key = keyFn(item)
    if (key) acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})
const top = (counts, n) =>
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }))
const effectiveDate = log => new Date(log.date || log.createdAt)
const dateOnly = d => new Date(d).toISOString().slice(0, 10)
const symptomNames = s =>
  s.name ? [s.name] : Array.isArray(s.symptoms) ? s.symptoms.filter(Boolean) : []

// Returns (date) => 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | null
exports.buildPhaseResolver = (cycles, avgCycleLength, helpers) => {
  const asc = [...cycles].sort((a, b) => new Date(a.periodStart) - new Date(b.periodStart))
  return date => {
    const d = new Date(date)
    let idx = -1
    for (let i = 0; i < asc.length; i++) if (new Date(asc[i].periodStart) <= d) idx = i
    if (idx === -1) return null

    const cycle = asc[idx]
    const next = asc[idx + 1]
    const nextStart =
      next?.periodStart ||
      cycle.predictedNextPeriod ||
      helpers.predictNextPeriod(cycle.periodStart, avgCycleLength)
    const span = helpers.daysBetween(cycle.periodStart, nextStart)
    // Too far past the end of the last known cycle: don't guess a phase.
    if (helpers.daysBetween(cycle.periodStart, d) > Math.max(span, avgCycleLength) + 14) return null

    const ovulation = next
      ? helpers.calculateOvulationDate(nextStart)
      : cycle.ovulationDate || helpers.calculateOvulationDate(nextStart)
    const phase = String(helpers.getCyclePhase(cycle.periodStart, nextStart, ovulation, d) || '').toLowerCase()
    return PHASES.includes(phase) ? phase : null
  }
}

exports.buildHealthSummary = ({
  cycles = [],        // newest first
  moods = [],
  symptoms = [],
  avgCycleLength = 28,
  currentPhase = 'unknown',
  currentCycleDay = null,
  windowDays = 90,
  now = new Date(),
  helpers
}) => {
  const since = new Date(now.getTime() - windowDays * DAY_MS)
  const inWindow = log => effectiveDate(log) >= since
  const m = moods.filter(inWindow)
  const s = symptoms.filter(inWindow)
  const phaseOf = exports.buildPhaseResolver(cycles, avgCycleLength, helpers)

  const lengths = helpers.calculateCycleLengths(cycles).filter(n => Number.isFinite(n)).slice(0, 12)

  const moodByPhase = {}
  const symByPhase = {}
  for (const phase of PHASES) {
    const pm = m.filter(x => phaseOf(effectiveDate(x)) === phase)
    if (pm.length) {
      moodByPhase[phase] = {
        count: pm.length,
        avgEnergy: avg(pm.map(x => x.energyLevel)),
        avgStress: avg(pm.map(x => x.stressLevel)),
        avgAnxiety: avg(pm.map(x => x.anxietyLevel)),
        topMoods: top(countBy(pm, x => x.mood), 3)
      }
    }
    const ps = s.filter(x => phaseOf(effectiveDate(x)) === phase)
    if (ps.length) {
      symByPhase[phase] = {
        count: ps.length,
        top: top(countBy(ps.flatMap(symptomNames), n => n), 4)
      }
    }
  }

  const sevByName = {}
  const sevByCategory = {}
  s.forEach(x =>
    symptomNames(x).forEach(n => {
      if (toNum(x.severity) !== null) (sevByName[n] = sevByName[n] || []).push(x.severity)
    })
  )
  s.forEach(x => {
    if (!CATEGORIES.includes(x.category) || toNum(x.severity) === null) return
    sevByCategory[x.category] = sevByCategory[x.category] || []
    sevByCategory[x.category].push(x.severity)
  })

  const categoryCounts = countBy(s, x => x.category)
  const byCategory = CATEGORIES.reduce((acc, category) => {
    if (!categoryCounts[category]) return acc
    acc[category] = {
      count: categoryCounts[category],
      avgSeverity: avg(sevByCategory[category] || [])
    }
    return acc
  }, {})

  return {
    windowDays,
    asOf: dateOnly(now),
    cycles: {
      loggedCount: cycles.length,
      recentLengthsDays: lengths,
      averageLengthDays: avgCycleLength,
      minLengthDays: lengths.length ? Math.min(...lengths) : null,
      maxLengthDays: lengths.length ? Math.max(...lengths) : null,
      currentDay: currentCycleDay,
      currentPhase,
      dayExceedsAverageLength: currentCycleDay ? currentCycleDay > avgCycleLength + 14 : false,
      limitedData: lengths.length < 2
    },
    moods: {
      count: m.length,
      byMood: top(countBy(m, x => x.mood), 6),
      avgEnergy: avg(m.map(x => x.energyLevel)),
      avgStress: avg(m.map(x => x.stressLevel)),
      avgAnxiety: avg(m.map(x => x.anxietyLevel)),
      byPhase: moodByPhase
    },
    symptoms: {
      count: s.length,
      top: top(countBy(s.flatMap(symptomNames), n => n), 8).map(t => ({
        ...t,
        avgSeverity: avg(sevByName[t.name] || [])
      })),
      byCategory,
      byPhase: symByPhase,
      recent: [...s]
        .sort((a, b) => effectiveDate(b) - effectiveDate(a))
        .slice(0, 5)
        .map(x => ({
          date: dateOnly(effectiveDate(x)),
          names: symptomNames(x),
          category: CATEGORIES.includes(x.category) ? x.category : null,
          severity: toNum(x.severity)
        }))
    }
  }
}