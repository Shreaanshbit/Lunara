const express = require('express')
const { chatWithLunara, getChatHistory } = require('../controllers/chatController')
const authMiddleware = require('../middlewares/authMiddleware')

const router = express.Router()

router.get('/', authMiddleware, getChatHistory)
router.post('/', authMiddleware, chatWithLunara)

module.exports = router