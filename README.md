# RoomTalk

A modern **Paltalk-inspired** voice, video, and group chat platform with a clean **server + client** architecture.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?logo=socket.io)
![WebRTC](https://img.shields.io/badge/WebRTC-Voice%20%26%20Video-333333)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38BDF8?logo=tailwindcss&logoColor=white)

---

## ✨ Features

- **Categorized Room Directory (just like Paltalk)**
  - 11 pre-seeded categories: *General & Social, Music & Karaoke, Movies & Entertainment, Gaming & Tech, Sports & Fitness, News/Politics & Debate, Languages & Cultures, Romance & Dating, Late Night Lounge, Spiritual & Wellness, Art & Creative*.
  - Search, sort by users/cams/newest/A–Z, active-cams filter, Featured rooms strip, and **multi-room tab bar** so you can keep multiple rooms open simultaneously.
- **`G`, `R`, and `A` Room Ratings**
  - Color-coded **`G`** (General), **`R`** (Restricted 18+), and **`A`** (Adult 18+) badges.
  - Built-in **18+ Age-Gate confirmation modal** and directory **"Show Adult (A) 18+"** toggle.
- **Classic Role Hierarchy & Moderation**
  - **Super Admin** (Purple Crown): Full platform control — manage users, promote/demote Red Admins & Room Admins, adjust coin balances, create/delete categories, close/delete rooms, global broadcasts, and audit logs.
  - **Red Admin** (Crimson username & `RED @` badge): Lock bypass, patrol all rooms (`G`/`R`/`A`), change room ratings, lock/unlock rooms, handle moderation reports, red-dot/bounce/ban users.
  - **Room Admin** (`@` badge): Per-room host/operator — grant/revoke mic, manage raised-hand queue, red-dot (mute), bounce/ban, edit room topic/settings, toggle Open Mic vs Moderated Mic.
  - **VIP & Members**: Join rooms, whisper/PM, raise hand, take mic, share webcam/screen, send emojis & gifts, and create rooms.
- **Live Voice & Video (WebRTC)**
  - Peer-to-peer WebRTC audio, webcam grid, and **screen sharing** signaled over Socket.IO.
  - Classic **Raise Hand / Mic Queue** and **Open Mic** modes with real-time Web Audio speaking rings and volume meter.
  - Spotlight/pin any cam and locally mute individual users.
- **Room Emojis & Live Reactions**
  - Tabbed emoji picker (*Smileys, Vibes, Music & Party, Gestures, Room Status*).
  - Floating real-time reaction bursts across the room stage.
- **Virtual Gift Store & Coin Wallet**
  - Buy coin packs *(demo/sandbox instant checkout — ready to wire to Stripe/PayPal)*, browse 12 gifts across Standard/Premium/Luxury tiers, send gifts to a specific user or the entire room with full-room celebration overlays!
  - Recipients earn **60%** of gift value back as bonus coins & diamonds.
  - Includes Top Gifters / Top Receivers Leaderboard & transaction history.
- **Private Whispers (DMs)**, **Light/Dark Theme**, and **Responsive Layout**.

---

## 🏗️ Project Structure

```text
roomtalk/
├── package.json              # Root convenience scripts
├── scripts/dev.js            # Starts server + client together in dev mode
├── server/
│   ├── package.json
│   └── src/
│       ├── index.js          # Express REST API, Socket.IO real-time & WebRTC signaling
│       ├── store.js          # Persistent JSON store with auto-seed & atomic writes
│       ├── auth.js           # scrypt password hashing & HMAC-SHA256 tokens
│       ├── permissions.js    # Super Admin / Red Admin / Room Admin hierarchy checks
│       └── catalog.js        # Gifts, coin packages, emoji groups & rating metadata
└── client/
    ├── package.json
    ├── vite.config.js        # Proxies /api and /socket.io to server:3001
    └── src/
        ├── App.jsx           # Shell, top bar, multi-room tabs, Socket.IO state
        ├── api.js            # REST client helper
        ├── hooks/useWebRTC.js
        └── components/
            ├── AuthScreen.jsx
            ├── DirectoryView.jsx
            ├── RoomView.jsx
            ├── AdminConsole.jsx
            ├── PmDrawer.jsx
            ├── Modals.jsx
            └── RoleBadge.jsx
```

---

## 🚀 Quick Start

```bash
# 1. Install dependencies for both server and client
npm run install:all

# 2. Run in development (client: http://localhost:5173, server: http://localhost:3001)
npm run dev
```

### Production Build (single port)

```bash
npm run build
npm start
# Open http://localhost:3001
```

---

## 🔑 Pre-Seeded Demo Accounts

The login screen also includes one-click buttons for quick testing:

| Role | Username | Password | Notes |
|---|---|---|---|
| **Super Admin** | `superadmin` | `Super123!` | Full console, 10,000 coins |
| **Red Admin** | `redadmin` | `Red123!` | Patrol console, crimson badge, 5,000 coins |
| **Room Admin** | `roomhost` | `Host123!` | Hosts Central Lounge & other rooms, 2,500 coins |
| **Member** | `alex` | `User123!` | 1,200 coins |
| **Member** | `maya` | `User123!` | 1,200 coins |

Locked room demo password for `VIP Staff Briefing Room`: `staff` *(Red Admins & Super Admin bypass locks automatically).*

---

## 📝 Notes on Production Deployment

- **WebRTC**: Uses public Google STUN servers by default. For users behind strict NATs/firewalls in production, add your own TURN server in `client/src/hooks/useWebRTC.js`.
- **Payments**: The Coin Store runs in instant demo mode (`POST /api/wallet/buy`). Replace that handler with Stripe Checkout + webhook verification before accepting real payments.
- **Database**: `server/src/store.js` persists atomically to `server/data/store.json` (gitignored) so it runs with zero native compilation. Swap in PostgreSQL/SQLite when scaling horizontally.
- **HTTPS**: Browsers require `https://` (or `http://localhost`) for microphone, camera, and screen-share permissions.

---

## License

MIT
