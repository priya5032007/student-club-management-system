const pool = require('../config/db');
const { uploadToCloud } = require('../middleware/upload');

const getEvents = async (req, res) => {
  const { q, club_id } = req.query;
  try {
    let query = `SELECT e.*,c.name as club_name,c.logo as club_logo FROM events e LEFT JOIN clubs c ON e.club_id=c.id WHERE 1=1`;
    const params = [];
    if (q) { params.push(`%${q}%`); query += ` AND (e.title ILIKE $${params.length} OR e.description ILIKE $${params.length})`; }
    if (club_id) { params.push(club_id); query += ` AND e.club_id=$${params.length}`; }
    query += ' ORDER BY e.date ASC';
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getEvent = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT e.*,c.name as club_name,c.logo as club_logo FROM events e LEFT JOIN clubs c ON e.club_id=c.id WHERE e.id=$1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Event not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createEvent = async (req, res) => {
  const { title, description, club_id, location, lat, lng, date, capacity, tags } = req.body;
  try {
    let poster = '';
    if (req.file) poster = await uploadToCloud(req.file.buffer, 'events');
    const cleanClubId = club_id && club_id.trim() !== '' ? club_id : null;
    const cleanLat = lat && lat !== '' ? lat : null;
    const cleanLng = lng && lng !== '' ? lng : null;
    const { rows } = await pool.query(
      'INSERT INTO events(title,description,club_id,poster,location,lat,lng,date,capacity,tags) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
      [title, description, cleanClubId, poster, location, cleanLat, cleanLng, date, capacity, tags ? tags.split(',') : []]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const registerEvent = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  try {
    const { rows } = await pool.query('SELECT * FROM events WHERE id=$1', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Event not found' });
    const isRegistered = rows[0].registered_users.includes(userId);
    if (isRegistered) return res.status(400).json({ error: 'Already registered' });
    if (rows[0].registered_count >= rows[0].capacity) return res.status(400).json({ error: 'Event is full' });
    await pool.query(
      'UPDATE events SET registered_users=array_append(registered_users,$1),registered_count=registered_count+1 WHERE id=$2',
      [userId, id]
    );
    await pool.query('UPDATE users SET points=points+20 WHERE id=$1', [userId]);
    await pool.query(
      'INSERT INTO notifications(user_id,type,message,ref_id) VALUES($1,$2,$3,$4)',
      [userId, 'event', `You registered for ${rows[0].title}`, id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getEvents, getEvent, createEvent, registerEvent };
