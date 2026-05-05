const pool = require('../config/db');
const { uploadToCloud } = require('../middleware/upload');

const getClubs = async (req, res) => {
  const { category, q } = req.query;
  try {
    let query = 'SELECT c.*,u.name as creator_name FROM clubs c JOIN users u ON c.created_by=u.id WHERE 1=1';
    const params = [];
    if (category) { params.push(category); query += ` AND c.category=$${params.length}`; }
    if (q) { params.push(`%${q}%`); query += ` AND (c.name ILIKE $${params.length} OR c.description ILIKE $${params.length})`; }
    query += ' ORDER BY array_length(c.members,1) DESC NULLS LAST';
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getClub = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT c.*,u.name as creator_name FROM clubs c JOIN users u ON c.created_by=u.id WHERE c.id=$1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Club not found' });
    const members = await pool.query('SELECT id,name,avatar,department FROM users WHERE id=ANY($1)', [rows[0].members]);
    const events = await pool.query('SELECT * FROM events WHERE club_id=$1 ORDER BY date DESC', [req.params.id]);
    const reviews = await pool.query(
      'SELECT r.*,u.name,u.avatar FROM club_reviews r JOIN users u ON r.user_id=u.id WHERE r.club_id=$1 ORDER BY r.created_at DESC',
      [req.params.id]
    );
    res.json({ ...rows[0], members: members.rows, events: events.rows, reviews: reviews.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createClub = async (req, res) => {
  const { name, description, category, tags } = req.body;
  try {
    let banner = '', logo = '';
    if (req.files?.banner) {
      try { banner = await uploadToCloud(req.files.banner[0].buffer, 'banners'); } catch {}
    }
    if (req.files?.logo) {
      try { logo = await uploadToCloud(req.files.logo[0].buffer, 'logos'); } catch {}
    }
    const { rows } = await pool.query(
      'INSERT INTO clubs(name,description,category,banner,logo,created_by,members,tags) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
      [name, description, category, banner, logo, req.user.id, [req.user.id], tags ? tags.split(',') : []]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const isClubManager = async (clubId, userId) => {
  const { rows } = await pool.query(
    "SELECT role FROM club_roles WHERE club_id=$1 AND user_id=$2 AND role IN ('president','moderator')",
    [clubId, userId]
  );
  return rows.length > 0 ? rows[0].role : null;
};

const joinClub = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  try {
    const { rows } = await pool.query('SELECT members FROM clubs WHERE id=$1', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Club not found' });
    const members = rows[0].members || [];
    const isMember = members.map(String).includes(String(userId));
    if (isMember) {
      await pool.query('UPDATE clubs SET members=array_remove(members,$1::uuid) WHERE id=$2', [userId, id]);
      await pool.query('DELETE FROM club_roles WHERE club_id=$1 AND user_id=$2', [id, userId]);
      return res.json({ joined: false });
    }
    await pool.query('UPDATE clubs SET members=array_append(members,$1::uuid) WHERE id=$2', [userId, id]);
    await pool.query('UPDATE users SET points=points+10 WHERE id=$1', [userId]);
    return res.json({ joined: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getMyRequest = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      'SELECT status FROM join_requests WHERE club_id=$1 AND user_id=$2 ORDER BY created_at DESC LIMIT 1',
      [id, req.user.id]
    );
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getJoinRequests = async (req, res) => {
  const { id } = req.params;
  try {
    const managerRole = await isClubManager(id, req.user.id);
    const club = await pool.query('SELECT created_by FROM clubs WHERE id=$1', [id]);
    if (!managerRole && club.rows[0]?.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }
    const { rows } = await pool.query(
      `SELECT jr.*,u.name,u.avatar,u.department,u.year
       FROM join_requests jr JOIN users u ON jr.user_id=u.id
       WHERE jr.club_id=$1 AND jr.status='pending' ORDER BY jr.created_at DESC`,
      [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const handleJoinRequest = async (req, res) => {
  const { id, requestId } = req.params;
  const { action } = req.body;
  try {
    const managerRole = await isClubManager(id, req.user.id);
    const club = await pool.query('SELECT created_by FROM clubs WHERE id=$1', [id]);
    if (!managerRole && club.rows[0]?.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }
    const { rows } = await pool.query('SELECT * FROM join_requests WHERE id=$1 AND club_id=$2', [requestId, id]);
    if (!rows.length) return res.status(404).json({ error: 'Request not found' });
    const status = action === 'approve' ? 'approved' : 'rejected';
    await pool.query('UPDATE join_requests SET status=$1 WHERE id=$2', [status, requestId]);
    if (action === 'approve') {
      await pool.query('UPDATE clubs SET members=array_append(members,$1::uuid) WHERE id=$2', [rows[0].user_id, id]);
      await pool.query(
        'INSERT INTO club_roles(club_id,user_id,role) VALUES($1,$2,$3) ON CONFLICT(club_id,user_id) DO UPDATE SET role=$3',
        [id, rows[0].user_id, 'member']
      );
      await pool.query('UPDATE users SET points=points+10 WHERE id=$1', [rows[0].user_id]);
      await pool.query(
        "INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,'club_join','Your join request was approved!',$2)",
        [rows[0].user_id, id]
      );
    } else {
      await pool.query(
        "INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,'club_join','Your join request was rejected.',$2)",
        [rows[0].user_id, id]
      );
    }
    res.json({ success: true, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const assignRole = async (req, res) => {
  const { id, userId } = req.params;
  const { role } = req.body;
  try {
    const club = await pool.query('SELECT created_by FROM clubs WHERE id=$1', [id]);
    const requesterRole = await isClubManager(id, req.user.id);
    const isPresident = requesterRole === 'president' || String(club.rows[0]?.created_by) === String(req.user.id);
    if (!isPresident && req.user.role !== 'admin') return res.status(403).json({ error: 'Only president can assign roles' });
    const { rows } = await pool.query('SELECT members FROM clubs WHERE id=$1', [id]);
    if (!rows[0]?.members?.map(String).includes(String(userId))) return res.status(400).json({ error: 'User is not a club member' });
    await pool.query(
      'INSERT INTO club_roles(club_id,user_id,role) VALUES($1,$2,$3) ON CONFLICT(club_id,user_id) DO UPDATE SET role=$3',
      [id, userId, role]
    );
    await pool.query(
      "INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,'club_role',$2,$3)",
      [userId, `You have been assigned as ${role} of the club!`, id]
    );
    res.json({ success: true, role });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getClubRoles = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT cr.*,u.name,u.avatar,u.department FROM club_roles cr JOIN users u ON cr.user_id=u.id WHERE cr.club_id=$1 ORDER BY cr.assigned_at',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const removeMember = async (req, res) => {
  const { id, userId } = req.params;
  try {
    const club = await pool.query('SELECT created_by FROM clubs WHERE id=$1', [id]);
    const requesterRole = await isClubManager(id, req.user.id);
    const isPresident = requesterRole === 'president' || String(club.rows[0]?.created_by) === String(req.user.id);
    if (!isPresident && req.user.role !== 'admin') return res.status(403).json({ error: 'Not authorized' });
    await pool.query('UPDATE clubs SET members=array_remove(members,$1::uuid) WHERE id=$2', [userId, id]);
    await pool.query('DELETE FROM club_roles WHERE club_id=$1 AND user_id=$2', [id, userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const reviewClub = async (req, res) => {
  const { rating, review } = req.body;
  try {
    await pool.query(
      'INSERT INTO club_reviews(club_id,user_id,rating,review) VALUES($1,$2,$3,$4) ON CONFLICT(club_id,user_id) DO UPDATE SET rating=$3,review=$4',
      [req.params.id, req.user.id, rating, review]
    );
    const avg = await pool.query('SELECT AVG(rating) as avg, COUNT(*) as cnt FROM club_reviews WHERE club_id=$1', [req.params.id]);
    await pool.query('UPDATE clubs SET rating=$1,review_count=$2 WHERE id=$3', [avg.rows[0].avg, avg.rows[0].cnt, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getTrendingClubs = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM clubs WHERE is_approved=true ORDER BY array_length(members,1) DESC NULLS LAST LIMIT 6'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getClubs, getClub, createClub, joinClub, reviewClub, getTrendingClubs, getJoinRequests, handleJoinRequest, assignRole, getClubRoles, removeMember, getMyRequest };
