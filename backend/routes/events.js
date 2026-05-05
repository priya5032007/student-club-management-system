const router = require('express').Router();
const { getEvents, getEvent, createEvent, registerEvent } = require('../controllers/eventController');
const { auth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.get('/', getEvents);
router.get('/:id', getEvent);
router.post('/', auth, upload.single('poster'), createEvent);
router.post('/:id/register', auth, registerEvent);

module.exports = router;
