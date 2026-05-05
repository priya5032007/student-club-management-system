# CampusConnect 🎓

A full-stack campus social network built with Node.js, PostgreSQL, and React.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### 1. Database Setup
```sql
CREATE DATABASE campusconnect;
```

### 2. Backend Setup
```bash
cd backend
# Edit .env with your PostgreSQL credentials
npm install
npm run migrate      # Creates all tables
npm run dev          # Starts on port 5000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm start            # Starts on port 3000
```

### 4. Create Admin User
After registering, run this SQL:
```sql
UPDATE users SET role='admin' WHERE email='your@email.com';
```

## 🌐 Features
- 🏠 Beautiful landing page with animations
- 👤 Social media-style user profiles
- 📰 Activity feed (like/comment/share/save)
- 🏢 Club pages with reviews & ratings
- 📅 Event platform with countdown timers
- 💬 Real-time chat with Socket.io
- 🔔 Smart notifications
- 🏆 Leaderboard & reputation system
- 📊 Admin control panel
- 🔍 Global search
- 🌙 Dark/Light mode
- 📱 Fully responsive

## 🛠 Tech Stack
- **Backend**: Node.js, Express, PostgreSQL, Socket.io, JWT, Cloudinary
- **Frontend**: React, Tailwind CSS, Framer Motion, Socket.io-client

## 📁 Project Structure
```
campusconnect/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── db/migrate.js
│   └── server.js
└── frontend/
    └── src/
        ├── components/
        ├── context/
        ├── pages/
        └── utils/
```
