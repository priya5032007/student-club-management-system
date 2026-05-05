const pool = require('../config/db');

const getMessages = async (req, res) => {
  const { with: withUser, club } = req.query;
  try {
    let rows;
    if (club) {
      ({ rows } = await pool.query(
        `SELECT m.*,u.name,u.avatar FROM messages m JOIN users u ON m.sender_id=u.id WHERE m.club_id=$1 ORDER BY m.created_at ASC`,
        [club]
      ));
    } else {
      ({ rows } = await pool.query(
        `SELECT m.*,u.name,u.avatar FROM messages m JOIN users u ON m.sender_id=u.id
         WHERE (m.sender_id=$1 AND m.receiver_id=$2) OR (m.sender_id=$2 AND m.receiver_id=$1)
         ORDER BY m.created_at ASC`,
        [req.user.id, withUser]
      ));
    }
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getConversations = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (LEAST(sender_id,receiver_id),GREATEST(sender_id,receiver_id))
        m.*,u.name,u.avatar FROM messages m
        JOIN users u ON u.id = CASE WHEN m.sender_id=$1 THEN m.receiver_id ELSE m.sender_id END
        WHERE m.sender_id=$1 OR m.receiver_id=$1
        ORDER BY LEAST(sender_id,receiver_id),GREATEST(sender_id,receiver_id),m.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createPoll = async (req, res) => {
  const { club_id, question, options, ends_at } = req.body;
  try {
    const { rows } = await pool.query(
      'INSERT INTO polls(club_id,question,options,created_by,ends_at) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [club_id, question, JSON.stringify(options.map(o => ({ text: o, votes: [] }))), req.user.id, ends_at]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const votePoll = async (req, res) => {
  const { option_index } = req.body;
  try {
    const { rows } = await pool.query('SELECT options FROM polls WHERE id=$1', [req.params.id]);
    const options = rows[0].options;
    options[option_index].votes.push(req.user.id);
    await pool.query('UPDATE polls SET options=$1 WHERE id=$2', [JSON.stringify(options), req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getMessages, getConversations, createPoll, votePoll };
