const pool = require('../config/db');

const createTables = async () => {
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      avatar VARCHAR(500) DEFAULT '',
      cover_image VARCHAR(500) DEFAULT '',
      bio TEXT DEFAULT '',
      department VARCHAR(100) DEFAULT '',
      year VARCHAR(20) DEFAULT '',
      role VARCHAR(20) DEFAULT 'student',
      points INTEGER DEFAULT 0,
      badges TEXT[] DEFAULT '{}',
      followers UUID[] DEFAULT '{}',
      following UUID[] DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS clubs (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(150) NOT NULL,
      description TEXT DEFAULT '',
      category VARCHAR(100) DEFAULT '',
      banner VARCHAR(500) DEFAULT '',
      logo VARCHAR(500) DEFAULT '',
      created_by UUID REFERENCES users(id) ON DELETE CASCADE,
      members UUID[] DEFAULT '{}',
      tags TEXT[] DEFAULT '{}',
      is_approved BOOLEAN DEFAULT false,
      rating DECIMAL(3,2) DEFAULT 0,
      review_count INTEGER DEFAULT 0,
      achievements TEXT[] DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS events (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      title VARCHAR(200) NOT NULL,
      description TEXT DEFAULT '',
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      poster VARCHAR(500) DEFAULT '',
      location VARCHAR(300) DEFAULT '',
      lat DECIMAL(10,8),
      lng DECIMAL(11,8),
      date TIMESTAMP NOT NULL,
      capacity INTEGER DEFAULT 100,
      registered_count INTEGER DEFAULT 0,
      registered_users UUID[] DEFAULT '{}',
      tags TEXT[] DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS posts (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      club_id UUID REFERENCES clubs(id) ON DELETE SET NULL,
      content TEXT NOT NULL,
      media TEXT[] DEFAULT '{}',
      tags TEXT[] DEFAULT '{}',
      likes UUID[] DEFAULT '{}',
      saved_by UUID[] DEFAULT '{}',
      is_announcement BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS comments (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      likes UUID[] DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS messages (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
      receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      is_read BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(50) NOT NULL,
      message TEXT NOT NULL,
      is_read BOOLEAN DEFAULT false,
      ref_id UUID,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS club_reviews (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER CHECK (rating >= 1 AND rating <= 5),
      review TEXT DEFAULT '',
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(club_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      event_id UUID REFERENCES events(id) ON DELETE CASCADE,
      title VARCHAR(200) NOT NULL,
      issued_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS polls (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      created_by UUID REFERENCES users(id),
      ends_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS club_roles (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      role VARCHAR(20) NOT NULL CHECK (role IN ('president', 'moderator', 'member')),
      assigned_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(club_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS join_requests (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      club_id UUID REFERENCES clubs(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      message TEXT DEFAULT '',
      status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(club_id, user_id)
    );
  `);
  console.log('✅ All tables created');
  process.exit(0);
};

createTables().catch((err) => { console.error(err); process.exit(1); });
