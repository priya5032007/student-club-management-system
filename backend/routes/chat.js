const router = require('express').Router();
const { getMessages, getConversations, createPoll, votePoll } = require('../controllers/chatController');
const { auth } = require('../middleware/auth');

router.get('/messages', auth, getMessages);
router.get('/conversations', auth, getConversations);
router.post('/polls', auth, createPoll);
router.post('/polls/:id/vote', auth, votePoll);

module.exports = router;
