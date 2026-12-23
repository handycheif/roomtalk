import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  ChevronDown,
  ChevronUp,
  Flag,
  Gift,
  Hand,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smile,
  UserMinus,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useWebRTC } from '../hooks/useWebRTC.js';
import { Avatar, RatingBadge, RoleBadge, getRoleMeta } from './RoleBadge.jsx';

function VideoTile({ stream, label, role, color, speaking, isLocal, camOn, mutedLocally, onToggleLocalMute, onSpotlight, spotlighted }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasVideo = Boolean(stream && stream.getVideoTracks().length > 0 && camOn);

  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-slate-900 border-2 transition ${
        speaking
          ? 'border-emerald-400 shadow-lg shadow-emerald-500/20'
          : role === 'red_admin'
            ? 'border-red-500/70'
            : role === 'super_admin'
              ? 'border-purple-500/70'
              : 'border-slate-700/80'
      } ${spotlighted ? 'col-span-2 row-span-2 min-h-[220px]' : 'aspect-video min-h-[120px]'}`}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal || mutedLocally}
          className={`w-full h-full object-cover ${isLocal ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 gap-2 p-3">
          <Avatar name={label} color={color} size={spotlighted ? 'xl' : 'lg'} speaking={speaking} role={role} />
          <span className="text-[11px] text-slate-300 font-medium">
            {speaking ? 'Speaking on mic...' : 'Audio / Mic Stage'}
          </span>
          {/* hidden audio element for remote audio-only streams */}
          {!isLocal && stream && (
            <audio
              autoPlay
              muted={mutedLocally}
              ref={(el) => {
                if (el && el.srcObject !== stream) el.srcObject = stream;
              }}
            />
          )}
        </div>
      )}

      {/* Overlay Footer */}
      <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-bold text-white truncate">
            {label}
            {isLocal ? ' (You)' : ''}
          </span>
          <RoleBadge role={role} size="xs" />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!isLocal && (
            <button
              onClick={onToggleLocalMute}
              title={mutedLocally ? 'Unmute user' : 'Mute user locally'}
              className="p-1 rounded-md bg-black/50 hover:bg-black/75 text-white"
            >
              {mutedLocally ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
            </button>
          )}
          <button
            onClick={onSpotlight}
            title={spotlighted ? 'Exit spotlight' : 'Spotlight'}
            className="px-1.5 py-0.5 rounded-md bg-black/50 hover:bg-black/75 text-[10px] font-bold text-white"
          >
            {spotlighted ? 'Shrink' : 'Pin'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RoomView({
  socket,
  room,
  messages,
  roster,
  user,
  catalog,
  reactions,
  giftBanner,
  onLeave,
  onOpenGiftModal,
  onOpenSettings,
  onOpenWhisper,
  onOpenReport,
}) {
  const [text, setText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [emojiTab, setEmojiTab] = useState(catalog.emojiGroups?.[0]?.id || 'smileys');
  const [stageExpanded, setStageExpanded] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [spotlightId, setSpotlightId] = useState(null);
  const [mutedPeers, setMutedPeers] = useState({});
  const [typingUsers, setTypingUsers] = useState({});
  const [chatError, setChatError] = useState('');
  const [showRosterMobile, setShowRosterMobile] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const webrtc = useWebRTC({
    socket,
    roomId: room.id,
    currentUserId: user.id,
    roster,
  });

  const meInRoom = useMemo(() => roster.find((u) => u.id === user.id) || null, [roster, user.id]);
  const myEffectiveRole = meInRoom?.effectiveRole || user.role;
  const isRoomAdminMe = ['room_admin', 'red_admin', 'super_admin'].includes(myEffectiveRole);
  const isRedAdminMe = ['red_admin', 'super_admin'].includes(user.role);

  // Sync local mic with server grant/revoke
  useEffect(() => {
    if (!meInRoom) return;
    if (meInRoom.hasMic && !webrtc.micActive) {
      webrtc.enableMic();
    } else if (!meInRoom.hasMic && webrtc.micActive) {
      webrtc.disableMic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meInRoom?.hasMic]);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Typing listener
  useEffect(() => {
    if (!socket) return;
    const onTyping = ({ roomId, userId, displayName, isTyping }) => {
      if (roomId !== room.id || userId === user.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[userId] = displayName;
        else delete next[userId];
        return next;
      });
    };
    socket.on('room:typing', onTyping);
    return () => socket.off('room:typing', onTyping);
  }, [socket, room.id, user.id]);

  // Stage tiles: everyone with cam on, screen on, or active mic
  const stageMembers = useMemo(() => {
    return roster.filter(
      (m) => m.camOn || m.screenOn || m.hasMic || (m.id === user.id && (webrtc.camActive || webrtc.micActive))
    );
  }, [roster, user.id, webrtc.camActive, webrtc.micActive]);

  const admins = roster.filter((u) => ['super_admin', 'red_admin', 'room_admin'].includes(u.effectiveRole));
  const raisedHands = roster
    .filter((u) => u.handRaised && !u.hasMic)
    .sort((a, b) => (a.handRaisedAt || 0) - (b.handRaisedAt || 0));
  const regularMembers = roster.filter((u) => !['super_admin', 'red_admin', 'room_admin'].includes(u.effectiveRole));

  function sendChat(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setChatError('');
    socket.emit('room:chat', { roomId: room.id, text }, (res) => {
      if (res && !res.ok && res.error) setChatError(res.error);
    });
    setText('');
    setShowEmojiPicker(false);
    socket.emit('room:typing', { roomId: room.id, isTyping: false });
  }

  function handleTextChange(val) {
    setText(val);
    socket?.emit('room:typing', { roomId: room.id, isTyping: val.length > 0 });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket?.emit('room:typing', { roomId: room.id, isTyping: false });
    }, 1500);
  }

  function sendReaction(emoji) {
    socket?.emit('room:reaction', { roomId: room.id, emoji });
  }

  function handleMicButton() {
    setChatError('');
    if (meInRoom?.hasMic) {
      socket.emit('voice:release-mic', { roomId: room.id });
      webrtc.disableMic();
    } else if (room.openMic || isRoomAdminMe) {
      socket.emit('voice:claim-mic', { roomId: room.id }, (res) => {
        if (res && !res.ok && res.error) setChatError(res.error);
      });
    } else if (meInRoom?.handRaised) {
      socket.emit('voice:lower-hand', { roomId: room.id });
    } else {
      socket.emit('voice:raise-hand', { roomId: room.id });
    }
  }

  function canModerate(target) {
    if (!target || target.id === user.id) return false;
    const rank = { member: 1, vip: 2, room_admin: 3, red_admin: 4, super_admin: 5 };
    const myRank = rank[myEffectiveRole] || 1;
    const theirRank = rank[target.effectiveRole] || 1;
    if (myRank < 3) return false;
    if (user.role === 'super_admin') return true;
    return myRank > theirRank;
  }

  const activeEmojiGroup =
    catalog.emojiGroups?.find((g) => g.id === emojiTab) || catalog.emojiGroups?.[0];

  const typingNames = Object.values(typingUsers);

  return (
    <div className="flex flex-col h-full overflow-hidden bg-slate-100 dark:bg-slate-950 relative">
      {/* Room Header Bar */}
      <header className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <RatingBadge rating={room.rating} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {room.name}
              </h2>
              {room.locked && <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {room.categoryIcon} {room.categoryName}
              </span>
              <span
                className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  room.openMic
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                }`}
              >
                {room.openMic ? 'Open Mic' : 'Moderated Mic'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{room.topic}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onOpenGiftModal(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white text-xs font-bold shadow-sm"
          >
            <Gift className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send Gift</span>
          </button>

          <button
            onClick={() => setShowRosterMobile((v) => !v)}
            className="lg:hidden px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
          >
            Users ({roster.length})
          </button>

          <button
            onClick={() => onOpenReport(null)}
            title="Report room to Red Admins"
            className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
          >
            <Flag className="w-4 h-4" />
          </button>

          {isRoomAdminMe && (
            <button
              onClick={onOpenSettings}
              title="Room Settings"
              className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onLeave}
            title="Leave Room"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* Main Split: Stage + Chat | Roster */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Video Stage + Chat */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Full-room Animated Gift Celebration Overlay */}
          {giftBanner && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-40 animate-giftPop">
              <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-pink-600 to-purple-600 text-white shadow-2xl border-2 border-white/40">
                <span className="text-4xl drop-shadow">{giftBanner.giftEmoji}</span>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-100">
                    Gift Celebration!
                  </div>
                  <div className="text-sm font-bold">
                    {giftBanner.senderName} sent <span className="underline">{giftBanner.giftName}</span> to{' '}
                    {giftBanner.recipientName}
                  </div>
                  {giftBanner.note && (
                    <div className="text-xs italic text-white/90">&ldquo;{giftBanner.note}&rdquo;</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Floating Emoji Reactions Layer */}
          <div className="pointer-events-none absolute inset-x-0 bottom-24 h-64 overflow-hidden z-30">
            {reactions.map((rx) => (
              <div
                key={rx.id}
                style={{ left: `${rx.left}%` }}
                className="absolute bottom-0 text-3xl animate-floatUp drop-shadow-md flex flex-col items-center"
              >
                <span>{rx.emoji}</span>
                <span className="text-[9px] font-bold bg-black/50 text-white px-1.5 rounded-full -mt-1">
                  {rx.displayName.split(' ')[0]}
                </span>
              </div>
            ))}
          </div>

          {/* Voice & Video Stage */}
          <section className="bg-slate-900 border-b border-slate-800 shrink-0">
            <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-800/80">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
                <Video className="w-3.5 h-3.5 text-sky-400" />
                <span>Voice &amp; Video Stage</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400">
                  {stageMembers.length} active
                </span>
              </div>
              <button
                onClick={() => setStageExpanded((v) => !v)}
                className="text-slate-400 hover:text-white p-1"
              >
                {stageExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            {stageExpanded && (
              <div className="p-2.5">
                {stageMembers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 py-5 px-4 text-center">
                    <p className="text-xs font-semibold text-slate-300">
                      The stage is open! Click <strong className="text-emerald-400">Take Mic</strong> or{' '}
                      <strong className="text-sky-400">Start Cam</strong> below to go live.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                    {stageMembers.map((m) => {
                      const isLocal = m.id === user.id;
                      const stream = isLocal ? webrtc.localStream : webrtc.remoteStreams[m.id];
                      return (
                        <VideoTile
                          key={m.id}
                          stream={stream}
                          label={m.displayName}
                          role={m.effectiveRole}
                          color={m.avatarColor}
                          speaking={m.isSpeaking}
                          isLocal={isLocal}
                          camOn={isLocal ? webrtc.camActive || webrtc.screenActive : m.camOn || m.screenOn}
                          mutedLocally={Boolean(mutedPeers[m.id])}
                          onToggleLocalMute={() =>
                            setMutedPeers((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                          }
                          spotlighted={spotlightId === m.id}
                          onSpotlight={() => setSpotlightId((cur) => (cur === m.id ? null : m.id))}
                        />
                      );
                    })}
                  </div>
                )}

                {webrtc.mediaError && (
                  <div className="mt-2 px-3 py-1.5 rounded-lg bg-amber-950/80 border border-amber-700/70 text-amber-200 text-[11px] flex items-center justify-between gap-2">
                    <span>{webrtc.mediaError}</span>
                    <button
                      onClick={() => webrtc.setMediaError('')}
                      className="text-amber-300 hover:text-white font-bold"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Voice & Video Controls Bar */}
            <div className="px-3 py-2 bg-slate-950/90 flex flex-wrap items-center gap-2 border-t border-slate-800/80">
              <button
                onClick={handleMicButton}
                disabled={!room.voiceEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  meInRoom?.hasMic
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : meInRoom?.handRaised
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {meInRoom?.hasMic ? (
                  <>
                    <Mic className="w-3.5 h-3.5" /> Release Mic
                  </>
                ) : room.openMic || isRoomAdminMe ? (
                  <>
                    <Mic className="w-3.5 h-3.5" /> Take Mic
                  </>
                ) : meInRoom?.handRaised ? (
                  <>
                    <Hand className="w-3.5 h-3.5" /> Lower Hand
                  </>
                ) : (
                  <>
                    <Hand className="w-3.5 h-3.5" /> Raise Hand
                  </>
                )}
              </button>

              {meInRoom?.hasMic && (
                <>
                  <button
                    onClick={webrtc.toggleMicMute}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      webrtc.micMuted
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-800 text-emerald-400 hover:bg-slate-700'
                    }`}
                  >
                    {webrtc.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {webrtc.micMuted ? 'Unmute' : 'Mute'}
                  </button>
                  {/* Live Audio Meter */}
                  <div className="hidden sm:flex items-center gap-1.5 px-2">
                    <div className="w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${webrtc.micMuted ? 0 : webrtc.audioLevel}%` }}
                        className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-100"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                onClick={webrtc.toggleCam}
                disabled={!room.videoEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  webrtc.camActive
                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {webrtc.camActive ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
                {webrtc.camActive ? 'Stop Cam' : 'Start Cam'}
              </button>

              <button
                onClick={webrtc.toggleScreenShare}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  webrtc.screenActive
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <MonitorUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{webrtc.screenActive ? 'Stop Share' : 'Share Screen'}</span>
              </button>

              {isRoomAdminMe && (
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      socket.emit('mod:toggle-open-mic', {
                        roomId: room.id,
                        openMic: !room.openMic,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 border border-slate-700"
                  >
                    {room.openMic ? 'Switch to Queue' : 'Switch to Open Mic'}
                  </button>
                  <button
                    onClick={() => socket.emit('voice:mute-all', { roomId: room.id })}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-900/70 hover:bg-rose-800 text-[11px] font-bold text-rose-100 border border-rose-700/60"
                  >
                    Mute All
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-white dark:bg-slate-950">
            {room.welcomeMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900/60 text-xs text-brand-900 dark:text-brand-200">
                <span className="font-extrabold uppercase text-[10px] tracking-wider text-brand-600 dark:text-brand-400 mr-2">
                  Welcome
                </span>
                {room.welcomeMessage}
              </div>
            )}

            {messages.map((m) => {
              if (m.type === 'system') {
                return (
                  <div key={m.id} className="text-center py-0.5">
                    <span className="inline-block px-3 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {m.text}
                    </span>
                  </div>
                );
              }
              if (m.type === 'gift') {
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 via-pink-50 to-purple-50 dark:from-amber-950/35 dark:via-pink-950/35 dark:to-purple-950/35 border border-pink-200/80 dark:border-pink-800/50 flex items-center gap-3"
                  >
                    <div className="text-3xl shrink-0">{m.giftEmoji}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className={getRoleMeta(m.senderRole).nameClass}>{m.senderName}</span>
                        <RoleBadge role={m.senderRole} size="xs" />
                        <span className="text-slate-500 dark:text-slate-400">sent</span>
                        <strong className="text-pink-700 dark:text-pink-300">{m.giftName}</strong>
                        <span className="text-slate-500 dark:text-slate-400">to</span>
                        <strong className="text-slate-900 dark:text-white">{m.recipientName}</strong>
                      </div>
                      {m.note && (
                        <p className="text-xs italic text-slate-600 dark:text-slate-300 mt-0.5">
                          &ldquo;{m.note}&rdquo;
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 shrink-0">
                      {m.price} 🪙
                    </span>
                  </div>
                );
              }

              const meta = getRoleMeta(m.role);
              return (
                <div key={m.id} className="flex items-start gap-2.5 group">
                  <Avatar name={m.displayName} color={m.avatarColor} size="sm" role={m.role} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-xs ${meta.nameClass}`}>{m.displayName}</span>
                      <RoleBadge role={m.role} size="xs" />
                      <span className="text-[10px] text-slate-400">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-100 break-words leading-relaxed">
                      {m.text}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Typing Indicator */}
          {typingNames.length > 0 && (
            <div className="px-4 py-1 text-[11px] text-slate-400 italic bg-white dark:bg-slate-950">
              {typingNames.slice(0, 2).join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing...
            </div>
          )}

          {/* Chat Composer + Emoji Bar + Reactions */}
          <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-2.5 relative shrink-0">
            {/* Emoji Picker Popover */}
            {showEmojiPicker && activeEmojiGroup && (
              <div className="absolute bottom-full left-2 mb-2 w-80 max-w-[92vw] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-40">
                <div className="flex items-center gap-1 p-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                  {(catalog.emojiGroups || []).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      title={g.label}
                      onClick={() => setEmojiTab(g.id)}
                      className={`flex-1 py-1 rounded-lg text-base transition ${
                        emojiTab === g.id ? 'bg-white dark:bg-slate-700 shadow-sm' : 'opacity-65 hover:opacity-100'
                      }`}
                    >
                      {g.icon}
                    </button>
                  ))}
                </div>
                <div className="p-2 grid grid-cols-6 gap-1 max-h-48 overflow-y-auto">
                  {activeEmojiGroup.items.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      title={item.code}
                      onClick={() => setText((t) => `${t}${item.emoji}`)}
                      className="text-xl p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      {item.emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Room Reaction Strip */}
            <div className="flex items-center gap-1 mb-2 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                React:
              </span>
              {(catalog.quickReactions || ['🔥', '👏', '❤️', '😂', '🎉', '🙌']).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => sendReaction(emoji)}
                  className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-brand-100 dark:hover:bg-brand-950/60 hover:scale-110 transition text-sm shrink-0"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {chatError && (
              <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-[11px] font-semibold">
                {chatError}
              </div>
            )}

            <form onSubmit={sendChat} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEmojiPicker((v) => !v)}
                className={`p-2 rounded-xl border transition shrink-0 ${
                  showEmojiPicker
                    ? 'bg-amber-50 border-amber-400 text-amber-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Room Emojis"
              >
                <Smile className="w-5 h-5" />
              </button>

              <input
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                disabled={meInRoom?.redDotted && !isRedAdminMe}
                placeholder={
                  meInRoom?.redDotted && !isRedAdminMe
                    ? 'You are red-dotted (muted) in this room.'
                    : `Message ${room.name}...`
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-60"
              />

              <button
                type="button"
                onClick={() => onOpenGiftModal(null)}
                title="Send a Virtual Gift"
                className="p-2 rounded-xl border border-pink-200 dark:border-pink-900 bg-pink-50 dark:bg-pink-950/40 text-pink-600 hover:bg-pink-100 transition shrink-0"
              >
                <Gift className="w-5 h-5" />
              </button>

              <button
                type="submit"
                disabled={!text.trim()}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Panel: Classic Paltalk Room User Roster */}
        <aside
          className={`${
            showRosterMobile ? 'fixed inset-y-0 right-0 z-40 flex shadow-2xl' : 'hidden lg:flex'
          } flex-col w-64 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900`}
        >
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              In Room ({roster.length})
            </span>
            {showRosterMobile && (
              <button
                onClick={() => setShowRosterMobile(false)}
                className="text-xs font-bold text-brand-600"
              >
                Done
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            {/* Raised Hands Queue */}
            {raisedHands.length > 0 && (
              <div>
                <p className="px-2 mb-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <Hand className="w-3 h-3" /> Mic Queue ({raisedHands.length})
                </p>
                <div className="space-y-1">
                  {raisedHands.map((m) => (
                    <div
                      key={`q-${m.id}`}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-900/60"
                    >
                      <span className="text-xs font-semibold truncate">{m.displayName}</span>
                      {isRoomAdminMe && (
                        <button
                          onClick={() =>
                            socket.emit('voice:grant-mic', {
                              roomId: room.id,
                              targetUserId: m.id,
                            })
                          }
                          className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shrink-0"
                        >
                          Give Mic
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admins Section */}
            {admins.length > 0 && (
              <div>
                <p className="px-2 mb-1 text-[10px] font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400">
                  Admins on Duty ({admins.length})
                </p>
                <div className="space-y-0.5">
                  {admins.map((m) => (
                    <RosterRow
                      key={m.id}
                      member={m}
                      selected={selectedUser?.id === m.id}
                      onClick={() => setSelectedUser(selectedUser?.id === m.id ? null : m)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Members Section */}
            <div>
              <p className="px-2 mb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Members ({regularMembers.length})
              </p>
              <div className="space-y-0.5">
                {regularMembers.map((m) => (
                  <RosterRow
                    key={m.id}
                    member={m}
                    selected={selectedUser?.id === m.id}
                    onClick={() => setSelectedUser(selectedUser?.id === m.id ? null : m)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Selected User Action Card (Whisper / Gift / Admin Controls) */}
          {selectedUser && (
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 space-y-2">
              <div className="flex items-center gap-2">
                <Avatar name={selectedUser.displayName} color={selectedUser.avatarColor} size="sm" role={selectedUser.effectiveRole} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className={`text-xs truncate ${getRoleMeta(selectedUser.effectiveRole).nameClass}`}>
                      {selectedUser.displayName}
                    </span>
                    <RoleBadge role={selectedUser.effectiveRole} size="xs" />
                  </div>
                  <p className="text-[10px] text-slate-500 truncate">@{selectedUser.username}</p>
                </div>
                <button
                  onClick={() => setSelectedUser(null)}
                  className="text-slate-400 hover:text-slate-700 text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {selectedUser.id !== user.id && (
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                  <button
                    onClick={() => {
                      onOpenWhisper(selectedUser);
                      setSelectedUser(null);
                    }}
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-brand-400"
                  >
                    <MessageSquare className="w-3 h-3" /> Whisper
                  </button>
                  <button
                    onClick={() => {
                      onOpenGiftModal(selectedUser);
                      setSelectedUser(null);
                    }}
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-pink-50 dark:bg-pink-950/50 border border-pink-200 dark:border-pink-800 text-pink-600 dark:text-pink-300"
                  >
                    <Gift className="w-3 h-3" /> Gift
                  </button>

                  {isRoomAdminMe && (
                    <button
                      onClick={() => {
                        socket.emit(
                          selectedUser.hasMic ? 'voice:revoke-mic' : 'voice:grant-mic',
                          { roomId: room.id, targetUserId: selectedUser.id }
                        );
                        setSelectedUser(null);
                      }}
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                    >
                      <Mic className="w-3 h-3" /> {selectedUser.hasMic ? 'Drop Mic' : 'Give Mic'}
                    </button>
                  )}

                  {canModerate(selectedUser) && (
                    <>
                      <button
                        onClick={() => {
                          socket.emit('mod:red-dot', {
                            roomId: room.id,
                            targetUserId: selectedUser.id,
                            muted: !selectedUser.redDotted,
                          });
                          setSelectedUser(null);
                        }}
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        {selectedUser.redDotted ? 'Un-Dot' : 'Red-Dot'}
                      </button>

                      <button
                        onClick={() => {
                          socket.emit('mod:kick', {
                            roomId: room.id,
                            targetUserId: selectedUser.id,
                          });
                          setSelectedUser(null);
                        }}
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                      >
                        <UserMinus className="w-3 h-3" /> Bounce
                      </button>

                      <button
                        onClick={() => {
                          socket.emit('mod:ban', {
                            roomId: room.id,
                            targetUserId: selectedUser.id,
                          });
                          setSelectedUser(null);
                        }}
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-red-600 text-white"
                      >
                        <Ban className="w-3 h-3" /> Ban
                      </button>
                    </>
                  )}

                  {(isRedAdminMe || room.ownerId === user.id) &&
                    !['super_admin', 'red_admin'].includes(selectedUser.role) && (
                      <button
                        onClick={() => {
                          socket.emit('mod:set-room-admin', {
                            roomId: room.id,
                            targetUserId: selectedUser.id,
                            makeAdmin: selectedUser.effectiveRole !== 'room_admin',
                          });
                          setSelectedUser(null);
                        }}
                        className="col-span-2 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-sky-600 text-white"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {selectedUser.effectiveRole === 'room_admin'
                          ? 'Remove Room Admin'
                          : 'Make Room Admin (@)'}
                      </button>
                    )}

                  <button
                    onClick={() => {
                      onOpenReport(selectedUser);
                      setSelectedUser(null);
                    }}
                    className="col-span-2 inline-flex items-center justify-center gap-1 py-1 rounded-lg text-slate-500 hover:text-red-600 text-[10px]"
                  >
                    <Flag className="w-3 h-3" /> Report to Red Admins
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function RosterRow({ member, selected, onClick }) {
  const meta = getRoleMeta(member.effectiveRole);
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-xl text-left transition ${
        selected
          ? 'bg-brand-50 dark:bg-brand-950/60 ring-1 ring-brand-400'
          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <Avatar
        name={member.displayName}
        color={member.avatarColor}
        size="xs"
        speaking={member.isSpeaking}
        role={member.effectiveRole}
      />
      <div className="min-w-0 flex-1 flex items-center gap-1">
        <span className={`text-xs truncate ${meta.nameClass}`}>{member.displayName}</span>
        <RoleBadge role={member.effectiveRole} size="xs" />
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {member.redDotted && <span title="Red-dotted (muted)" className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />}
        {member.hasMic && (
          <Mic
            className={`w-3.5 h-3.5 ${member.isSpeaking ? 'text-emerald-500 animate-pulse' : 'text-emerald-600/70'}`}
          />
        )}
        {member.handRaised && !member.hasMic && <Hand className="w-3.5 h-3.5 text-amber-500" />}
        {(member.camOn || member.screenOn) && <Video className="w-3.5 h-3.5 text-sky-500" />}
      </div>
    </button>
  );
}
