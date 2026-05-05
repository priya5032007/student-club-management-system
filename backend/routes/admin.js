const router = require('express').Router();
const { getStats, getPendingClubs, approveClub, deletePost, getUsers, updateUserRole, setupAdmin, getJoinRequests, handleJoinRequest } = require('../controllers/adminController');
const { adminAuth } = require('../middleware/auth');

router.post('/setup', setupAdmin);
router.get('/stats', adminAuth, getStats);
router.get('/clubs/pending', adminAuth, getPendingClubs);
router.put('/clubs/:id/approve', adminAuth, approveClub);
router.delete('/posts/:id', adminAuth, deletePost);
router.get('/users', adminAuth, getUsers);
router.put('/users/:id/role', adminAuth, updateUserRole);
router.get('/join-requests', adminAuth, getJoinRequests);
router.post('/join-requests/:id', adminAuth, handleJoinRequest);

module.exports = router;
