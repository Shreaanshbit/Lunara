const autocannon = require('autocannon')
const bcrypt = require('../backend/node_modules/bcryptjs')
const crypto = require('node:crypto')
const mongoose = require('../backend/node_modules/mongoose')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')

const User = require('../backend/models/user')
const Cycle = require('../backend/models/Cycle')
const MoodLog = require('../backend/models/moodLog')
const SymptomLog = require('../backend/models/SymptomLog')

const API_DURATION_SECONDS = 30
const CONNECTION_LEVELS = [10, 50]
const LOGS_PER_USER_PER_TYPE = 100
const CYCLES_PER_USER = 10
const PASSWORD = 'LunaraLocalPerfOnly2026!'
const DAY_MS = 24 * 60 * 60 * 1000

const databaseName = `lunara_perf_local_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
const mongoUri = `mongodb://127.0.0.1:27017/${databaseName}?directConnection=true`
const jwtSecret = crypto.randomBytes(48).toString('hex')
const backendDirectory = path.resolve(__dirname, '..', 'backend')
const baseUrlPromise = getFreePort().then((port) => `http://127.0.0.1:${port}`)

let serverProcess
let databaseCreated = false

const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function getFreePort() {
  const net = require('node:net')
  const server = net.createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  return port
}

function machineSpecs() {
  return {
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    cpu: os.cpus()[0]?.model || 'unavailable',
    logicalCores: os.cpus().length,
    totalMemoryGiB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
    freeMemoryAtStartGiB: Number((os.freemem() / 1024 ** 3).toFixed(2)),
    node: process.version
  }
}

function getPlanStages(plan, found = new Set()) {
  if (!plan || typeof plan !== 'object') return [...found]
  if (typeof plan.stage === 'string') found.add(plan.stage)
  for (const value of Object.values(plan)) {
    if (Array.isArray(value)) {
      value.forEach((item) => getPlanStages(item, found))
    } else if (value && typeof value === 'object') {
      getPlanStages(value, found)
    }
  }
  return [...found]
}

async function explain(collection, filter, sort) {
  const cursor = collection.find(filter)
  if (sort) cursor.sort(sort)
  const result = await cursor.explain('executionStats')
  return {
    stages: getPlanStages(result.queryPlanner.winningPlan).join(' → '),
    executionTimeMillis: result.executionStats.executionTimeMillis,
    totalDocsExamined: result.executionStats.totalDocsExamined,
    totalKeysExamined: result.executionStats.totalKeysExamined
  }
}

async function seedDatabase() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
  assert(mongoose.connection.name === databaseName, 'Mongoose connected to an unexpected database')
  const initialCollections = await mongoose.connection.db
    .listCollections({}, { nameOnly: true })
    .toArray()
  assert(initialCollections.length === 0, 'The newly named test database was not empty')
  databaseCreated = true

  const serverInfo = await mongoose.connection.db.admin().command({ buildInfo: 1 })
  const passwordHash = await bcrypt.hash(PASSWORD, 10)
  const users = Array.from({ length: 100 }, (_, index) => {
    const suffix = String(index).padStart(3, '0')
    return {
      name: `Perf User ${suffix}`,
      preferredName: `Perf${suffix}`,
      email: `perf-user-${suffix}@example.test`,
      password: passwordHash,
      cycleLength: 28,
      typicalPeriodDays: 5,
      lutealSpan: 14,
      sleepHours: '7h'
    }
  })
  const insertedUsers = await User.insertMany(users)

  const now = Date.now()
  const cycles = []
  const moods = []
  const symptoms = []

  insertedUsers.forEach((user, userIndex) => {
    const cycleCount = userIndex === 1 ? 1 : CYCLES_PER_USER
    for (let cycleIndex = 0; cycleIndex < cycleCount; cycleIndex += 1) {
      const start = new Date(now - cycleIndex * 28 * DAY_MS)
      const end = new Date(start.getTime() + 4 * DAY_MS)
      const predicted = new Date(start.getTime() + 28 * DAY_MS)
      const ovulation = new Date(start.getTime() + 14 * DAY_MS)
      cycles.push({
        user: user._id,
        periodStart: start,
        periodEnd: end,
        periodLength: 5,
        flowIntensity: 'Medium',
        cycleLength: 28,
        predictedNextPeriod: predicted,
        phase: 'luteal',
        ovulationDate: ovulation,
        fertileWindow: {
          start: new Date(ovulation.getTime() - 3 * DAY_MS),
          end: new Date(ovulation.getTime() + 1 * DAY_MS)
        }
      })
    }

    for (let logIndex = 0; logIndex < LOGS_PER_USER_PER_TYPE; logIndex += 1) {
      const date = new Date(now - ((logIndex + userIndex * 3) % 180) * DAY_MS)
      const timestamp = new Date(date.getTime() + (logIndex % 24) * 60 * 60 * 1000)
      moods.push({
        user: user._id,
        mood: `PerfMood${String(userIndex).padStart(3, '0')}`,
        stressLevel: 1 + (logIndex % 10),
        anxietyLevel: 1 + ((logIndex + 2) % 10),
        energyLevel: 1 + ((logIndex + 4) % 10),
        date,
        createdAt: timestamp,
        updatedAt: timestamp
      })
      symptoms.push({
        user: user._id,
        name: `PerfSymptom${String(userIndex).padStart(3, '0')}`,
        category: ['physical', 'digestive', 'cervical', 'cognitive'][logIndex % 4],
        severity: 1 + (logIndex % 10),
        source: 'manual',
        createdAt: timestamp,
        updatedAt: timestamp
      })
    }
  })

  await Cycle.insertMany(cycles, { ordered: true })
  await MoodLog.insertMany(moods, { ordered: true })
  await SymptomLog.insertMany(symptoms, { ordered: true })

  const actual = {
    database: mongoose.connection.name,
    mongoVersion: serverInfo.version,
    users: await User.countDocuments(),
    cycles: await Cycle.countDocuments(),
    moods: await MoodLog.countDocuments(),
    symptoms: await SymptomLog.countDocuments()
  }
  actual.totalLogs = actual.cycles + actual.moods + actual.symptoms
  assert(actual.users === 100, `Expected 100 users, found ${actual.users}`)
  assert(actual.totalLogs >= 10000, `Expected at least 10,000 logs, found ${actual.totalLogs}`)
  return actual
}

async function startBackend(port) {
  const childEnv = {
    ...process.env,
    MONGO_URI: mongoUri,
    JWT_SECRET: jwtSecret,
    PORT: String(port),
    GEMINI_API_KEY: ''
  }
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: backendDirectory,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe']
  })

  let serverOutput = ''
  serverProcess.stdout.on('data', (chunk) => { serverOutput += chunk.toString() })
  serverProcess.stderr.on('data', (chunk) => { serverOutput += chunk.toString() })
  serverProcess.once('exit', (code) => {
    if (code !== null) serverOutput += `\n[server exited with code ${code}]`
  })

  const baseUrl = `http://127.0.0.1:${port}`
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Local backend exited before readiness: ${serverOutput}`)
    }
    try {
      const response = await fetch(`${baseUrl}/health`)
      if (response.ok) return baseUrl
    } catch {
      // The server may still be starting.
    }
    await delay(250)
  }
  throw new Error(`Timed out waiting for isolated local backend: ${serverOutput}`)
}

async function login(baseUrl, userIndex) {
  const email = `perf-user-${String(userIndex).padStart(3, '0')}@example.test`
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD })
  })
  const body = await response.json()
  assert(response.status === 200 && body.token, `Dummy user ${userIndex} login failed (${response.status})`)
  return body.token
}

async function getApiResults(baseUrl, tokenA) {
  const endpoints = [
    { name: 'POST /auth/login', method: 'POST', path: '/auth/login', body: JSON.stringify({ email: 'perf-user-000@example.test', password: PASSWORD }), headers: { 'content-type': 'application/json' } },
    { name: 'GET /cycles', method: 'GET', path: '/cycles' },
    { name: 'GET /mood', method: 'GET', path: '/mood' },
    { name: 'GET /symptoms', method: 'GET', path: '/symptoms' },
    { name: 'GET /insights/cycle', method: 'GET', path: '/insights/cycle' }
  ]
  const results = []
  for (const connections of CONNECTION_LEVELS) {
    for (const endpoint of endpoints) {
      const headers = {
        ...(endpoint.headers || {}),
        ...(endpoint.method === 'GET' ? { authorization: `Bearer ${tokenA}` } : {})
      }
      const stats = await new Promise((resolve, reject) => {
        autocannon({
          url: `${baseUrl}${endpoint.path}`,
          connections,
          duration: API_DURATION_SECONDS,
          method: endpoint.method,
          headers,
          body: endpoint.body,
          title: `${endpoint.name} (${connections} connections)`
        }, (error, result) => error ? reject(error) : resolve(result))
      })
      const total = stats.requests.total
      const failures = stats.errors + stats.timeouts + stats.non2xx
      results.push({
        endpoint: endpoint.name,
        connections,
        durationSeconds: API_DURATION_SECONDS,
        averageLatencyMs: stats.latency.average,
        p97_5LatencyMs: stats.latency.p97_5,
        requestsPerSecond: stats.requests.average,
        errorRatePercent: total ? Number((failures * 100 / total).toFixed(4)) : null,
        errors: stats.errors,
        timeouts: stats.timeouts,
        non2xx: stats.non2xx,
        totalRequests: total
      })
      console.log(`Completed ${endpoint.name} at ${connections} connections`)
    }
  }
  return results
}

async function runSecurityChecks(baseUrl) {
  const userAToken = await login(baseUrl, 0)
  const userBToken = await login(baseUrl, 1)
  const userAId = String(insertedUserIds[0])
  const userBId = String(insertedUserIds[1])
  const expiredToken = require('../backend/node_modules/jsonwebtoken').sign(
    { id: userAId, exp: Math.floor(Date.now() / 1000) - 60 },
    jwtSecret
  )

  const authResults = []
  for (const [label, authorization] of [
    ['missing token', null],
    ['invalid token', 'Bearer invalid-token-value'],
    ['expired token', `Bearer ${expiredToken}`]
  ]) {
    const response = await fetch(`${baseUrl}/cycles`, {
      headers: authorization ? { authorization } : {}
    })
    authResults.push({ test: label, passed: response.status === 401, status: response.status })
  }

  const tenantResults = []
  for (const [pathName, listKey] of [
    ['/cycles', 'cycles'],
    ['/mood', 'logs'],
    ['/symptoms', 'logs']
  ]) {
    const response = await fetch(`${baseUrl}${pathName}`, {
      headers: { authorization: `Bearer ${userBToken}` }
    })
    const body = await response.json()
    const documents = body[listKey] || []
    const onlyUserB = response.ok && documents.length > 0 &&
      documents.every((record) => String(record.user) === userBId)
    tenantResults.push({
      test: `${pathName} returns only user B data`,
      passed: onlyUserB,
      status: response.status,
      records: documents.length
    })
  }

  const insightsResponse = await fetch(`${baseUrl}/insights/cycle`, {
    headers: { authorization: `Bearer ${userBToken}` }
  })
  const insight = await insightsResponse.json()
  tenantResults.push({
    test: 'insights are scoped to user B',
    passed: insightsResponse.ok && insight.cyclesAnalyzed === 1 && insight.totalCheckIns === 200,
    status: insightsResponse.status,
    cyclesAnalyzed: insight.cyclesAnalyzed,
    totalCheckIns: insight.totalCheckIns
  })

  const userBCycle = await Cycle.findOne({ user: userBId }).lean()
  const crossDeleteResponse = await fetch(`${baseUrl}/cycles/${userBCycle._id}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${userAToken}` }
  })
  const remainsOwnedByB = await Cycle.exists({ _id: userBCycle._id, user: userBId })
  tenantResults.push({
    test: 'user A cannot delete user B cycle',
    passed: crossDeleteResponse.ok && Boolean(remainsOwnedByB),
    status: crossDeleteResponse.status,
    targetStillExists: Boolean(remainsOwnedByB)
  })

  return {
    tokenRejection: {
      passed: authResults.filter((item) => item.passed).length,
      total: authResults.length,
      checks: authResults
    },
    tenantIsolation: {
      passed: tenantResults.filter((item) => item.passed).length,
      total: tenantResults.length,
      checks: tenantResults
    }
  }
}

let insertedUserIds = []

async function run() {
  const machine = machineSpecs()
  const port = Number(new URL(await baseUrlPromise).port)
  const seed = await seedDatabase()
  insertedUserIds = (await User.find({}, { _id: 1 }).sort({ email: 1 }).lean()).map((user) => user._id)
  assert(insertedUserIds.length === 100, 'Unable to confirm all seeded test users')

  const queryDefinitions = [
    { name: 'cycles list', collection: Cycle.collection, filter: { user: insertedUserIds[0] }, sort: { periodStart: -1 } },
    { name: 'mood list', collection: MoodLog.collection, filter: { user: insertedUserIds[0] }, sort: { date: -1, createdAt: -1 } },
    { name: 'symptom list', collection: SymptomLog.collection, filter: { user: insertedUserIds[0] }, sort: { createdAt: -1 } },
    { name: 'insights mood scan', collection: MoodLog.collection, filter: { user: insertedUserIds[0] } },
    { name: 'insights symptom scan', collection: SymptomLog.collection, filter: { user: insertedUserIds[0] } }
  ]
  const explainBefore = []
  for (const query of queryDefinitions) {
    explainBefore.push({
      query: query.name,
      ...await explain(query.collection, query.filter, query.sort)
    })
  }

  await Cycle.collection.createIndex({ user: 1, periodStart: -1 }, { name: 'perf_user_periodStart' })
  await MoodLog.collection.createIndex({ user: 1, date: -1, createdAt: -1 }, { name: 'perf_user_date_createdAt' })
  await SymptomLog.collection.createIndex({ user: 1, createdAt: -1 }, { name: 'perf_user_createdAt' })

  const explainAfter = []
  for (const query of queryDefinitions) {
    explainAfter.push({
      query: query.name,
      ...await explain(query.collection, query.filter, query.sort)
    })
  }

  const baseUrl = await startBackend(port)
  const tokenA = await login(baseUrl, 0)
  const apiResults = await getApiResults(baseUrl, tokenA)
  const security = await runSecurityChecks(baseUrl)
  const failures = apiResults.filter((result) =>
    result.errors || result.timeouts || result.non2xx
  )

  return {
    label: 'Local test results only; not production performance',
    database: {
      name: databaseName,
      host: '127.0.0.1',
      mongoVersion: seed.mongoVersion,
      usersSeeded: seed.users,
      cyclesSeeded: seed.cycles,
      moodLogsSeeded: seed.moods,
      symptomLogsSeeded: seed.symptoms,
      totalLogsSeeded: seed.totalLogs,
      droppedAfterTests: true
    },
    machine,
    settings: {
      durationSecondsPerRun: API_DURATION_SECONDS,
      concurrentConnections: CONNECTION_LEVELS,
      autocannonVersion: require('autocannon/package.json').version,
      endpoints: ['POST /auth/login', 'GET /cycles', 'GET /mood', 'GET /symptoms', 'GET /insights/cycle'],
      externalApiEndpointsTested: false
    },
    apiResults,
    explains: queryDefinitions.map((query, index) => ({
      query: query.name,
      before: explainBefore[index],
      after: explainAfter[index]
    })),
    indexesAddedToTestDatabaseOnly: [
      { collection: Cycle.collection.collectionName, keys: { user: 1, periodStart: -1 } },
      { collection: MoodLog.collection.collectionName, keys: { user: 1, date: -1, createdAt: -1 } },
      { collection: SymptomLog.collection.collectionName, keys: { user: 1, createdAt: -1 } }
    ],
    security,
    failures
  }
}

async function cleanup() {
  if (serverProcess && serverProcess.exitCode === null) {
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 5000)
      serverProcess.once('exit', () => {
        clearTimeout(timeout)
        resolve()
      })
      serverProcess.kill('SIGTERM')
    })
  }

  if (mongoose.connection.readyState === 1) {
    if (databaseCreated) {
      assert(mongoose.connection.name === databaseName, 'Refusing to drop an unexpected database')
      await mongoose.connection.dropDatabase()
    }
    await mongoose.disconnect()
  }
}

run()
  .then((report) => {
    console.log('\nPERFORMANCE_REPORT_JSON')
    console.log(JSON.stringify(report, null, 2))
  })
  .catch((error) => {
    console.error(`Performance run failed: ${error.stack || error.message}`)
    process.exitCode = 1
  })
  .finally(() => cleanup().catch((error) => {
    console.error(`Cleanup failed: ${error.message}`)
    process.exitCode = 1
  }))
