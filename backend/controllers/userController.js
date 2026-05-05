const pool = require('../config/db');
const { uploadToCloud } = require('../middleware/upload');

const getProfile = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id,name,email,avatar,cover_image,bio,department,year,role,points,badges,followers,following,created_at FROM users WHERE id=$1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    const clubs = await pool.query(
      'SELECT id,name,logo,category FROM clubs WHERE $1=ANY(members)', [req.params.id]
    );
    const certs = await pool.query(
      'SELECT c.*,e.title as event_title FROM certificates c JOIN events e ON c.event_id=e.id WHERE c.user_id=$1', [req.params.id]
    );
    res.json({ ...rows[0], clubs: clubs.rows, certificates: certs.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateProfile = async (req, res) => {
  const { name, bio, department, year } = req.body;
  try {
    let avatar = req.body.avatar;
    let cover_image = req.body.cover_image;
    if (req.files?.avatar) avatar = await uploadToCloud(req.files.avatar[0].buffer, 'avatars');
    if (req.files?.cover) cover_image = await uploadToCloud(req.files.cover[0].buffer, 'covers');
    const { rows } = await pool.query(
      'UPDATE users SET name=COALESCE($1,name),bio=COALESCE($2,bio),department=COALESCE($3,department),year=COALESCE($4,year),avatar=COALESCE($5,avatar),cover_image=COALESCE($6,cover_image) WHERE id=$7 RETURNING id,name,avatar,cover_image,bio,department,year',
      [name, bio, department, year, avatar, cover_image, req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const followUser = async (req, res) => {
  const { id } = req.params;
  const me = req.user.id;
  try {
    const { rows } = await pool.query('SELECT followers FROM users WHERE id=$1', [id]);
    const isFollowing = rows[0].followers.includes(me);
    if (isFollowing) {
      await pool.query('UPDATE users SET followers=array_remove(followers,$1) WHERE id=$2', [me, id]);
      await pool.query('UPDATE users SET following=array_remove(following,$1) WHERE id=$2', [id, me]);
    } else {
      await pool.query('UPDATE users SET followers=array_append(followers,$1) WHERE id=$2', [me, id]);
      await pool.query('UPDATE users SET following=array_append(following,$1) WHERE id=$2', [id, me]);
      await pool.query(
        'INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,$2,$3,$4)',
        [id, 'follow', `Someone started following you`, me]
      );
    }
    res.json({ following: !isFollowing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getActivityFeed = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*,u.name as user_name,u.avatar as user_avatar,c.name as club_name
       FROM posts p JOIN users u ON p.user_id=u.id LEFT JOIN clubs c ON p.club_id=c.id
       WHERE p.user_id=ANY(SELECT unnest(following) FROM users WHERE id=$1) OR p.user_id=$1
       ORDER BY p.created_at DESC LIMIT 20`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getLeaderboard = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id,name,avatar,department,points,badges FROM users ORDER BY points DESC LIMIT 20'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const searchUsers = async (req, res) => {
  const { q } = req.query;
  try {
    const { rows } = await pool.query(
      'SELECT id,name,avatar,department,year FROM users WHERE name ILIKE $1 OR department ILIKE $1 LIMIT 10',
      [`%${q}%`]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getRecommendations = async (req, res) => {
  try {
    const user = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
    const { rows } = await pool.query(
      `SELECT c.* FROM clubs c WHERE c.id NOT IN (
        SELECT unnest('{}'::uuid[])
      ) AND c.is_approved=true ORDER BY array_length(c.members,1) DESC NULLS LAST LIMIT 6`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getProfile, updateProfile, followUser, getActivityFeed, getLeaderboard, searchUsers, getRecommendations };
