const pool = require('../config/db');

const getStats = async (req, res) => {
  try {
    const users = await pool.query('SELECT COUNT(*) FROM users');
    const clubs = await pool.query('SELECT COUNT(*) FROM clubs');
    const events = await pool.query('SELECT COUNT(*) FROM events');
    const posts = await pool.query('SELECT COUNT(*) FROM posts');
    res.json({
      users: parseInt(users.rows[0].count),
      clubs: parseInt(clubs.rows[0].count),
      events: parseInt(events.rows[0].count),
      posts: parseInt(posts.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getPendingClubs = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT c.*,u.name as creator_name FROM clubs c JOIN users u ON c.created_by=u.id WHERE c.is_approved=false');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const approveClub = async (req, res) => {
  try {
    await pool.query('UPDATE clubs SET is_approved=true WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const deletePost = async (req, res) => {
  try {
    await pool.query('DELETE FROM posts WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getUsers = async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id,name,email,role,department,year,points,created_at FROM users ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateUserRole = async (req, res) => {
  try {
    await pool.query('UPDATE users SET role=$1 WHERE id=$2', [req.body.role, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const setupAdmin = async (req, res) => {
  const bcrypt = require('bcryptjs');
  const jwt = require('jsonwebtoken');
  const { email, password, name } = req.body;
  try {
    const existing = await pool.query("SELECT id FROM users WHERE role='admin'");
    if (existing.rows.length) return res.status(403).json({ error: 'Admin already exists. Use login instead.' });
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      "INSERT INTO users(name,email,password,role) VALUES($1,$2,$3,'admin') ON CONFLICT(email) DO UPDATE SET role='admin', password=$3 RETURNING id,name,email,role,avatar,department,year,points,badges",
      [name || 'Admin', email, hash]
    );
    const token = jwt.sign({ id: rows[0].id, role: rows[0].role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ user: rows[0], token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getJoinRequests = async (req, res) => {
  try {
    // Return empty array if join_requests table doesn't exist yet
    const tableExists = await pool.query(
      "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name='join_requests')"
    );
    if (!tableExists.rows[0].exists) return res.json([]);
    const { rows } = await pool.query(
      `SELECT jr.*,u.name as user_name,u.avatar,u.department,u.year,c.name as club_name
       FROM join_requests jr
       JOIN users u ON jr.user_id=u.id
       JOIN clubs c ON jr.club_id=c.id
       WHERE jr.status='pending' ORDER BY jr.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const handleJoinRequest = async (req, res) => {
  const { action } = req.body;
  try {
    const tableExists = await pool.query(
      "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name='join_requests')"
    );
    if (!tableExists.rows[0].exists) return res.status(404).json({ error: 'Table not found' });
    const { rows } = await pool.query('SELECT * FROM join_requests WHERE id=$1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Request not found' });
    const r = rows[0];
    const status = action === 'approve' ? 'approved' : 'rejected';
    await pool.query('UPDATE join_requests SET status=$1 WHERE id=$2', [status, r.id]);
    if (action === 'approve') {
      await pool.query('UPDATE clubs SET members=array_append(members,$1::uuid) WHERE id=$2', [r.user_id, r.club_id]);
      await pool.query('UPDATE users SET points=points+10 WHERE id=$1', [r.user_id]);
      await pool.query(
        "INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,'club_join','Your club join request was approved!',$2)",
        [r.user_id, r.club_id]
      );
    } else {
      await pool.query(
        "INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,'club_join','Your club join request was rejected.',$2)",
        [r.user_id, r.club_id]
      );
    }
    res.json({ success: true, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getStats, getPendingClubs, approveClub, deletePost, getUsers, updateUserRole, setupAdmin, getJoinRequests, handleJoinRequest };
