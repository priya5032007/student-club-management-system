const router = require('express').Router();
const { getProfile, updateProfile, followUser, getActivityFeed, getLeaderboard, searchUsers, getRecommendations } = require('../controllers/userController');
const { auth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.get('/search', auth, searchUsers);
router.get('/leaderboard', getLeaderboard);
router.get('/recommendations', auth, getRecommendations);
router.get('/feed', auth, getActivityFeed);
router.get('/:id', getProfile);
router.put('/me', auth, upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'cover', maxCount: 1 }]), updateProfile);
router.post('/:id/follow', auth, followUser);

module.exports = router;
