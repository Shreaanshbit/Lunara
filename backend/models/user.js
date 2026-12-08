const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true
    },
    password: {
      type: String,
      required: true,
      minlength: 6
    },
    preferredName: {
      type: String,
      trim: true
    },
    cycleLength: {
      type: Number,
      min: 21,
      max: 45,
      default: 28
    },
    typicalPeriodDays: {
      type: Number,
      min: 1,
      max: 12,
      default: 5
    },
    lutealSpan: {
      type: Number,
      min: 10,
      max: 16,
      default: 14
    },
    notificationsEnabled: {
      type: Boolean,
      default: true
    },
    biometricsActive: {
      type: Boolean,
      default: true
    },
    sleepHours: {
      type: String,
      default: '7h 15m'
    }
  },
  { timestamps: true }
)

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.comparePassword = async function (password) {
  return await bcrypt.compare(password, this.password)
}

module.exports = mongoose.model('User', userSchema)