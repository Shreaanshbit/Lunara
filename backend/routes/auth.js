const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const {
  signup,
  login,
  getMe,
  updateMe,
  purgeUserData
} = require('../controllers/authController')

const router = express.Router()

router.post('/signup', signup)
router.post('/login', login)
router.get('/me', authMiddleware, getMe)
router.put('/me', authMiddleware, updateMe)
router.delete('/me/data', authMiddleware, purgeUserData)

module.exports = router