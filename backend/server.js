require('dotenv').config()

const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')

const authRoutes = require('./routes/auth')
const moodRoutes=require('./routes/mood');
const cycleRoutes=require('./routes/cycle')
const chatRoutes=require('./routes/chat')
const insightRoutes=require('./routes/insights')
const symptomRoutes=require('./routes/symptoms');
const errorMiddleware = require('./middlewares/errorMiddleware')

const app = express()

const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET']
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key])
if (missingEnvVars.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnvVars.join(', ')}`)
  process.exit(1)
}

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.set('trust proxy', 1)
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true
  })
)
app.use(express.json())

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'Lunara backend running 🌙' })
})

app.use('/auth', authRoutes);
app.use('/mood',moodRoutes);
app.use('/cycles',cycleRoutes);
app.use('/chat',chatRoutes);
app.use('/insights',insightRoutes);
app.use('/symptoms',symptomRoutes);


app.use(errorMiddleware)

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected')
    app.listen(process.env.PORT || 5000, () => {
      console.log(`🚀 Server running on port ${process.env.PORT || 5000}`)
    })
  })
  .catch(err => {
    console.error('❌ MongoDB connection failed', err)
    process.exit(1)
  })