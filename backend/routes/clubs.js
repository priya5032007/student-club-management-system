const router = require('express').Router();
const {
  getClubs, getClub, createClub, joinClub, reviewClub, getTrendingClubs,
  getJoinRequests, handleJoinRequest, assignRole, getClubRoles, removeMember, getMyRequest
} = require('../controllers/clubController');
const { auth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.get('/', getClubs);
router.get('/trending', getTrendingClubs);
router.get('/:id', getClub);
router.get('/:id/roles', auth, getClubRoles);
router.get('/:id/requests', auth, getJoinRequests);
router.get('/:id/my-request', auth, getMyRequest);
router.post('/', auth, upload.fields([{ name: 'banner', maxCount: 1 }, { name: 'logo', maxCount: 1 }]), createClub);
router.post('/:id/join', auth, joinClub);
router.post('/:id/review', auth, reviewClub);
router.post('/:id/requests/:requestId', auth, handleJoinRequest);   // body: { action: 'approve'|'reject' }
router.post('/:id/members/:userId/role', auth, assignRole);          // body: { role: 'president'|'moderator'|'member' }
router.delete('/:id/members/:userId', auth, removeMember);

module.exports = router;
