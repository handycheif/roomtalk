import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Coins,
  Globe,
  LogOut,
  Megaphone,
  MessageSquare,
  Mic,
  Moon,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import AuthScreen from './components/AuthScreen.jsx';
import DirectoryView from './components/DirectoryView.jsx';
import RoomView from './components/RoomView.jsx';
import AdminConsole from './components/AdminConsole.jsx';
import PmDrawer from './components/PmDrawer.jsx';
import {
  AgeGateModal,
  CreateRoomModal,
  GiftStoreModal,
  PasswordModal,
  ProfileModal,
  ReportModal,
} from './components/Modals.jsx';
import { Avatar, RatingBadge, RoleBadge } from './components/RoleBadge.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('roomtalk_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [catalog, setCatalog] = useState({ gifts: [], coinPackages: [], emojiGroups: [], quickReactions: [] });
  const [categories, setCategories] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [totalOnline, setTotalOnline] = useState(1);

  // Directory filters
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('ALL');
  const [showAdult, setShowAdult] = useState(false);
  const [hasCamsOnly, setHasCamsOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('users');

  // Open rooms (multi-tab Paltalk experience!)
  const [openRooms, setOpenRooms] = useState([]); // Array<room>
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | roomId
  const [roomMessages, setRoomMessages] = useState({}); // roomId -> Message[]
  const [roomRosters, setRoomRosters] = useState({}); // roomId -> Member[]
  const [roomReactions, setRoomReactions] = useState({}); // roomId -> Reaction[]
  const [giftBanners, setGiftBanners] = useState({}); // roomId -> GiftMsg

  // Notifications & banners
  const [announcement, setAnnouncement] = useState(null);
  const [toast, setToast] = useState(null);
  const [unreadPm, setUnreadPm] = useState(0);

  // Modals & drawers
  const [pendingAgeRoom, setPendingAgeRoom] = useState(null);
  const [pendingPasswordRoom, setPendingPasswordRoom] = useState(null);
  const [passwordError, setPasswordError] = useState('');
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [giftModal, setGiftModal] = useState(null); // { tab, recipient }
  const [showProfile, setShowProfile] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [pmOpen, setPmOpen] = useState(false);
  const [pmPeer, setPmPeer] = useState(null);
  const [reportTarget, setReportTarget] = useState(null); // { room, user }

  const socketRef = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('roomtalk_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  const showToast = useCallback((text, tone = 'info') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Load catalog & check existing session
  useEffect(() => {
    api('/api/catalog')
      .then((c) => {
        setCatalog(c);
        if (c.announcements?.[0]) setAnnouncement(c.announcements[0]);
      })
      .catch(() => {});

    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(''))
      .finally(() => setAuthChecking(false));
  }, []);

  const fetchDirectory = useCallback(async () => {
    try {
      const catRes = await api('/api/categories');
      setCategories(catRes.categories || []);
      setTotalOnline(catRes.totalOnline ?? 1);

      const params = new URLSearchParams();
      if (selectedCategory === 'featured') params.set('featured', 'true');
      else if (selectedCategory !== 'all') params.set('categoryId', selectedCategory);
      if (ratingFilter !== 'ALL') params.set('rating', ratingFilter);
      if (showAdult || ratingFilter === 'A') params.set('showAdult', 'true');
      if (hasCamsOnly) params.set('hasCams', 'true');
      if (search.trim()) params.set('search', search.trim());
      params.set('sort', sort);

      const roomRes = await api(`/api/rooms?${params.toString()}`);
      setRooms(roomRes.rooms || []);
    } catch {
      // ignore transient error
    }
  }, [selectedCategory, ratingFilter, showAdult, hasCamsOnly, search, sort]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  // Connect Socket.IO once authenticated
  useEffect(() => {
    if (!user) return undefined;
    const token = getToken();
    const socket = io('/', { auth: { token } });
    socketRef.current = socket;

    socket.on('directory:changed', fetchDirectory);

    socket.on('directory:stats', ({ roomId, liveCount, camCount, micCount, totalOnline: online }) => {
      if (typeof online === 'number') setTotalOnline(online);
      if (roomId) {
        setRooms((prev) =>
          prev.map((r) => (r.id === roomId ? { ...r, liveCount, camCount, micCount } : r))
        );
      }
    });

    socket.on('room:roster', ({ roomId, roster, room }) => {
      setRoomRosters((prev) => ({ ...prev, [roomId]: roster }));
      if (room) {
        setOpenRooms((prev) => prev.map((r) => (r.id === roomId ? room : r)));
      }
    });

    socket.on('room:updated', (room) => {
      setOpenRooms((prev) => prev.map((r) => (r.id === room.id ? room : r)));
      setRooms((prev) => prev.map((r) => (r.id === room.id ? room : r)));
    });

    socket.on('room:message', (msg) => {
      setRoomMessages((prev) => ({
        ...prev,
        [msg.roomId]: [...(prev[msg.roomId] || []), msg].slice(-200),
      }));
    });

    socket.on('room:reaction', (rx) => {
      const enriched = { ...rx, left: 10 + Math.random() * 80 };
      setRoomReactions((prev) => ({
        ...prev,
        [rx.roomId]: [...(prev[rx.roomId] || []), enriched].slice(-25),
      }));
      setTimeout(() => {
        setRoomReactions((prev) => ({
          ...prev,
          [rx.roomId]: (prev[rx.roomId] || []).filter((item) => item.id !== rx.id),
        }));
      }, 2800);
    });

    socket.on('room:gift', (giftMsg) => {
      setGiftBanners((prev) => ({ ...prev, [giftMsg.roomId]: giftMsg }));
      setTimeout(() => {
        setGiftBanners((prev) => {
          if (prev[giftMsg.roomId]?.id !== giftMsg.id) return prev;
          const next = { ...prev };
          delete next[giftMsg.roomId];
          return next;
        });
      }, 4300);
    });

    socket.on('voice:speaking-update', ({ roomId, userId, isSpeaking }) => {
      setRoomRosters((prev) => ({
        ...prev,
        [roomId]: (prev[roomId] || []).map((m) =>
          m.id === userId ? { ...m, isSpeaking } : m
        ),
      }));
    });

    socket.on('room:kicked', ({ roomId, roomName, by, reason }) => {
      setOpenRooms((prev) => prev.filter((r) => r.id !== roomId));
      setActiveTab((cur) => (cur === roomId ? 'directory' : cur));
      showToast(`Removed from ${roomName} by ${by}: ${reason}`, 'error');
    });

    socket.on('room:closed', ({ roomId, reason }) => {
      setOpenRooms((prev) => prev.filter((r) => r.id !== roomId));
      setActiveTab((cur) => (cur === roomId ? 'directory' : cur));
      showToast(`Room closed: ${reason}`, 'error');
      fetchDirectory();
    });

    socket.on('user:updated', (updated) => {
      setUser(updated);
    });

    socket.on('pm:message', (msg) => {
      if (msg.fromId !== user.id) {
        setUnreadPm((n) => n + 1);
      }
    });

    socket.on('platform:announcement', (ann) => {
      setAnnouncement(ann);
      showToast(`Announcement: ${ann.text}`, 'info');
    });

    socket.on('auth:banned', ({ reason }) => {
      showToast(`Account banned: ${reason}`, 'error');
      setToken('');
      setUser(null);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  function attemptJoinRoom(room, opts = {}) {
    if (!room || !socketRef.current) return;
    if (openRooms.some((r) => r.id === room.id)) {
      setActiveTab(room.id);
      return;
    }

    const isRedOrSuper = ['red_admin', 'super_admin'].includes(user.role);
    if ((room.rating === 'A' || room.rating === 'R') && !user.ageVerified && !opts.ageConfirmed && !isRedOrSuper) {
      setPendingAgeRoom(room);
      return;
    }

    socketRef.current.emit(
      'room:join',
      { roomId: room.id, password: opts.password, ageConfirmed: opts.ageConfirmed },
      (res) => {
        if (!res?.ok) {
          if (res?.error === 'AGE_GATE_REQUIRED') {
            setPendingAgeRoom(room);
          } else if (res?.error === 'PASSWORD_REQUIRED') {
            setPasswordError(opts.password ? 'Incorrect password.' : '');
            setPendingPasswordRoom(room);
          } else {
            showToast(res?.error || 'Could not join room.', 'error');
          }
          return;
        }
        setPendingAgeRoom(null);
        setPendingPasswordRoom(null);
        setPasswordError('');
        setOpenRooms((prev) => (prev.some((r) => r.id === res.room.id) ? prev : [...prev, res.room]));
        setRoomMessages((prev) => ({ ...prev, [res.room.id]: res.messages || [] }));
        setRoomRosters((prev) => ({ ...prev, [res.room.id]: res.roster || [] }));
        setActiveTab(res.room.id);
      }
    );
  }

  function leaveRoom(roomId) {
    socketRef.current?.emit('room:leave', { roomId });
    setOpenRooms((prev) => {
      const next = prev.filter((r) => r.id !== roomId);
      if (activeTab === roomId) {
        setActiveTab(next.length ? next[next.length - 1].id : 'directory');
      }
      return next;
    });
  }

  function handleLogout() {
    socketRef.current?.disconnect();
    setToken('');
    setUser(null);
    setOpenRooms([]);
    setActiveTab('directory');
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-brand-600 mx-auto flex items-center justify-center animate-pulse">
            <Mic className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-300">Loading RoomTalk...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(loggedInUser) => {
          setUser(loggedInUser);
          fetchDirectory();
        }}
      />
    );
  }

  const activeRoom = openRooms.find((r) => r.id === activeTab) || null;
  const isRedOrSuper = ['red_admin', 'super_admin'].includes(user.role);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Top Messenger Bar */}
      <header className="h-14 px-3 sm:px-4 bg-gradient-to-r from-brand-800 via-brand-700 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0 shadow-md z-20">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setActiveTab('directory')}
            className="flex items-center gap-2 hover:opacity-90 transition"
          >
            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Mic className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="text-left leading-tight">
              <div className="text-sm font-extrabold tracking-tight">RoomTalk</div>
              <div className="text-[10px] text-blue-200 hidden sm:block">
                {totalOnline} online
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Coin Wallet Pill */}
          <button
            onClick={() => setGiftModal({ tab: 'buy', recipient: null })}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-extrabold transition"
            title="Open Coin Store & Gift Shop"
          >
            <Coins className="w-3.5 h-3.5 text-amber-300" />
            <span>{(user.coins || 0).toLocaleString()}</span>
            <span className="hidden md:inline text-[10px] text-amber-100/90">+ Buy</span>
          </button>

          {/* Whispers / PMs */}
          <button
            onClick={() => {
              setPmOpen(true);
              setUnreadPm(0);
            }}
            className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
            title="Private Whispers"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadPm > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                {unreadPm}
              </span>
            )}
          </button>

          {/* Admin Console (Red Admin & Super Admin) */}
          {isRedOrSuper && (
            <button
              onClick={() => setShowAdmin(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm transition ${
                user.role === 'super_admin'
                  ? 'bg-purple-600 hover:bg-purple-500 border border-purple-300/40'
                  : 'bg-red-600 hover:bg-red-500 border border-red-300/40'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {user.role === 'super_admin' ? 'Super Admin' : 'Red Admin'}
              </span>
            </button>
          )}

          {/* Theme Toggle */}
          <button
            onClick={() => setDark((v) => !v)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
            title="Toggle Light / Dark Mode"
          >
            {dark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Profile */}
          <button
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full bg-white/10 hover:bg-white/20 transition"
            title="Edit Profile"
          >
            <Avatar name={user.displayName} color={user.avatarColor} size="xs" online role={user.role} />
            <span className="hidden md:inline text-xs font-bold truncate max-w-[110px]">
              {user.displayName}
            </span>
            <span className="hidden lg:inline">
              <RoleBadge role={user.role} size="xs" />
            </span>
          </button>

          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-600/80 transition"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Global Announcement Ticker */}
      {announcement && (
        <div className="px-4 py-1.5 bg-amber-100 dark:bg-amber-950/70 border-b border-amber-200 dark:border-amber-900/70 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <Megaphone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">
              <strong>{announcement.actorName}:</strong> {announcement.text}
            </span>
          </div>
          <button onClick={() => setAnnouncement(null)} className="text-amber-600 hover:text-amber-900 shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Multi-Room Tab Strip (Classic Paltalk) */}
      <nav className="px-2 pt-1.5 bg-slate-200/80 dark:bg-slate-900 border-b border-slate-300 dark:border-slate-800 flex items-center gap-1 overflow-x-auto shrink-0">
        <button
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-xl text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'directory'
              ? 'bg-white dark:bg-slate-950 text-brand-700 dark:text-brand-300 border-t border-x border-slate-300 dark:border-slate-800'
              : 'text-slate-600 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-800/60'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          Directory
        </button>

        {openRooms.map((r) => {
          const active = activeTab === r.id;
          return (
            <div
              key={r.id}
              onClick={() => setActiveTab(r.id)}
              className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                active
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white border-t border-x border-slate-300 dark:border-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/50 dark:hover:bg-slate-800/60'
              }`}
            >
              <RatingBadge rating={r.rating} size="xs" />
              <span className="max-w-[140px] truncate">{r.name}</span>
              <span className="text-[10px] text-emerald-600 font-extrabold">
                {(roomRosters[r.id] || []).length}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  leaveRoom(r.id);
                }}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-500"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeRoom ? (
          <RoomView
            key={activeRoom.id}
            socket={socketRef.current}
            room={activeRoom}
            messages={roomMessages[activeRoom.id] || []}
            roster={roomRosters[activeRoom.id] || []}
            user={user}
            catalog={catalog}
            reactions={roomReactions[activeRoom.id] || []}
            giftBanner={giftBanners[activeRoom.id] || null}
            onLeave={() => leaveRoom(activeRoom.id)}
            onOpenGiftModal={(recipient) => setGiftModal({ tab: 'send', recipient })}
            onOpenSettings={() => setEditingRoom(activeRoom)}
            onOpenWhisper={(peer) => {
              setPmPeer(peer);
              setPmOpen(true);
            }}
            onOpenReport={(targetUser) => setReportTarget({ room: activeRoom, targetUser })}
          />
        ) : (
          <DirectoryView
            categories={categories}
            rooms={rooms}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            ratingFilter={ratingFilter}
            onRatingFilter={(r) => {
              setRatingFilter(r);
              if (r === 'A') setShowAdult(true);
            }}
            showAdult={showAdult}
            onToggleShowAdult={setShowAdult}
            hasCamsOnly={hasCamsOnly}
            onToggleHasCams={() => setHasCamsOnly((v) => !v)}
            search={search}
            onSearch={setSearch}
            sort={sort}
            onSort={setSort}
            onJoinRoom={attemptJoinRoom}
            onOpenCreateRoom={() => setShowCreateRoom(true)}
            totalOnline={totalOnline}
            openRoomIds={openRooms.map((r) => r.id)}
          />
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border ${
              toast.tone === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Modals */}
      {pendingAgeRoom && (
        <AgeGateModal
          room={pendingAgeRoom}
          onConfirm={async () => {
            try {
              const d = await api('/api/auth/verify-age', { method: 'POST' });
              setUser(d.user);
            } catch {
              // continue with one-time confirm
            }
            attemptJoinRoom(pendingAgeRoom, { ageConfirmed: true });
          }}
          onCancel={() => setPendingAgeRoom(null)}
        />
      )}

      {pendingPasswordRoom && (
        <PasswordModal
          room={pendingPasswordRoom}
          error={passwordError}
          onSubmit={(pw) => attemptJoinRoom(pendingPasswordRoom, { password: pw })}
          onCancel={() => {
            setPendingPasswordRoom(null);
            setPasswordError('');
          }}
        />
      )}

      {(showCreateRoom || editingRoom) && (
        <CreateRoomModal
          categories={categories}
          initialRoom={editingRoom}
          onSaved={(savedRoom, isEdit) => {
            setShowCreateRoom(false);
            setEditingRoom(null);
            fetchDirectory();
            if (isEdit) {
              setOpenRooms((prev) => prev.map((r) => (r.id === savedRoom.id ? savedRoom : r)));
              showToast('Room settings saved.');
            } else {
              attemptJoinRoom(savedRoom, { ageConfirmed: savedRoom.rating === 'A' });
            }
          }}
          onClose={() => {
            setShowCreateRoom(false);
            setEditingRoom(null);
          }}
        />
      )}

      {giftModal && (
        <GiftStoreModal
          user={user}
          catalog={catalog}
          initialTab={giftModal.tab}
          room={activeRoom}
          roster={activeRoom ? roomRosters[activeRoom.id] || [] : []}
          preselectedRecipient={giftModal.recipient}
          onUserUpdated={setUser}
          onClose={() => setGiftModal(null)}
        />
      )}

      {showProfile && (
        <ProfileModal
          user={user}
          onUserUpdated={setUser}
          onClose={() => setShowProfile(false)}
        />
      )}

      {showAdmin && isRedOrSuper && (
        <AdminConsole
          user={user}
          onClose={() => setShowAdmin(false)}
          onDirectoryChanged={fetchDirectory}
        />
      )}

      {reportTarget && (
        <ReportModal
          room={reportTarget.room}
          targetUser={reportTarget.targetUser}
          onClose={() => setReportTarget(null)}
        />
      )}

      {pmOpen && (
        <PmDrawer
          socket={socketRef.current}
          user={user}
          peer={pmPeer}
          onSelectPeer={setPmPeer}
          onClose={() => setPmOpen(false)}
        />
      )}
    </div>
  );
}
