const MoodLog = require('../models/moodLog')

const clampScore = (val) => {
  if (val === undefined || val === null || val === '') return undefined
  const num = Number(val)
  if (!Number.isFinite(num)) return undefined
  return Math.min(10, Math.max(0, Math.round(num)))
}

exports.createMoodLog = async (req, res, next) => {
  try {
    const mood = req.body.primaryMood ?? req.body.mood
    if (!mood || typeof mood !== 'string' || !mood.trim()) {
      return res.status(400).json({ message: 'Mood is required' })
    }

    const log = await MoodLog.create({
      user: req.user._id,
      mood: mood.trim(),
      stressLevel: clampScore(req.body.stressLevel ?? req.body.stress ?? req.body.somaticTension),
      anxietyLevel: clampScore(req.body.anxietyLevel ?? req.body.anxiety),
      energyLevel: clampScore(req.body.energyLevel ?? req.body.energy),
      creativeInception: clampScore(req.body.creativeInception),
      somaticTension: clampScore(req.body.somaticTension),
      notes: typeof req.body.notes === 'string' ? req.body.notes.trim() : undefined
    })

    res.status(201).json({ success: true, log })
  } catch (err) {
    next(err)
  }
}

exports.getMoodLogs = async (req, res, next) => {
  try {
    const logs = await MoodLog.find({ user: req.user._id }).sort({ date: -1, createdAt: -1 })
    res.json({
      success: true,
      logs,
      latestLog: logs[0] || null
    })
  } catch (err) {
    next(err)
  }
}

exports.deleteMoodLog = async (req, res, next) => {
  try {
    await MoodLog.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    })
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
}