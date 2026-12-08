const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const {
  addCycle,
  getCycles,
  deleteCycle,
  getCurrentCycleInsight,
  getCurrentCyclePhase
} = require('../controllers/cycleController')

const router = express.Router()

router.use(authMiddleware)

router.post('/', addCycle)
router.get('/', getCycles)
router.delete('/:id', deleteCycle)
router.get('/phase/current', getCurrentCyclePhase)
router.get('/insight/current', getCurrentCycleInsight)

module.exports = router