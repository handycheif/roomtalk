import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function nowIso(offsetMinutes = 0) {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function createSeedData() {
  const superAdminId = 'u-superadmin';
  const redAdminId = 'u-redadmin';
  const hostId = 'u-roomhost';
  const alexId = 'u-alex';
  const mayaId = 'u-maya';
  const djId = 'u-djmarco';

  const categories = [
    { id: 'cat-general', name: 'General & Social', icon: '💬', description: 'Friendly hangouts, daily chat, and meeting new pals.', order: 1 },
    { id: 'cat-music', name: 'Music & Karaoke', icon: '🎤', description: 'Live singers, DJ sets, jam sessions, and karaoke stages.', order: 2 },
    { id: 'cat-entertainment', name: 'Movies & Entertainment', icon: '🎬', description: 'Watch-party chat, pop culture, comedy, and trivia.', order: 3 },
    { id: 'cat-gaming', name: 'Gaming & Tech', icon: '🎮', description: 'PC/console gaming, coding, gadgets, and streaming talk.', order: 4 },
    { id: 'cat-sports', name: 'Sports & Fitness', icon: '🏆', description: 'Live game talk, fantasy leagues, MMA, and fitness.', order: 5 },
    { id: 'cat-news', name: 'News, Politics & Debate', icon: '🗞️', description: 'Current events, open mic debates, and world commentary.', order: 6 },
    { id: 'cat-languages', name: 'Languages & Cultures', icon: '🌍', description: 'Practice languages and connect across every time zone.', order: 7 },
    { id: 'cat-romance', name: 'Romance & Dating', icon: '💘', description: 'Singles mixers, flirting, and late-night chemistry.', order: 8 },
    { id: 'cat-latenight', name: 'Late Night Lounge', icon: '🌙', description: 'After-hours chill rooms, storytelling, and adult talk.', order: 9 },
    { id: 'cat-wellness', name: 'Spiritual & Wellness', icon: '🌿', description: 'Mindfulness, motivation, recovery, and support circles.', order: 10 },
    { id: 'cat-creative', name: 'Art & Creative', icon: '🎨', description: 'Digital art, photography, writing, and live sketches.', order: 11 },
  ];

  const users = [
    {
      id: superAdminId,
      username: 'superadmin',
      displayName: 'Victoria Vance',
      email: 'super@roomtalk.local',
      passwordHash: hashPassword('Super123!'),
      role: 'super_admin',
      avatarColor: '#7c3aed',
      bio: 'Platform Founder & Super Admin. Keep rooms fun, safe, and respectful!',
      country: 'US',
      coins: 10000,
      diamonds: 4200,
      totalGifted: 3150,
      totalReceived: 1850,
      ageVerified: true,
      banned: false,
      banReason: '',
      createdAt: nowIso(-10000),
      status: 'online',
      statusMessage: 'Managing RoomTalk HQ',
    },
    {
      id: redAdminId,
      username: 'redadmin',
      displayName: 'Marcus Reid',
      email: 'red@roomtalk.local',
      passwordHash: hashPassword('Red123!'),
      role: 'red_admin',
      avatarColor: '#dc2626',
      bio: 'Official RoomTalk Red Admin. On patrol across G, R & A rooms.',
      country: 'CA',
      coins: 5000,
      diamonds: 1900,
      totalGifted: 1400,
      totalReceived: 920,
      ageVerified: true,
      banned: false,
      banReason: '',
      createdAt: nowIso(-8000),
      status: 'online',
      statusMessage: 'Here to help — ping me anytime',
    },
    {
      id: hostId,
      username: 'roomhost',
      displayName: 'Elena Cruz',
      email: 'host@roomtalk.local',
      passwordHash: hashPassword('Host123!'),
      role: 'vip',
      avatarColor: '#0ea5e9',
      bio: 'Host of Central Lounge & Karaoke Nights. Raise your hand for the mic!',
      country: 'US',
      coins: 2500,
      diamonds: 1350,
      totalGifted: 880,
      totalReceived: 2100,
      ageVerified: true,
      banned: false,
      banReason: '',
      createdAt: nowIso(-6000),
      status: 'online',
      statusMessage: 'Open mic nights live now!',
    },
    {
      id: alexId,
      username: 'alex',
      displayName: 'Alex Mercer',
      email: 'alex@roomtalk.local',
      passwordHash: hashPassword('User123!'),
      role: 'member',
      avatarColor: '#10b981',
      bio: 'Coffee, indie rock, and late-night trivia.',
      country: 'UK',
      coins: 1200,
      diamonds: 180,
      totalGifted: 225,
      totalReceived: 120,
      ageVerified: false,
      banned: false,
      banReason: '',
      createdAt: nowIso(-4000),
      status: 'online',
      statusMessage: 'Ready to chat',
    },
    {
      id: mayaId,
      username: 'maya',
      displayName: 'Maya Lin',
      email: 'maya@roomtalk.local',
      passwordHash: hashPassword('User123!'),
      role: 'member',
      avatarColor: '#ec4899',
      bio: 'Singer, gamer, and gift collector.',
      country: 'AU',
      coins: 1200,
      diamonds: 360,
      totalGifted: 190,
      totalReceived: 450,
      ageVerified: false,
      banned: false,
      banReason: '',
      createdAt: nowIso(-3500),
      status: 'online',
      statusMessage: 'Drop a mic song request!',
    },
    {
      id: djId,
      username: 'djmarco',
      displayName: 'DJ Marco',
      email: 'marco@roomtalk.local',
      passwordHash: hashPassword('User123!'),
      role: 'vip',
      avatarColor: '#f59e0b',
      bio: 'Spinning house, throwback jams, and chill lo-fi.',
      country: 'ES',
      coins: 1800,
      diamonds: 980,
      totalGifted: 540,
      totalReceived: 1450,
      ageVerified: true,
      banned: false,
      banReason: '',
      createdAt: nowIso(-2900),
      status: 'online',
      statusMessage: 'Next DJ set at the top of the hour',
    },
  ];

  const rooms = [
    {
      id: 'room-central-lounge',
      name: 'RoomTalk Central Lounge',
      topic: 'Welcome everyone! Friendly chat, cams & open mic icebreakers.',
      welcomeMessage: 'Respect everyone on the mic. Raise your hand to speak or hop on cam to say hello!',
      categoryId: 'cat-general',
      rating: 'G',
      ownerId: hostId,
      roomAdmins: [hostId],
      locked: false,
      password: '',
      maxUsers: 100,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: true,
      createdAt: nowIso(-5000),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-coffee-morning',
      name: 'Coffee & Daily Check-In',
      topic: 'Grab a cup, share your morning wins, and meet friendly regulars.',
      welcomeMessage: 'Good vibes only! Share where you are tuning in from.',
      categoryId: 'cat-general',
      rating: 'G',
      ownerId: superAdminId,
      roomAdmins: [hostId],
      locked: false,
      password: '',
      maxUsers: 75,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-4200),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-karaoke-stars',
      name: 'Karaoke Stars Live',
      topic: 'Singers on stage 24/7! Drop a Rose or Golden Mic for performers.',
      welcomeMessage: 'Raise your hand to join the singer queue. Cheer loudly with reactions!',
      categoryId: 'cat-music',
      rating: 'G',
      ownerId: djId,
      roomAdmins: [djId, hostId],
      locked: false,
      password: '',
      maxUsers: 120,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: false,
      featured: true,
      createdAt: nowIso(-4800),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-house-dj-club',
      name: 'Sunset House & Vinyl DJ Set',
      topic: 'Deep house, funk & classic club mixes — turn up your speakers!',
      welcomeMessage: 'Welcome to the booth! Request tracks in text chat.',
      categoryId: 'cat-music',
      rating: 'R',
      ownerId: djId,
      roomAdmins: [djId],
      locked: false,
      password: '',
      maxUsers: 100,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: false,
      featured: true,
      createdAt: nowIso(-4100),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-movie-buffs',
      name: 'Movie Buffs & Trivia',
      topic: 'Spoiler-free reviews, Oscar picks & Friday night trivia rounds.',
      welcomeMessage: 'No spoilers without warning! Drop your top 3 movies in chat.',
      categoryId: 'cat-entertainment',
      rating: 'G',
      ownerId: hostId,
      roomAdmins: [hostId],
      locked: false,
      password: '',
      maxUsers: 80,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-3600),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-comedy-roast',
      name: 'Stand-Up & Roast Arena',
      topic: 'Unfiltered comedy open mic — thick skin recommended! (18+)',
      welcomeMessage: 'Keep it funny, never hateful. 18+ language allowed inside.',
      categoryId: 'cat-entertainment',
      rating: 'R',
      ownerId: redAdminId,
      roomAdmins: [redAdminId, hostId],
      locked: false,
      password: '',
      maxUsers: 80,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: false,
      featured: false,
      createdAt: nowIso(-3000),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-gamers-hub',
      name: 'PC & Console Gamers Hub',
      topic: 'LFG squads, esports recaps, Steam deals & hardware talk.',
      welcomeMessage: 'Share what you are playing tonight!',
      categoryId: 'cat-gaming',
      rating: 'G',
      ownerId: alexId,
      roomAdmins: [alexId],
      locked: false,
      password: '',
      maxUsers: 100,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: true,
      createdAt: nowIso(-3300),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-sports-bar',
      name: 'Overtime Sports Bar',
      topic: 'NFL, NBA, Soccer, UFC & live game reactions.',
      welcomeMessage: 'Friendly trash talk is welcome — Red Admins monitor fair play.',
      categoryId: 'cat-sports',
      rating: 'R',
      ownerId: hostId,
      roomAdmins: [hostId],
      locked: false,
      password: '',
      maxUsers: 120,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-2800),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-open-debate',
      name: 'Town Hall Open Debate',
      topic: 'Headlines, policy, tech ethics & two-minute mic turns.',
      welcomeMessage: 'One speaker at a time. Raise hand for a 2-minute rebuttal.',
      categoryId: 'cat-news',
      rating: 'R',
      ownerId: redAdminId,
      roomAdmins: [redAdminId],
      locked: false,
      password: '',
      maxUsers: 100,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: false,
      featured: false,
      createdAt: nowIso(-2600),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-polyglot',
      name: 'World Languages Café',
      topic: 'Practice English, Spanish, French, Japanese & more with natives!',
      welcomeMessage: 'Be patient with learners — everyone is welcome on mic.',
      categoryId: 'cat-languages',
      rating: 'G',
      ownerId: mayaId,
      roomAdmins: [mayaId],
      locked: false,
      password: '',
      maxUsers: 90,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-2400),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-singles-mixer',
      name: 'Cams & Singles Mixer',
      topic: 'Meet someone new! Friendly flirting, icebreakers & cam intros.',
      welcomeMessage: '18+ only. Respect boundaries — ask before sending a PM.',
      categoryId: 'cat-romance',
      rating: 'R',
      ownerId: hostId,
      roomAdmins: [hostId],
      locked: false,
      password: '',
      maxUsers: 80,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-2200),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-after-dark-adult',
      name: 'After Dark Confessions (18+)',
      topic: 'Adults-only late night banter, spicy trivia & open cams.',
      welcomeMessage: 'STRICTLY 18+ ADULT ROOM. Consent and respect required at all times.',
      categoryId: 'cat-romance',
      rating: 'A',
      ownerId: hostId,
      roomAdmins: [hostId, redAdminId],
      locked: false,
      password: '',
      maxUsers: 60,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: false,
      featured: false,
      createdAt: nowIso(-1900),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-midnight-velvet',
      name: 'Midnight Velvet Lounge (18+)',
      topic: 'Adult storytelling, uncut humor & night owls on cam.',
      welcomeMessage: 'You confirmed 18+. Follow platform rules — Red Admins drop in periodically.',
      categoryId: 'cat-latenight',
      rating: 'A',
      ownerId: redAdminId,
      roomAdmins: [redAdminId],
      locked: false,
      password: '',
      maxUsers: 50,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-1700),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-night-owls',
      name: 'Insomniacs & Chill Beats',
      topic: 'Cant sleep? Hang out with chill stories and quiet voices.',
      welcomeMessage: 'Soft voices, cozy lighting, no stress.',
      categoryId: 'cat-latenight',
      rating: 'G',
      ownerId: mayaId,
      roomAdmins: [mayaId],
      locked: false,
      password: '',
      maxUsers: 65,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-1500),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-mindfulness',
      name: 'Calm Mind & Motivation',
      topic: 'Daily gratitude, mindfulness breaks & supportive listening.',
      welcomeMessage: 'Take a deep breath — glad you are here.',
      categoryId: 'cat-wellness',
      rating: 'G',
      ownerId: superAdminId,
      roomAdmins: [superAdminId],
      locked: false,
      password: '',
      maxUsers: 60,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-1400),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-sketch-studio',
      name: 'Creators & Sketch Studio',
      topic: 'Share screen, paint live, critique art & swap creative tips.',
      welcomeMessage: 'Constructive feedback only! Feel free to screen-share your canvas.',
      categoryId: 'cat-creative',
      rating: 'G',
      ownerId: mayaId,
      roomAdmins: [mayaId],
      locked: false,
      password: '',
      maxUsers: 60,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-1200),
      bannedUsers: [],
      mutedUsers: [],
    },
    {
      id: 'room-admin-vip-lock',
      name: 'VIP Staff Briefing Room',
      topic: 'Locked room for Super Admin & Red Admin coordination.',
      welcomeMessage: 'Password-protected room. Red Admins & Super Admin can bypass locks.',
      categoryId: 'cat-general',
      rating: 'G',
      ownerId: superAdminId,
      roomAdmins: [superAdminId, redAdminId],
      locked: true,
      password: 'staff',
      maxUsers: 25,
      voiceEnabled: true,
      videoEnabled: true,
      giftsEnabled: true,
      openMic: true,
      featured: false,
      createdAt: nowIso(-1100),
      bannedUsers: [],
      mutedUsers: [],
    },
  ];

  const messages = {
    'room-central-lounge': [
      {
        id: 'm-seed-1',
        roomId: 'room-central-lounge',
        type: 'system',
        text: 'Welcome to RoomTalk Central Lounge! Click "Start Cam" or "Raise Hand" to join the voice stage.',
        createdAt: nowIso(-20),
      },
      {
        id: 'm-seed-2',
        roomId: 'room-central-lounge',
        type: 'chat',
        userId: hostId,
        username: 'roomhost',
        displayName: 'Elena Cruz',
        role: 'room_admin',
        avatarColor: '#0ea5e9',
        text: 'Hey everyone! Welcome to the new room directory. Check out the Music & Karaoke rooms or grab a gift from the store! 🎉',
        createdAt: nowIso(-12),
      },
      {
        id: 'm-seed-3',
        roomId: 'room-central-lounge',
        type: 'chat',
        userId: redAdminId,
        username: 'redadmin',
        displayName: 'Marcus Reid',
        role: 'red_admin',
        avatarColor: '#dc2626',
        text: 'Red Admins are online around the clock. Enjoy G, R, and A (18+) rooms safely!',
        createdAt: nowIso(-8),
      },
      {
        id: 'm-seed-4',
        roomId: 'room-central-lounge',
        type: 'gift',
        senderId: superAdminId,
        senderName: 'Victoria Vance',
        senderUsername: 'superadmin',
        senderRole: 'super_admin',
        recipientId: hostId,
        recipientName: 'Elena Cruz',
        giftId: 'golden-mic',
        giftName: 'Golden Mic',
        giftEmoji: '🎤',
        price: 150,
        note: 'Amazing job hosting tonight!',
        createdAt: nowIso(-5),
      },
    ],
    'room-karaoke-stars': [
      {
        id: 'm-seed-k1',
        roomId: 'room-karaoke-stars',
        type: 'system',
        text: 'Mic queue is moderated. Raise your hand to get called up to the stage!',
        createdAt: nowIso(-15),
      },
      {
        id: 'm-seed-k2',
        roomId: 'room-karaoke-stars',
        type: 'chat',
        userId: djId,
        username: 'djmarco',
        displayName: 'DJ Marco',
        role: 'room_admin',
        avatarColor: '#f59e0b',
        text: 'Drop your favorite song request and hit the 🔥 reaction button!',
        createdAt: nowIso(-6),
      },
    ],
  };

  const transactions = [
    {
      id: 'tx-seed-1',
      type: 'purchase',
      userId: superAdminId,
      description: 'Purchased Royal Vault (8,000 + 2,000 bonus coins)',
      amount: 10000,
      balanceAfter: 10000,
      createdAt: nowIso(-1000),
    },
    {
      id: 'tx-seed-2',
      type: 'gift_sent',
      userId: superAdminId,
      recipientId: hostId,
      giftId: 'golden-mic',
      giftName: 'Golden Mic',
      description: 'Sent Golden Mic to Elena Cruz in RoomTalk Central Lounge',
      amount: -150,
      balanceAfter: 9850,
      createdAt: nowIso(-5),
    },
    {
      id: 'tx-seed-3',
      type: 'gift_received',
      userId: hostId,
      senderId: superAdminId,
      giftId: 'golden-mic',
      giftName: 'Golden Mic',
      description: 'Received Golden Mic from Victoria Vance (+90 bonus coins)',
      amount: 90,
      balanceAfter: 2500,
      createdAt: nowIso(-5),
    },
  ];

  const auditLogs = [
    {
      id: 'aud-seed-1',
      action: 'PLATFORM_INIT',
      actorName: 'System',
      actorRole: 'super_admin',
      details: 'RoomTalk seeded with 11 categories, 17 G/R/A rooms, and role hierarchy.',
      createdAt: nowIso(-100),
    },
  ];

  return {
    jwtSecret: crypto.randomBytes(48).toString('hex'),
    categories,
    users,
    rooms,
    messages,
    privateMessages: [],
    transactions,
    reports: [],
    auditLogs,
    announcements: [
      {
        id: 'ann-1',
        text: 'Welcome to RoomTalk! Try the Voice & Video stage, Room Emojis, and the Virtual Gift Shop.',
        actorName: 'Victoria Vance',
        createdAt: nowIso(-30),
      },
    ],
  };
}

class Store {
  constructor() {
    this.data = null;
    this.saveTimer = null;
    this.load();
  }

  load() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        this.data = JSON.parse(raw);
        if (!this.data.jwtSecret) {
          this.data.jwtSecret = crypto.randomBytes(48).toString('hex');
          this.saveNow();
        }
        return;
      } catch (err) {
        console.error('Failed to read store.json, reseeding:', err.message);
      }
    }
    this.data = createSeedData();
    this.saveNow();
  }

  saveNow() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, STORE_PATH);
    } catch (err) {
      console.error('Failed to save store:', err);
    }
  }

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 200);
  }

  addAudit(actor, action, details) {
    this.data.auditLogs.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      actorId: actor?.id || 'system',
      actorName: actor?.displayName || actor?.username || 'System',
      actorRole: actor?.role || 'system',
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.data.auditLogs.length > 250) {
      this.data.auditLogs.length = 250;
    }
    this.scheduleSave();
  }

  pushMessage(roomId, msg) {
    if (!this.data.messages[roomId]) this.data.messages[roomId] = [];
    this.data.messages[roomId].push(msg);
    if (this.data.messages[roomId].length > 200) {
      this.data.messages[roomId] = this.data.messages[roomId].slice(-200);
    }
    this.scheduleSave();
    return msg;
  }
}

export const store = new Store();
