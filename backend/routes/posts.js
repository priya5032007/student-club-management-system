const router = require('express').Router();
const { getFeed, createPost, likePost, savePost, getComments, addComment, getTrending } = require('../controllers/postController');
const { auth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.get('/', getFeed);
router.get('/trending', getTrending);
router.get('/:id/comments', getComments);
router.post('/', auth, upload.array('media', 5), createPost);
router.post('/:id/like', auth, likePost);
router.post('/:id/save', auth, savePost);
router.post('/:id/comment', auth, addComment);

module.exports = router;
