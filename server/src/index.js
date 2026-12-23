import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { store } from './store.js';
import { createToken, hashPassword, verifyPassword, verifyToken } from './auth.js';
import {
  COIN_PACKAGES,
  EMOJI_GROUPS,
  GIFTS,
  QUICK_REACTIONS,
  RATING_INFO,
} from './catalog.js';
import {
  canModerateTarget,
  getEffectiveRoomRole,
  isRedAdmin,
  isRoomAdmin,
  isSuperAdmin,
  sanitizeUser,
} from './permissions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true,
  },
});

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));

// Live runtime presence maps
// roomId -> Map<userId, { socketIds: Set<string>, handRaised: boolean, hasMic: boolean, isSpeaking: boolean, camOn: boolean, screenOn: boolean, joinedAt: number }>
const roomPresence = new Map();
// userId -> Set<socketId>
const userSockets = new Map();

function getRoomState(roomId) {
  if (!roomPresence.has(roomId)) {
    roomPresence.set(roomId, new Map());
  }
  return roomPresence.get(roomId);
}

function getOnlineUserCount() {
  return userSockets.size;
}

function getUserById(id) {
  return store.data.users.find((u) => u.id === id) || null;
}

function getRoomById(id) {
  return store.data.rooms.find((r) => r.id === id) || null;
}

function buildPublicRoom(room) {
  const state = roomPresence.get(room.id);
  const liveCount = state ? state.size : 0;
  let camCount = 0;
  let micCount = 0;
  if (state) {
    for (const member of state.values()) {
      if (member.camOn || member.screenOn) camCount += 1;
      if (member.hasMic) micCount += 1;
    }
  }
  const owner = getUserById(room.ownerId);
  const category = store.data.categories.find((c) => c.id === room.categoryId);
  const { password, ...safe } = room;
  return {
    ...safe,
    hasPassword: Boolean(password),
    ownerName: owner ? owner.displayName : 'Unknown',
    ownerUsername: owner ? owner.username : 'unknown',
    categoryName: category ? category.name : 'General',
    categoryIcon: category ? category.icon : '💬',
    liveCount,
    camCount,
    micCount,
  };
}

function buildRoomRoster(roomId) {
  const room = getRoomById(roomId);
  const state = roomPresence.get(roomId);
  if (!room || !state) return [];
  const mutedSet = new Set(room.mutedUsers || []);
  const roster = [];
  for (const [userId, meta] of state.entries()) {
    const user = getUserById(userId);
    if (!user) continue;
    roster.push({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      effectiveRole: getEffectiveRoomRole(user, room),
      avatarColor: user.avatarColor,
      country: user.country,
      status: user.status,
      statusMessage: user.statusMessage,
      coins: user.coins,
      diamonds: user.diamonds,
      bio: user.bio,
      handRaised: Boolean(meta.handRaised),
      hasMic: Boolean(meta.hasMic),
      isSpeaking: Boolean(meta.isSpeaking),
      camOn: Boolean(meta.camOn),
      screenOn: Boolean(meta.screenOn),
      redDotted: mutedSet.has(userId),
      joinedAt: meta.joinedAt,
      handRaisedAt: meta.handRaisedAt || null,
    });
  }
  const rankOrder = {
    super_admin: 0,
    red_admin: 1,
    room_admin: 2,
    vip: 3,
    member: 4,
  };
  roster.sort((a, b) => {
    const rDiff = (rankOrder[a.effectiveRole] ?? 9) - (rankOrder[b.effectiveRole] ?? 9);
    if (rDiff !== 0) return rDiff;
    if (a.hasMic !== b.hasMic) return a.hasMic ? -1 : 1;
    if (a.camOn !== b.camOn) return a.camOn ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });
  return roster;
}

function emitRoster(roomId) {
  const roster = buildRoomRoster(roomId);
  const room = getRoomById(roomId);
  io.to(roomId).emit('room:roster', {
    roomId,
    roster,
    room: room ? buildPublicRoom(room) : null,
  });
  io.emit('directory:stats', {
    roomId,
    liveCount: roster.length,
    camCount: roster.filter((u) => u.camOn || u.screenOn).length,
    micCount: roster.filter((u) => u.hasMic).length,
    totalOnline: getOnlineUserCount(),
  });
}

function emitRoomSystem(roomId, text) {
  const msg = store.pushMessage(roomId, {
    id: `m-${uuidv4()}`,
    roomId,
    type: 'system',
    text,
    createdAt: new Date().toISOString(),
  });
  io.to(roomId).emit('room:message', msg);
}

// Express auth middleware
function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  const payload = verifyToken(token, store.data.jwtSecret);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired session.' });
  const user = getUserById(payload.sub);
  if (!user) return res.status(401).json({ error: 'User no longer exists.' });
  if (user.banned) {
    return res.status(403).json({
      error: `Your account is banned${user.banReason ? `: ${user.banReason}` : '.'}`,
    });
  }
  req.user = user;
  next();
}

function requireRedAdmin(req, res, next) {
  if (!isRedAdmin(req.user)) {
    return res.status(403).json({ error: 'Red Admin or Super Admin access required.' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.user)) {
    return res.status(403).json({ error: 'Super Admin access required.' });
  }
  next();
}

// ---------- REST API ----------

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'RoomTalk API',
    onlineUsers: getOnlineUserCount(),
    rooms: store.data.rooms.length,
    categories: store.data.categories.length,
  });
});

app.get('/api/catalog', (_req, res) => {
  res.json({
    gifts: GIFTS,
    coinPackages: COIN_PACKAGES,
    emojiGroups: EMOJI_GROUPS,
    quickReactions: QUICK_REACTIONS,
    ratings: RATING_INFO,
    announcements: store.data.announcements.slice(0, 5),
  });
});

const AVATAR_COLORS = [
  '#2563eb', '#0ea5e9', '#10b981', '#f59e0b',
  '#ec4899', '#8b5cf6', '#14b8a6', '#f97316',
];

app.post('/api/auth/register', (req, res) => {
  const { username, displayName, email, password, country } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (cleanUser.length < 3 || cleanUser.length > 20) {
    return res.status(400).json({ error: 'Username must be 3–20 letters, numbers, or underscores.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (store.data.users.some((u) => u.username.toLowerCase() === cleanUser)) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }
  const cleanEmail = String(email || `${cleanUser}@roomtalk.local`).trim().toLowerCase();
  const user = {
    id: `u-${uuidv4()}`,
    username: cleanUser,
    displayName: String(displayName || cleanUser).trim().slice(0, 32) || cleanUser,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    role: 'member',
    avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    bio: 'New RoomTalk member!',
    country: String(country || 'US').slice(0, 4).toUpperCase(),
    coins: 500, // Welcome gift balance
    diamonds: 0,
    totalGifted: 0,
    totalReceived: 0,
    ageVerified: false,
    banned: false,
    banReason: '',
    createdAt: new Date().toISOString(),
    status: 'online',
    statusMessage: 'Just joined RoomTalk!',
  };
  store.data.users.push(user);
  store.data.transactions.unshift({
    id: `tx-${uuidv4()}`,
    type: 'bonus',
    userId: user.id,
    description: 'Welcome bonus coins',
    amount: 500,
    balanceAfter: 500,
    createdAt: new Date().toISOString(),
  });
  store.addAudit(user, 'USER_REGISTER', `New user @${user.username} joined.`);
  store.scheduleSave();

  const token = createToken({ sub: user.id }, store.data.jwtSecret);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const login = String(username || '').trim().toLowerCase();
  const user = store.data.users.find(
    (u) => u.username.toLowerCase() === login || u.email.toLowerCase() === login
  );
  if (!user || !verifyPassword(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  if (user.banned) {
    return res.status(403).json({
      error: `Account suspended${user.banReason ? `: ${user.banReason}` : '.'}`,
    });
  }
  user.status = 'online';
  store.scheduleSave();
  const token = createToken({ sub: user.id }, store.data.jwtSecret);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const { displayName, bio, statusMessage, country, avatarColor, status } = req.body || {};
  if (displayName !== undefined) {
    const val = String(displayName).trim().slice(0, 32);
    if (val.length >= 2) req.user.displayName = val;
  }
  if (bio !== undefined) req.user.bio = String(bio).slice(0, 200);
  if (statusMessage !== undefined) req.user.statusMessage = String(statusMessage).slice(0, 80);
  if (country !== undefined) req.user.country = String(country).slice(0, 4).toUpperCase();
  if (avatarColor && /^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
    req.user.avatarColor = avatarColor;
  }
  if (status && ['online', 'away', 'busy'].includes(status)) {
    req.user.status = status;
  }
  store.scheduleSave();
  for (const [roomId, state] of roomPresence.entries()) {
    if (state.has(req.user.id)) emitRoster(roomId);
  }
  res.json({ user: sanitizeUser(req.user) });
});

app.post('/api/auth/verify-age', requireAuth, (req, res) => {
  req.user.ageVerified = true;
  store.scheduleSave();
  res.json({ user: sanitizeUser(req.user) });
});

// Categories
app.get('/api/categories', (_req, res) => {
  const list = [...store.data.categories]
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((cat) => {
      const roomsInCat = store.data.rooms.filter((r) => r.categoryId === cat.id);
      let liveUsers = 0;
      let camCount = 0;
      for (const room of roomsInCat) {
        const state = roomPresence.get(room.id);
        if (state) {
          liveUsers += state.size;
          for (const m of state.values()) {
            if (m.camOn || m.screenOn) camCount += 1;
          }
        }
      }
      return {
        ...cat,
        roomCount: roomsInCat.length,
        liveUsers,
        camCount,
        ratingCounts: {
          G: roomsInCat.filter((r) => r.rating === 'G').length,
          R: roomsInCat.filter((r) => r.rating === 'R').length,
          A: roomsInCat.filter((r) => r.rating === 'A').length,
        },
      };
    });
  res.json({ categories: list, totalOnline: getOnlineUserCount() });
});

app.post('/api/categories', requireAuth, requireSuperAdmin, (req, res) => {
  const { name, icon, description } = req.body || {};
  const cleanName = String(name || '').trim().slice(0, 40);
  if (!cleanName) return res.status(400).json({ error: 'Category name is required.' });
  const cat = {
    id: `cat-${uuidv4().slice(0, 8)}`,
    name: cleanName,
    icon: String(icon || '📁').slice(0, 8),
    description: String(description || '').slice(0, 140),
    order: store.data.categories.length + 1,
  };
  store.data.categories.push(cat);
  store.addAudit(req.user, 'CATEGORY_CREATE', `Created category "${cat.name}".`);
  store.scheduleSave();
  io.emit('directory:changed');
  res.status(201).json({ category: cat });
});

app.patch('/api/categories/:id', requireAuth, requireSuperAdmin, (req, res) => {
  const cat = store.data.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  const { name, icon, description, order } = req.body || {};
  if (name) cat.name = String(name).trim().slice(0, 40);
  if (icon) cat.icon = String(icon).slice(0, 8);
  if (description !== undefined) cat.description = String(description).slice(0, 140);
  if (typeof order === 'number') cat.order = order;
  store.addAudit(req.user, 'CATEGORY_UPDATE', `Updated category "${cat.name}".`);
  store.scheduleSave();
  io.emit('directory:changed');
  res.json({ category: cat });
});

app.delete('/api/categories/:id', requireAuth, requireSuperAdmin, (req, res) => {
  const idx = store.data.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Category not found.' });
  const fallback = store.data.categories.find((c) => c.id !== req.params.id);
  if (!fallback) return res.status(400).json({ error: 'Cannot delete the last category.' });
  const removed = store.data.categories.splice(idx, 1)[0];
  for (const room of store.data.rooms) {
    if (room.categoryId === removed.id) room.categoryId = fallback.id;
  }
  store.addAudit(req.user, 'CATEGORY_DELETE', `Deleted category "${removed.name}".`);
  store.scheduleSave();
  io.emit('directory:changed');
  res.json({ ok: true });
});

// Rooms Directory
app.get('/api/rooms', (req, res) => {
  const { categoryId, rating, showAdult, search, sort, featured, hasCams } = req.query;
  let rooms = store.data.rooms.map(buildPublicRoom);

  if (featured === 'true') {
    rooms = rooms.filter((r) => r.featured);
  }
  if (categoryId && categoryId !== 'all') {
    rooms = rooms.filter((r) => r.categoryId === categoryId);
  }
  if (rating && ['G', 'R', 'A'].includes(rating)) {
    rooms = rooms.filter((r) => r.rating === rating);
  } else if (showAdult !== 'true') {
    rooms = rooms.filter((r) => r.rating !== 'A');
  }
  if (hasCams === 'true') {
    rooms = rooms.filter((r) => r.camCount > 0);
  }
  if (search) {
    const q = String(search).trim().toLowerCase();
    rooms = rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q)
    );
  }

  switch (sort) {
    case 'cams':
      rooms.sort((a, b) => b.camCount - a.camCount || b.liveCount - a.liveCount);
      break;
    case 'alpha':
      rooms.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'newest':
      rooms.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'users':
    default:
      rooms.sort(
        (a, b) =>
          b.liveCount - a.liveCount ||
          (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
          a.name.localeCompare(b.name)
      );
      break;
  }

  res.json({ rooms, totalOnline: getOnlineUserCount() });
});

app.get('/api/rooms/:id', (req, res) => {
  const room = getRoomById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  res.json({ room: buildPublicRoom(room), roster: buildRoomRoster(room.id) });
});

app.post('/api/rooms', requireAuth, (req, res) => {
  const {
    name,
    topic,
    welcomeMessage,
    categoryId,
    rating,
    locked,
    password,
    maxUsers,
    voiceEnabled,
    videoEnabled,
    giftsEnabled,
    openMic,
  } = req.body || {};

  const cleanName = String(name || '').trim().slice(0, 60);
  if (cleanName.length < 3) {
    return res.status(400).json({ error: 'Room name must be at least 3 characters.' });
  }
  const cat = store.data.categories.find((c) => c.id === categoryId) || store.data.categories[0];
  const validRating = ['G', 'R', 'A'].includes(rating) ? rating : 'G';
  const room = {
    id: `room-${uuidv4().slice(0, 8)}`,
    name: cleanName,
    topic: String(topic || 'Welcome to our new RoomTalk!').trim().slice(0, 180),
    welcomeMessage: String(welcomeMessage || 'Be respectful and enjoy the conversation.').trim().slice(0, 240),
    categoryId: cat.id,
    rating: validRating,
    ownerId: req.user.id,
    roomAdmins: [req.user.id],
    locked: Boolean(locked),
    password: locked ? String(password || '').trim().slice(0, 40) : '',
    maxUsers: Math.min(200, Math.max(5, Number(maxUsers) || 60)),
    voiceEnabled: voiceEnabled !== false,
    videoEnabled: videoEnabled !== false,
    giftsEnabled: giftsEnabled !== false,
    openMic: Boolean(openMic),
    featured: false,
    createdAt: new Date().toISOString(),
    bannedUsers: [],
    mutedUsers: [],
  };
  store.data.rooms.push(room);
  store.data.messages[room.id] = [
    {
      id: `m-${uuidv4()}`,
      roomId: room.id,
      type: 'system',
      text: `Room "${room.name}" [${room.rating}] created by ${req.user.displayName}.`,
      createdAt: new Date().toISOString(),
    },
  ];
  store.addAudit(req.user, 'ROOM_CREATE', `Created [${room.rating}] room "${room.name}".`);
  store.scheduleSave();
  io.emit('directory:changed');
  res.status(201).json({ room: buildPublicRoom(room) });
});

app.patch('/api/rooms/:id', requireAuth, (req, res) => {
  const room = getRoomById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (!isRoomAdmin(req.user, room)) {
    return res.status(403).json({ error: 'Only Room Admins, Red Admins, or Super Admin can edit this room.' });
  }
  const {
    name,
    topic,
    welcomeMessage,
    categoryId,
    rating,
    locked,
    password,
    maxUsers,
    voiceEnabled,
    videoEnabled,
    giftsEnabled,
    openMic,
    featured,
  } = req.body || {};

  if (name !== undefined && String(name).trim().length >= 3) {
    room.name = String(name).trim().slice(0, 60);
  }
  if (topic !== undefined) room.topic = String(topic).trim().slice(0, 180);
  if (welcomeMessage !== undefined) room.welcomeMessage = String(welcomeMessage).trim().slice(0, 240);
  if (categoryId && store.data.categories.some((c) => c.id === categoryId)) {
    room.categoryId = categoryId;
  }
  if (rating && ['G', 'R', 'A'].includes(rating)) {
    room.rating = rating;
  }
  if (typeof locked === 'boolean') {
    room.locked = locked;
    if (!locked) room.password = '';
  }
  if (password !== undefined && room.locked) {
    room.password = String(password).trim().slice(0, 40);
  }
  if (maxUsers !== undefined) room.maxUsers = Math.min(200, Math.max(5, Number(maxUsers) || 60));
  if (typeof voiceEnabled === 'boolean') room.voiceEnabled = voiceEnabled;
  if (typeof videoEnabled === 'boolean') room.videoEnabled = videoEnabled;
  if (typeof giftsEnabled === 'boolean') room.giftsEnabled = giftsEnabled;
  if (typeof openMic === 'boolean') room.openMic = openMic;
  if (typeof featured === 'boolean' && isRedAdmin(req.user)) {
    room.featured = featured;
  }

  store.addAudit(req.user, 'ROOM_UPDATE', `Updated room "${room.name}" [${room.rating}].`);
  store.scheduleSave();
  const pub = buildPublicRoom(room);
  io.to(room.id).emit('room:updated', pub);
  io.emit('directory:changed');
  res.json({ room: pub });
});

app.delete('/api/rooms/:id', requireAuth, (req, res) => {
  const room = getRoomById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (!isSuperAdmin(req.user) && room.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Only the room owner or Super Admin can delete this room.' });
  }
  store.data.rooms = store.data.rooms.filter((r) => r.id !== room.id);
  delete store.data.messages[room.id];
  roomPresence.delete(room.id);
  store.addAudit(req.user, 'ROOM_DELETE', `Deleted room "${room.name}".`);
  store.scheduleSave();
  io.to(room.id).emit('room:closed', { roomId: room.id, reason: `Closed by ${req.user.displayName}.` });
  io.emit('directory:changed');
  res.json({ ok: true });
});

// Wallet & Gifts
app.get('/api/wallet/transactions', requireAuth, (req, res) => {
  const txs = store.data.transactions
    .filter((t) => t.userId === req.user.id)
    .slice(0, 60);
  res.json({
    coins: req.user.coins,
    diamonds: req.user.diamonds,
    totalGifted: req.user.totalGifted,
    totalReceived: req.user.totalReceived,
    transactions: txs,
  });
});

app.post('/api/wallet/buy', requireAuth, (req, res) => {
  const { packageId } = req.body || {};
  const pkg = COIN_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return res.status(400).json({ error: 'Invalid coin package.' });
  const totalCoins = pkg.coins + pkg.bonus;
  req.user.coins += totalCoins;
  const tx = {
    id: `tx-${uuidv4()}`,
    type: 'purchase',
    userId: req.user.id,
    packageId: pkg.id,
    description: `Purchased ${pkg.name} (${pkg.coins.toLocaleString()}${pkg.bonus ? ` + ${pkg.bonus.toLocaleString()} bonus` : ''} coins) — Demo checkout $${pkg.priceUsd.toFixed(2)}`,
    amount: totalCoins,
    balanceAfter: req.user.coins,
    createdAt: new Date().toISOString(),
  };
  store.data.transactions.unshift(tx);
  store.addAudit(req.user, 'COIN_PURCHASE', `@${req.user.username} bought ${pkg.name} (+${totalCoins} coins).`);
  store.scheduleSave();
  res.json({ user: sanitizeUser(req.user), transaction: tx });
});

app.post('/api/gifts/send', requireAuth, (req, res) => {
  const { giftId, roomId, recipientId, note } = req.body || {};
  const gift = GIFTS.find((g) => g.id === giftId);
  if (!gift) return res.status(400).json({ error: 'Gift not found.' });
  const room = getRoomById(roomId);
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  if (!room.giftsEnabled) {
    return res.status(400).json({ error: 'Gifts are disabled in this room.' });
  }
  if (req.user.coins < gift.price) {
    return res.status(400).json({ error: 'Not enough coins! Open the Coin Store to top up.' });
  }

  let recipient = null;
  let bonusCoins = 0;
  if (recipientId && recipientId !== 'room') {
    recipient = getUserById(recipientId);
    if (!recipient) return res.status(404).json({ error: 'Recipient not found.' });
    bonusCoins = Math.floor(gift.price * 0.6);
    recipient.coins += bonusCoins;
    recipient.diamonds += Math.floor(gift.price * 0.6);
    recipient.totalReceived += gift.price;
  }

  req.user.coins -= gift.price;
  req.user.totalGifted += gift.price;

  const cleanNote = String(note || '').trim().slice(0, 120);
  const now = new Date().toISOString();

  store.data.transactions.unshift({
    id: `tx-${uuidv4()}`,
    type: 'gift_sent',
    userId: req.user.id,
    recipientId: recipient ? recipient.id : 'room',
    giftId: gift.id,
    giftName: gift.name,
    description: `Sent ${gift.emoji} ${gift.name} to ${recipient ? recipient.displayName : 'the whole room'} in ${room.name}`,
    amount: -gift.price,
    balanceAfter: req.user.coins,
    createdAt: now,
  });

  if (recipient) {
    store.data.transactions.unshift({
      id: `tx-${uuidv4()}`,
      type: 'gift_received',
      userId: recipient.id,
      senderId: req.user.id,
      giftId: gift.id,
      giftName: gift.name,
      description: `Received ${gift.emoji} ${gift.name} from ${req.user.displayName} (+${bonusCoins} bonus coins)`,
      amount: bonusCoins,
      balanceAfter: recipient.coins,
      createdAt: now,
    });
  }

  const giftMsg = store.pushMessage(room.id, {
    id: `m-${uuidv4()}`,
    roomId: room.id,
    type: 'gift',
    senderId: req.user.id,
    senderName: req.user.displayName,
    senderUsername: req.user.username,
    senderRole: getEffectiveRoomRole(req.user, room),
    recipientId: recipient ? recipient.id : 'room',
    recipientName: recipient ? recipient.displayName : 'Everyone in the room',
    giftId: gift.id,
    giftName: gift.name,
    giftEmoji: gift.emoji,
    giftTier: gift.tier,
    giftColor: gift.color,
    giftAnimation: gift.animation,
    price: gift.price,
    note: cleanNote,
    createdAt: now,
  });

  store.scheduleSave();
  io.to(room.id).emit('room:message', giftMsg);
  io.to(room.id).emit('room:gift', giftMsg);
  emitRoster(room.id);

  // Notify recipient balance update if online
  if (recipient) {
    const recSockets = userSockets.get(recipient.id);
    if (recSockets) {
      for (const sid of recSockets) {
        io.to(sid).emit('user:updated', sanitizeUser(recipient));
      }
    }
  }

  res.json({
    user: sanitizeUser(req.user),
    giftMessage: giftMsg,
  });
});

app.get('/api/gifts/leaderboard', (_req, res) => {
  const safeUsers = store.data.users.map((u) => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    avatarColor: u.avatarColor,
    totalGifted: u.totalGifted || 0,
    totalReceived: u.totalReceived || 0,
    diamonds: u.diamonds || 0,
  }));
  const topGifters = [...safeUsers].sort((a, b) => b.totalGifted - a.totalGifted).slice(0, 10);
  const topReceivers = [...safeUsers].sort((a, b) => b.totalReceived - a.totalReceived).slice(0, 10);
  res.json({ topGifters, topReceivers });
});

// Moderation Reports
app.post('/api/reports', requireAuth, (req, res) => {
  const { roomId, targetUserId, reason } = req.body || {};
  const cleanReason = String(reason || '').trim().slice(0, 300);
  if (!cleanReason) return res.status(400).json({ error: 'Please describe the issue.' });
  const target = targetUserId ? getUserById(targetUserId) : null;
  const room = roomId ? getRoomById(roomId) : null;
  const report = {
    id: `rep-${uuidv4().slice(0, 8)}`,
    reporterId: req.user.id,
    reporterName: req.user.displayName,
    targetUserId: target ? target.id : null,
    targetUserName: target ? target.displayName : null,
    roomId: room ? room.id : null,
    roomName: room ? room.name : null,
    reason: cleanReason,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  store.data.reports.unshift(report);
  store.scheduleSave();
  io.emit('admin:report', report);
  res.status(201).json({ report });
});

// Admin API (Red Admin + Super Admin)
app.get('/api/admin/overview', requireAuth, requireRedAdmin, (_req, res) => {
  res.json({
    stats: {
      totalUsers: store.data.users.length,
      onlineUsers: getOnlineUserCount(),
      totalRooms: store.data.rooms.length,
      gRooms: store.data.rooms.filter((r) => r.rating === 'G').length,
      rRooms: store.data.rooms.filter((r) => r.rating === 'R').length,
      aRooms: store.data.rooms.filter((r) => r.rating === 'A').length,
      redAdmins: store.data.users.filter((u) => u.role === 'red_admin').length,
      superAdmins: store.data.users.filter((u) => u.role === 'super_admin').length,
      openReports: store.data.reports.filter((r) => r.status === 'open').length,
      totalTransactions: store.data.transactions.length,
    },
    users: store.data.users.map(sanitizeUser),
    rooms: store.data.rooms.map(buildPublicRoom),
    categories: store.data.categories,
    reports: store.data.reports.slice(0, 50),
    auditLogs: store.data.auditLogs.slice(0, 80),
    announcements: store.data.announcements.slice(0, 10),
  });
});

app.patch('/api/admin/users/:id/role', requireAuth, requireSuperAdmin, (req, res) => {
  const target = getUserById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const { role } = req.body || {};
  if (!['member', 'vip', 'red_admin', 'super_admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }
  const prev = target.role;
  target.role = role;
  store.addAudit(req.user, 'ROLE_CHANGE', `Changed @${target.username} from ${prev} to ${role}.`);
  store.scheduleSave();
  const sockets = userSockets.get(target.id);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit('user:updated', sanitizeUser(target));
    }
  }
  for (const [roomId, state] of roomPresence.entries()) {
    if (state.has(target.id)) emitRoster(roomId);
  }
  res.json({ user: sanitizeUser(target) });
});

app.patch('/api/admin/users/:id/coins', requireAuth, requireSuperAdmin, (req, res) => {
  const target = getUserById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const delta = Math.round(Number(req.body?.delta) || 0);
  if (!delta) return res.status(400).json({ error: 'Coin adjustment must be non-zero.' });
  target.coins = Math.max(0, target.coins + delta);
  store.data.transactions.unshift({
    id: `tx-${uuidv4()}`,
    type: 'admin_adjust',
    userId: target.id,
    description: `Super Admin adjustment by ${req.user.displayName}: ${delta >= 0 ? '+' : ''}${delta} coins`,
    amount: delta,
    balanceAfter: target.coins,
    createdAt: new Date().toISOString(),
  });
  store.addAudit(req.user, 'COINS_ADJUST', `Adjusted @${target.username} coins by ${delta >= 0 ? '+' : ''}${delta}.`);
  store.scheduleSave();
  const sockets = userSockets.get(target.id);
  if (sockets) {
    for (const sid of sockets) {
      io.to(sid).emit('user:updated', sanitizeUser(target));
    }
  }
  res.json({ user: sanitizeUser(target) });
});

app.patch('/api/admin/users/:id/ban', requireAuth, requireRedAdmin, (req, res) => {
  const target = getUserById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (isSuperAdmin(target)) {
    return res.status(403).json({ error: 'Cannot ban a Super Admin.' });
  }
  if (isRedAdmin(target) && !isSuperAdmin(req.user)) {
    return res.status(403).json({ error: 'Only a Super Admin can ban a Red Admin.' });
  }
  const { banned, reason } = req.body || {};
  target.banned = Boolean(banned);
  target.banReason = target.banned ? String(reason || 'Violated platform rules.').slice(0, 160) : '';
  store.addAudit(
    req.user,
    target.banned ? 'USER_BAN' : 'USER_UNBAN',
    `${target.banned ? 'Banned' : 'Unbanned'} @${target.username}${target.banReason ? ` (${target.banReason})` : ''}.`
  );
  store.scheduleSave();
  if (target.banned) {
    const sockets = userSockets.get(target.id);
    if (sockets) {
      for (const sid of sockets) {
        io.to(sid).emit('auth:banned', { reason: target.banReason });
        const s = io.sockets.sockets.get(sid);
        if (s) s.disconnect(true);
      }
    }
  }
  res.json({ user: sanitizeUser(target) });
});

app.patch('/api/admin/reports/:id', requireAuth, requireRedAdmin, (req, res) => {
  const rep = store.data.reports.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: 'Report not found.' });
  const { status } = req.body || {};
  if (!['open', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  rep.status = status;
  rep.resolvedBy = req.user.displayName;
  store.addAudit(req.user, 'REPORT_UPDATE', `Marked report ${rep.id} as ${status}.`);
  store.scheduleSave();
  res.json({ report: rep });
});

app.post('/api/admin/broadcast', requireAuth, requireSuperAdmin, (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 260);
  if (!text) return res.status(400).json({ error: 'Announcement text is required.' });
  const ann = {
    id: `ann-${uuidv4().slice(0, 8)}`,
    text,
    actorName: req.user.displayName,
    createdAt: new Date().toISOString(),
  };
  store.data.announcements.unshift(ann);
  store.addAudit(req.user, 'BROADCAST', text);
  store.scheduleSave();
  io.emit('platform:announcement', ann);
  res.status(201).json({ announcement: ann });
});

// Private Messages history
app.get('/api/pm/:peerId', requireAuth, (req, res) => {
  const peerId = req.params.peerId;
  const history = store.data.privateMessages.filter(
    (m) =>
      (m.fromId === req.user.id && m.toId === peerId) ||
      (m.fromId === peerId && m.toId === req.user.id)
  );
  res.json({ messages: history.slice(-100) });
});

app.get('/api/pm', requireAuth, (req, res) => {
  const threadMap = new Map();
  for (const m of store.data.privateMessages) {
    if (m.fromId !== req.user.id && m.toId !== req.user.id) continue;
    const peerId = m.fromId === req.user.id ? m.toId : m.fromId;
    const peer = getUserById(peerId);
    if (!peer) continue;
    threadMap.set(peerId, {
      peer: {
        id: peer.id,
        username: peer.username,
        displayName: peer.displayName,
        role: peer.role,
        avatarColor: peer.avatarColor,
        online: userSockets.has(peer.id),
      },
      lastMessage: m,
    });
  }
  const threads = [...threadMap.values()].sort(
    (a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt)
  );
  res.json({ threads });
});

// ---------- Socket.IO ----------

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Unauthorized'));
  const payload = verifyToken(token, store.data.jwtSecret);
  if (!payload) return next(new Error('Invalid token'));
  const user = getUserById(payload.sub);
  if (!user || user.banned) return next(new Error('Account unavailable'));
  socket.userId = user.id;
  next();
});

io.on('connection', (socket) => {
  const user = getUserById(socket.userId);
  if (!user) return socket.disconnect(true);

  if (!userSockets.has(user.id)) userSockets.set(user.id, new Set());
  userSockets.get(user.id).add(socket.id);
  const joinedRooms = new Set();

  io.emit('directory:stats', { totalOnline: getOnlineUserCount() });

  function leaveRoomInternal(roomId, silent = false) {
    if (!joinedRooms.has(roomId)) return;
    joinedRooms.delete(roomId);
    socket.leave(roomId);
    const state = roomPresence.get(roomId);
    if (!state) return;
    const entry = state.get(user.id);
    if (entry) {
      entry.socketIds.delete(socket.id);
      if (entry.socketIds.size === 0) {
        state.delete(user.id);
        socket.to(roomId).emit('webrtc:peer-left', { roomId, userId: user.id });
        if (!silent) {
          emitRoomSystem(roomId, `${user.displayName} left the room.`);
        }
      }
    }
    emitRoster(roomId);
  }

  socket.on('room:join', ({ roomId, password, ageConfirmed } = {}, ack) => {
    const currentUser = getUserById(socket.userId);
    const room = getRoomById(roomId);
    if (!currentUser || !room) {
      return ack?.({ ok: false, error: 'Room not found.' });
    }
    if ((room.bannedUsers || []).includes(currentUser.id) && !isRedAdmin(currentUser)) {
      return ack?.({ ok: false, error: 'You are banned from this room.' });
    }
    if (room.rating === 'A' && !currentUser.ageVerified && !ageConfirmed && !isRedAdmin(currentUser)) {
      return ack?.({ ok: false, error: 'AGE_GATE_REQUIRED', rating: 'A' });
    }
    if (room.locked && !isRoomAdmin(currentUser, room)) {
      if (!room.password || room.password !== String(password || '').trim()) {
        return ack?.({ ok: false, error: 'PASSWORD_REQUIRED' });
      }
    }

    const state = getRoomState(room.id);
    if (!state.has(currentUser.id) && state.size >= room.maxUsers && !isRedAdmin(currentUser)) {
      return ack?.({ ok: false, error: 'This room is currently full.' });
    }

    const isFreshJoin = !state.has(currentUser.id);
    if (isFreshJoin) {
      state.set(currentUser.id, {
        socketIds: new Set([socket.id]),
        handRaised: false,
        handRaisedAt: null,
        hasMic: false,
        isSpeaking: false,
        camOn: false,
        screenOn: false,
        joinedAt: Date.now(),
      });
    } else {
      state.get(currentUser.id).socketIds.add(socket.id);
    }

    joinedRooms.add(room.id);
    socket.join(room.id);

    const messages = (store.data.messages[room.id] || []).slice(-100);
    if (isFreshJoin) {
      const roleTag =
        currentUser.role === 'super_admin'
          ? ' [Super Admin]'
          : currentUser.role === 'red_admin'
            ? ' [Red Admin]'
            : isRoomAdmin(currentUser, room)
              ? ' [Room Admin]'
              : '';
      emitRoomSystem(room.id, `${currentUser.displayName}${roleTag} joined the room.`);
    }

    emitRoster(room.id);
    ack?.({
      ok: true,
      room: buildPublicRoom(room),
      messages,
      roster: buildRoomRoster(room.id),
    });
  });

  socket.on('room:leave', ({ roomId } = {}) => {
    if (roomId) leaveRoomInternal(roomId);
  });

  socket.on('room:chat', ({ roomId, text } = {}, ack) => {
    const currentUser = getUserById(socket.userId);
    const room = getRoomById(roomId);
    if (!currentUser || !room || !joinedRooms.has(roomId)) {
      return ack?.({ ok: false, error: 'Join the room first.' });
    }
    if ((room.mutedUsers || []).includes(currentUser.id) && !isRedAdmin(currentUser)) {
      return ack?.({ ok: false, error: 'You are red-dotted (muted) in this room.' });
    }
    const clean = String(text || '').trim().slice(0, 600);
    if (!clean) return ack?.({ ok: false });
    const msg = store.pushMessage(room.id, {
      id: `m-${uuidv4()}`,
      roomId: room.id,
      type: 'chat',
      userId: currentUser.id,
      username: currentUser.username,
      displayName: currentUser.displayName,
      role: getEffectiveRoomRole(currentUser, room),
      avatarColor: currentUser.avatarColor,
      text: clean,
      createdAt: new Date().toISOString(),
    });
    io.to(room.id).emit('room:message', msg);
    ack?.({ ok: true, message: msg });
  });

  socket.on('room:reaction', ({ roomId, emoji } = {}) => {
    const currentUser = getUserById(socket.userId);
    if (!currentUser || !joinedRooms.has(roomId)) return;
    const clean = String(emoji || '').slice(0, 8);
    if (!clean) return;
    io.to(roomId).emit('room:reaction', {
      id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      emoji: clean,
      userId: currentUser.id,
      displayName: currentUser.displayName,
    });
  });

  socket.on('room:typing', ({ roomId, isTyping } = {}) => {
    const currentUser = getUserById(socket.userId);
    if (!currentUser || !joinedRooms.has(roomId)) return;
    socket.to(roomId).emit('room:typing', {
      roomId,
      userId: currentUser.id,
      displayName: currentUser.displayName,
      isTyping: Boolean(isTyping),
    });
  });

  // Voice / Mic queue & control
  socket.on('voice:raise-hand', ({ roomId } = {}) => {
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!meta || meta.hasMic) return;
    meta.handRaised = true;
    meta.handRaisedAt = Date.now();
    emitRoster(roomId);
  });

  socket.on('voice:lower-hand', ({ roomId } = {}) => {
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!meta) return;
    meta.handRaised = false;
    meta.handRaisedAt = null;
    emitRoster(roomId);
  });

  socket.on('voice:claim-mic', ({ roomId } = {}, ack) => {
    const currentUser = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!currentUser || !room || !meta) return ack?.({ ok: false, error: 'Not in room.' });
    if (!room.voiceEnabled) return ack?.({ ok: false, error: 'Voice is disabled in this room.' });
    if ((room.mutedUsers || []).includes(currentUser.id) && !isRedAdmin(currentUser)) {
      return ack?.({ ok: false, error: 'You are red-dotted in this room.' });
    }
    if (!room.openMic && !isRoomAdmin(currentUser, room)) {
      meta.handRaised = true;
      meta.handRaisedAt = Date.now();
      emitRoster(roomId);
      return ack?.({ ok: false, error: 'Moderated mic: your hand has been raised for an Admin.' });
    }
    meta.hasMic = true;
    meta.handRaised = false;
    meta.handRaisedAt = null;
    emitRoster(roomId);
    emitRoomSystem(roomId, `🎤 ${currentUser.displayName} took the mic.`);
    ack?.({ ok: true });
  });

  socket.on('voice:release-mic', ({ roomId } = {}) => {
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!meta) return;
    meta.hasMic = false;
    meta.isSpeaking = false;
    emitRoster(roomId);
  });

  socket.on('voice:speaking', ({ roomId, isSpeaking } = {}) => {
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!meta) return;
    meta.isSpeaking = Boolean(isSpeaking);
    io.to(roomId).emit('voice:speaking-update', {
      roomId,
      userId: socket.userId,
      isSpeaking: meta.isSpeaking,
    });
  });

  socket.on('voice:grant-mic', ({ roomId, targetUserId } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target || !isRoomAdmin(actor, room)) return;
    const meta = roomPresence.get(roomId)?.get(targetUserId);
    if (!meta) return;
    meta.hasMic = true;
    meta.handRaised = false;
    meta.handRaisedAt = null;
    emitRoster(roomId);
    emitRoomSystem(roomId, `🎤 ${actor.displayName} passed the mic to ${target.displayName}.`);
  });

  socket.on('voice:revoke-mic', ({ roomId, targetUserId } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target || !isRoomAdmin(actor, room)) return;
    const meta = roomPresence.get(roomId)?.get(targetUserId);
    if (!meta) return;
    meta.hasMic = false;
    meta.isSpeaking = false;
    emitRoster(roomId);
    emitRoomSystem(roomId, `${actor.displayName} dropped ${target.displayName}'s mic.`);
  });

  socket.on('voice:mute-all', ({ roomId } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const state = roomPresence.get(roomId);
    if (!actor || !room || !state || !isRoomAdmin(actor, room)) return;
    for (const [uid, meta] of state.entries()) {
      if (uid === actor.id) continue;
      meta.hasMic = false;
      meta.isSpeaking = false;
    }
    emitRoster(roomId);
    emitRoomSystem(roomId, `🔇 ${actor.displayName} muted all mics in the room.`);
  });

  // Webcam & screen share state
  socket.on('media:cam-status', ({ roomId, camOn, screenOn } = {}) => {
    const state = roomPresence.get(roomId);
    const meta = state?.get(socket.userId);
    if (!meta) return;
    if (typeof camOn === 'boolean') meta.camOn = camOn;
    if (typeof screenOn === 'boolean') meta.screenOn = screenOn;
    emitRoster(roomId);
    socket.to(roomId).emit('media:peer-status', {
      roomId,
      userId: socket.userId,
      camOn: meta.camOn,
      screenOn: meta.screenOn,
    });
  });

  // WebRTC peer-to-peer signaling
  function relayWebRtc(event, payload) {
    const { roomId, targetUserId } = payload || {};
    if (!roomId || !targetUserId || !joinedRooms.has(roomId)) return;
    const targetSockets = userSockets.get(targetUserId);
    if (!targetSockets) return;
    for (const sid of targetSockets) {
      io.to(sid).emit(event, { ...payload, fromUserId: socket.userId });
    }
  }

  socket.on('webrtc:offer', (payload) => relayWebRtc('webrtc:offer', payload));
  socket.on('webrtc:answer', (payload) => relayWebRtc('webrtc:answer', payload));
  socket.on('webrtc:ice-candidate', (payload) => relayWebRtc('webrtc:ice-candidate', payload));
  socket.on('webrtc:request-stream', (payload) => relayWebRtc('webrtc:request-stream', payload));

  // Room Moderation
  socket.on('mod:red-dot', ({ roomId, targetUserId, muted } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target || !canModerateTarget(actor, target, room)) return;
    room.mutedUsers = Array.isArray(room.mutedUsers) ? room.mutedUsers : [];
    const set = new Set(room.mutedUsers);
    if (muted) {
      set.add(target.id);
      const meta = roomPresence.get(roomId)?.get(target.id);
      if (meta) {
        meta.hasMic = false;
        meta.isSpeaking = false;
        meta.handRaised = false;
      }
      emitRoomSystem(roomId, `🔴 ${actor.displayName} red-dotted ${target.displayName}.`);
    } else {
      set.delete(target.id);
      emitRoomSystem(roomId, `🟢 ${actor.displayName} removed the red-dot from ${target.displayName}.`);
    }
    room.mutedUsers = [...set];
    store.addAudit(actor, muted ? 'RED_DOT' : 'UN_RED_DOT', `${muted ? 'Red-dotted' : 'Unmuted'} @${target.username} in "${room.name}".`);
    store.scheduleSave();
    emitRoster(roomId);
  });

  socket.on('mod:kick', ({ roomId, targetUserId, reason } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target || !canModerateTarget(actor, target, room)) return;
    const state = roomPresence.get(roomId);
    const meta = state?.get(target.id);
    if (meta) {
      for (const sid of meta.socketIds) {
        const s = io.sockets.sockets.get(sid);
        if (s) s.leave(roomId);
        io.to(sid).emit('room:kicked', {
          roomId,
          roomName: room.name,
          by: actor.displayName,
          reason: String(reason || 'Bounced by moderator.').slice(0, 120),
        });
      }
      state.delete(target.id);
    }
    store.addAudit(actor, 'ROOM_KICK', `Bounced @${target.username} from "${room.name}".`);
    emitRoomSystem(roomId, `👢 ${target.displayName} was bounced from the room by ${actor.displayName}.`);
    emitRoster(roomId);
  });

  socket.on('mod:ban', ({ roomId, targetUserId, reason } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target || !canModerateTarget(actor, target, room)) return;
    room.bannedUsers = Array.from(new Set([...(room.bannedUsers || []), target.id]));
    const state = roomPresence.get(roomId);
    const meta = state?.get(target.id);
    if (meta) {
      for (const sid of meta.socketIds) {
        const s = io.sockets.sockets.get(sid);
        if (s) s.leave(roomId);
        io.to(sid).emit('room:kicked', {
          roomId,
          roomName: room.name,
          by: actor.displayName,
          reason: `Banned from room: ${String(reason || 'Rule violation').slice(0, 120)}`,
        });
      }
      state.delete(target.id);
    }
    store.addAudit(actor, 'ROOM_BAN', `Banned @${target.username} from "${room.name}".`);
    store.scheduleSave();
    emitRoomSystem(roomId, `⛔ ${target.displayName} was banned from the room by ${actor.displayName}.`);
    emitRoster(roomId);
  });

  socket.on('mod:set-room-admin', ({ roomId, targetUserId, makeAdmin } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    const target = getUserById(targetUserId);
    if (!actor || !room || !target) return;
    if (!isRedAdmin(actor) && room.ownerId !== actor.id) return;
    const set = new Set(room.roomAdmins || []);
    if (makeAdmin) {
      set.add(target.id);
      emitRoomSystem(roomId, `⭐ ${actor.displayName} made ${target.displayName} a Room Admin.`);
    } else if (target.id !== room.ownerId) {
      set.delete(target.id);
      emitRoomSystem(roomId, `${actor.displayName} removed Room Admin from ${target.displayName}.`);
    }
    room.roomAdmins = [...set];
    store.addAudit(actor, 'ROOM_ADMIN_TOGGLE', `${makeAdmin ? 'Promoted' : 'Demoted'} @${target.username} in "${room.name}".`);
    store.scheduleSave();
    emitRoster(roomId);
  });

  socket.on('mod:toggle-open-mic', ({ roomId, openMic } = {}) => {
    const actor = getUserById(socket.userId);
    const room = getRoomById(roomId);
    if (!actor || !room || !isRoomAdmin(actor, room)) return;
    room.openMic = Boolean(openMic);
    store.scheduleSave();
    io.to(roomId).emit('room:updated', buildPublicRoom(room));
    emitRoomSystem(
      roomId,
      room.openMic
        ? `🎙️ ${actor.displayName} enabled Open Mic mode.`
        : `✋ ${actor.displayName} enabled Moderated Mic queue.`
    );
  });

  // Private Whispers / Direct Messages
  socket.on('pm:send', ({ toUserId, text } = {}, ack) => {
    const sender = getUserById(socket.userId);
    const recipient = getUserById(toUserId);
    const clean = String(text || '').trim().slice(0, 600);
    if (!sender || !recipient || !clean) return ack?.({ ok: false });
    const msg = {
      id: `pm-${uuidv4()}`,
      fromId: sender.id,
      fromName: sender.displayName,
      fromUsername: sender.username,
      fromRole: sender.role,
      fromColor: sender.avatarColor,
      toId: recipient.id,
      toName: recipient.displayName,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    store.data.privateMessages.push(msg);
    if (store.data.privateMessages.length > 1000) {
      store.data.privateMessages = store.data.privateMessages.slice(-1000);
    }
    store.scheduleSave();
    const senderSockets = userSockets.get(sender.id);
    if (senderSockets) {
      for (const sid of senderSockets) io.to(sid).emit('pm:message', msg);
    }
    const recSockets = userSockets.get(recipient.id);
    if (recSockets) {
      for (const sid of recSockets) io.to(sid).emit('pm:message', msg);
    }
    ack?.({ ok: true, message: msg });
  });

  socket.on('disconnect', () => {
    for (const roomId of [...joinedRooms]) {
      leaveRoomInternal(roomId);
    }
    const sSet = userSockets.get(user.id);
    if (sSet) {
      sSet.delete(socket.id);
      if (sSet.size === 0) userSockets.delete(user.id);
    }
    io.emit('directory:stats', { totalOnline: getOnlineUserCount() });
  });
});

// Serve built client in production
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send(
      '<h1>RoomTalk Server Running</h1><p>Start the Vite client with <code>npm run dev</code> or build it with <code>npm run build</code>.</p>'
    );
  });
}

server.listen(PORT, () => {
  console.log(`\n🚀 RoomTalk server listening on http://localhost:${PORT}`);
  console.log(`   Seeded categories: ${store.data.categories.length}`);
  console.log(`   Seeded rooms:      ${store.data.rooms.length}`);
  console.log(`   Seeded accounts:   superadmin / redadmin / roomhost / alex / maya / djmarco\n`);
});
