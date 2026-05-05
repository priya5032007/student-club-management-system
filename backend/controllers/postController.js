const pool = require('../config/db');
const { uploadToCloud } = require('../middleware/upload');

const getFeed = async (req, res) => {
  const { tag } = req.query;
  try {
    let query = `SELECT p.*,u.name as user_name,u.avatar as user_avatar,c.name as club_name
      FROM posts p JOIN users u ON p.user_id=u.id LEFT JOIN clubs c ON p.club_id=c.id WHERE 1=1`;
    const params = [];
    if (tag) { params.push(tag); query += ` AND $${params.length}=ANY(p.tags)`; }
    query += ' ORDER BY p.created_at DESC LIMIT 30';
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createPost = async (req, res) => {
  const { content, club_id, tags, is_announcement } = req.body;
  try {
    let media = [];
    if (req.files?.length) {
      for (const file of req.files) {
        const url = await uploadToCloud(file.buffer, 'posts');
        media.push(url);
      }
    }
    const { rows } = await pool.query(
      'INSERT INTO posts(user_id,club_id,content,media,tags,is_announcement) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
      [req.user.id, (club_id && club_id.trim() !== '') ? club_id : null, content, media, tags ? tags.split(',') : [], is_announcement === 'true']
    );
    await pool.query('UPDATE users SET points=points+5 WHERE id=$1', [req.user.id]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const likePost = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  try {
    const { rows } = await pool.query('SELECT likes FROM posts WHERE id=$1', [id]);
    const liked = rows[0].likes.includes(userId);
    await pool.query(
      liked ? 'UPDATE posts SET likes=array_remove(likes,$1) WHERE id=$2' : 'UPDATE posts SET likes=array_append(likes,$1) WHERE id=$2',
      [userId, id]
    );
    res.json({ liked: !liked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const savePost = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  try {
    const { rows } = await pool.query('SELECT saved_by FROM posts WHERE id=$1', [id]);
    const saved = rows[0].saved_by.includes(userId);
    await pool.query(
      saved ? 'UPDATE posts SET saved_by=array_remove(saved_by,$1) WHERE id=$2' : 'UPDATE posts SET saved_by=array_append(saved_by,$1) WHERE id=$2',
      [userId, id]
    );
    res.json({ saved: !saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getComments = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT cm.*,u.name,u.avatar FROM comments cm JOIN users u ON cm.user_id=u.id WHERE cm.post_id=$1 ORDER BY cm.created_at ASC',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const addComment = async (req, res) => {
  const { content } = req.body;
  try {
    const { rows } = await pool.query(
      'INSERT INTO comments(post_id,user_id,content) VALUES($1,$2,$3) RETURNING *',
      [req.params.id, req.user.id, content]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getTrending = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*,u.name as user_name,u.avatar as user_avatar,array_length(p.likes,1) as like_count
       FROM posts p JOIN users u ON p.user_id=u.id ORDER BY like_count DESC NULLS LAST LIMIT 10`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getFeed, createPost, likePost, savePost, getComments, addComment, getTrending };
