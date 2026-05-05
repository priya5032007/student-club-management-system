require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const pool = require('./config/db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL, methods: ['GET', 'POST'] } });

app.use(cors({ origin: '*', credentials: false }));
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/clubs', require('./routes/clubs'));
app.use('/api/events', require('./routes/events'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));

app.get('/api/search', async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json({ clubs: [], events: [], users: [] });
  try {
    const [clubs, events, users] = await Promise.all([
      pool.query('SELECT id,name,logo,category FROM clubs WHERE name ILIKE $1 AND is_approved=true LIMIT 5', [`%${q}%`]),
      pool.query('SELECT id,title,poster,date FROM events WHERE title ILIKE $1 LIMIT 5', [`%${q}%`]),
      pool.query('SELECT id,name,avatar,department FROM users WHERE name ILIKE $1 LIMIT 5', [`%${q}%`]),
    ]);
    res.json({ clubs: clubs.rows, events: events.rows, users: users.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const [u, c] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM users'),
      pool.query('SELECT COUNT(*) FROM clubs WHERE is_approved=true'),
    ]);
    res.json({ students: parseInt(u.rows[0].count), clubs: parseInt(c.rows[0].count) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const onlineUsers = new Map();

io.on('connection', (socket) => {
  socket.on('join', (userId) => {
    onlineUsers.set(userId, socket.id);
    io.emit('online_users', Array.from(onlineUsers.keys()));
  });

  socket.on('join_room', (roomId) => socket.join(roomId));

  socket.on('send_message', async (data) => {
    const { sender_id, receiver_id, club_id, content } = data;
    try {
      const { rows } = await pool.query(
        'INSERT INTO messages(sender_id,receiver_id,club_id,content) VALUES($1,$2,$3,$4) RETURNING *',
        [sender_id, receiver_id || null, club_id || null, content]
      );
      const room = club_id || [sender_id, receiver_id].sort().join('-');
      io.to(room).emit('new_message', rows[0]);
      if (receiver_id && onlineUsers.has(receiver_id)) {
        io.to(onlineUsers.get(receiver_id)).emit('notification', { type: 'message', message: 'New message received' });
      }
    } catch (err) {
      console.error(err);
    }
  });

  socket.on('typing', (data) => socket.to(data.room).emit('typing', data));
  socket.on('stop_typing', (data) => socket.to(data.room).emit('stop_typing', data));

  socket.on('disconnect', () => {
    for (const [userId, sid] of onlineUsers.entries()) {
      if (sid === socket.id) { onlineUsers.delete(userId); break; }
    }
    io.emit('online_users', Array.from(onlineUsers.keys()));
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
