const jwt = require('jsonwebtoken')
const User = require('../models/user')
const Cycle = require('../models/Cycle')
const MoodLog = require('../models/moodLog')
const SymptomLog = require('../models/SymptomLog')
const ChatSession = require('../models/ChatSession')

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

const formatUser = (user) => {
  const preferred =
    (user.preferredName && user.preferredName.trim()) ||
    (user.name && user.name.trim().split(/\s+/)[0]) ||
    'Friend'

  return {
    id: user._id.toString(),
    name: user.name,
    preferredName: preferred,
    email: user.email,
    cycleLength: user.cycleLength ?? 28,
    typicalPeriodDays: user.typicalPeriodDays ?? 5,
    lutealSpan: user.lutealSpan ?? 14,
    notificationsEnabled: user.notificationsEnabled ?? true,
    biometricsActive: user.biometricsActive ?? true,
    sleepHours: user.sleepHours ?? '7h 15m'
  }
}

exports.signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({ message: 'All fields are required' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const existingUser = await User.findOne({ email: normalizedEmail })
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' })
    }

    const trimmedName = name.trim()
    const user = await User.create({
      name: trimmedName,
      preferredName: trimmedName.split(/\s+/)[0],
      email: normalizedEmail,
      password
    })

    res.status(201).json({
      success: true,
      token: generateToken(user._id),
      user: formatUser(user)
    })
  } catch (err) {
    next(err)
  }
}

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'All fields are required' })
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() })
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    res.json({
      success: true,
      token: generateToken(user._id),
      user: formatUser(user)
    })
  } catch (err) {
    next(err)
  }
}

exports.getMe = async (req, res, next) => {
  try {
    res.json({
      success: true,
      user: formatUser(req.user)
    })
  } catch (err) {
    next(err)
  }
}

exports.updateMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const {
      name,
      preferredName,
      email,
      cycleLength,
      typicalPeriodDays,
      lutealSpan,
      notificationsEnabled,
      biometricsActive,
      sleepHours
    } = req.body

    if (typeof preferredName === 'string' && preferredName.trim()) {
      user.preferredName = preferredName.trim()
      if (!name) {
        user.name = preferredName.trim()
      }
    }

    if (typeof name === 'string' && name.trim()) {
      user.name = name.trim()
    }

    if (typeof email === 'string' && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase()
      if (normalizedEmail !== user.email) {
        const existing = await User.findOne({ email: normalizedEmail })
        if (existing) {
          return res.status(400).json({ message: 'Email is already in use' })
        }
        user.email = normalizedEmail
      }
    }

    if (cycleLength !== undefined) {
      const parsed = Number(cycleLength)
      if (!Number.isFinite(parsed) || parsed < 21 || parsed > 45) {
        return res.status(400).json({ message: 'Cycle length must be between 21 and 45 days' })
      }
      user.cycleLength = Math.round(parsed)
    }

    if (typicalPeriodDays !== undefined) {
      const parsed = Number(typicalPeriodDays)
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 12) {
        return res.status(400).json({ message: 'Typical period duration must be between 1 and 12 days' })
      }
      user.typicalPeriodDays = Math.round(parsed)
    }

    if (lutealSpan !== undefined) {
      const parsed = Number(lutealSpan)
      if (!Number.isFinite(parsed) || parsed < 10 || parsed > 16) {
        return res.status(400).json({ message: 'Luteal span must be between 10 and 16 days' })
      }
      user.lutealSpan = Math.round(parsed)
    }

    if (typeof notificationsEnabled === 'boolean') {
      user.notificationsEnabled = notificationsEnabled
    }

    if (typeof biometricsActive === 'boolean') {
      user.biometricsActive = biometricsActive
    }

    if (typeof sleepHours === 'string' && sleepHours.trim()) {
      user.sleepHours = sleepHours.trim()
    }

    await user.save()

    res.json({
      success: true,
      user: formatUser(user)
    })
  } catch (err) {
    next(err)
  }
}

exports.purgeUserData = async (req, res, next) => {
  try {
    await Promise.all([
      Cycle.deleteMany({ user: req.user._id }),
      MoodLog.deleteMany({ user: req.user._id }),
      SymptomLog.deleteMany({ user: req.user._id }),
      ChatSession.deleteMany({ user: req.user._id })
    ])

    res.json({
      success: true,
      message: 'All biological cycle, mood, symptom, and chat records have been permanently purged.'
    })
  } catch (err) {
    next(err)
  }
}