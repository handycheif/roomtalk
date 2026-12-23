import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Coins,
  Gift,
  History,
  Lock,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { Avatar, RatingBadge, RoleBadge } from './RoleBadge.jsx';

function ModalShell({ title, subtitle, onClose, maxWidth = 'max-w-lg', children }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{title}</h3>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-5">{children}</div>
      </div>
    </div>
  );
}

export function AgeGateModal({ room, onConfirm, onCancel }) {
  return (
    <ModalShell
      title="18+ Age Verification Required"
      subtitle={`You are entering a ${room.rating}-rated room.`}
      onClose={onCancel}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900">
          <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm text-rose-900 dark:text-rose-200">
            <div className="flex items-center gap-2 mb-1">
              <RatingBadge rating={room.rating} size="lg" />
            </div>
            <p className="font-semibold">{room.name}</p>
            <p className="text-xs opacity-90 mt-1">
              This room may contain mature themes, strong language, or adult-oriented conversation.
              By continuing, you confirm that you are at least <strong>18 years old</strong>.
            </p>
          </div>
        </div>
        <div className="flex gap-2.5 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Go Back
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-md"
          >
            I am 18+ — Enter Room
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function PasswordModal({ room, error, onSubmit, onCancel }) {
  const [password, setPassword] = useState('');
  return (
    <ModalShell
      title="Room Password Required"
      subtitle={room.name}
      onClose={onCancel}
      maxWidth="max-w-sm"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(password);
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-900">
          <Lock className="w-4 h-4 shrink-0" />
          <span>This room is locked. Red Admins &amp; Super Admin can bypass locks.</span>
        </div>
        <input
          autoFocus
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter room password..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold"
          >
            Unlock &amp; Join
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CreateRoomModal({ categories, initialRoom, onSaved, onClose }) {
  const isEdit = Boolean(initialRoom);
  const [name, setName] = useState(initialRoom?.name || '');
  const [topic, setTopic] = useState(initialRoom?.topic || '');
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialRoom?.welcomeMessage || 'Welcome! Be respectful and enjoy the voice & video chat.'
  );
  const [categoryId, setCategoryId] = useState(
    initialRoom?.categoryId || categories[0]?.id || 'cat-general'
  );
  const [rating, setRating] = useState(initialRoom?.rating || 'G');
  const [maxUsers, setMaxUsers] = useState(initialRoom?.maxUsers || 60);
  const [locked, setLocked] = useState(Boolean(initialRoom?.locked));
  const [password, setPassword] = useState('');
  const [openMic, setOpenMic] = useState(initialRoom?.openMic ?? true);
  const [voiceEnabled, setVoiceEnabled] = useState(initialRoom?.voiceEnabled ?? true);
  const [videoEnabled, setVideoEnabled] = useState(initialRoom?.videoEnabled ?? true);
  const [giftsEnabled, setGiftsEnabled] = useState(initialRoom?.giftsEnabled ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name,
        topic,
        welcomeMessage,
        categoryId,
        rating,
        maxUsers: Number(maxUsers),
        locked,
        password: locked && password ? password : undefined,
        openMic,
        voiceEnabled,
        videoEnabled,
        giftsEnabled,
      };
      const data = isEdit
        ? await api(`/api/rooms/${initialRoom.id}`, { method: 'PATCH', body: payload })
        : await api('/api/rooms', { method: 'POST', body: payload });
      onSaved(data.room, isEdit);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title={isEdit ? 'Room Settings' : 'Create a New Room'}
      subtitle="Set category, G/R/A rating, mic mode, and room controls."
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Room Name
            </label>
            <input
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Friday Night Karaoke"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              Max Capacity
            </label>
            <input
              type="number"
              min={5}
              max={200}
              value={maxUsers}
              onChange={(e) => setMaxUsers(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* G / R / A Rating Picker */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            Room Rating
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { code: 'G', title: 'General', sub: 'All ages friendly', active: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' },
              { code: 'R', title: 'Restricted', sub: '18+ mature topics', active: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' },
              { code: 'A', title: 'Adult', sub: '18+ explicit gate', active: 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setRating(item.code)}
                className={`p-3 rounded-xl border-2 text-left transition ${
                  rating === item.code
                    ? item.active
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 mb-0.5">
                  <RatingBadge rating={item.code} size="xs" />
                  <span className="text-xs font-bold">{item.title}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Topic / Description
          </label>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="What is this room about?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
            Welcome Banner Message
          </label>
          <textarea
            rows={2}
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5 text-xs font-semibold">
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input type="checkbox" checked={openMic} onChange={(e) => setOpenMic(e.target.checked)} className="accent-brand-600" />
            Open Mic (no queue needed)
          </label>
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} className="accent-brand-600" />
            Voice Enabled
          </label>
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input type="checkbox" checked={videoEnabled} onChange={(e) => setVideoEnabled(e.target.checked)} className="accent-brand-600" />
            Video Cams Enabled
          </label>
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input type="checkbox" checked={giftsEnabled} onChange={(e) => setGiftsEnabled(e.target.checked)} className="accent-brand-600" />
            Virtual Gifts Enabled
          </label>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} className="accent-amber-500" />
            Lock room with password
          </label>
          {locked && (
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isEdit ? 'Enter new password (leave blank to keep)' : 'Set room password'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
            />
          )}
        </div>

        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-md disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Room'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function GiftStoreModal({
  user,
  catalog,
  initialTab = 'send',
  room,
  roster = [],
  preselectedRecipient = null,
  onUserUpdated,
  onClose,
}) {
  const [tab, setTab] = useState(initialTab);
  const [selectedGift, setSelectedGift] = useState(catalog.gifts?.[1] || catalog.gifts?.[0]);
  const [recipientId, setRecipientId] = useState(preselectedRecipient?.id || 'room');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [leaderboard, setLeaderboard] = useState({ topGifters: [], topReceivers: [] });
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    if (tab === 'leaderboard') {
      api('/api/gifts/leaderboard').then(setLeaderboard).catch(() => {});
    } else if (tab === 'history') {
      api('/api/wallet/transactions')
        .then((d) => setTransactions(d.transactions || []))
        .catch(() => {});
    }
  }, [tab]);

  async function handleSendGift() {
    if (!room) {
      setStatus({ type: 'error', text: 'Join a room first to send a gift!' });
      return;
    }
    if (!selectedGift) return;
    setBusy(true);
    setStatus({ type: '', text: '' });
    try {
      const data = await api('/api/gifts/send', {
        method: 'POST',
        body: { giftId: selectedGift.id, roomId: room.id, recipientId, note },
      });
      onUserUpdated(data.user);
      setNote('');
      setStatus({
        type: 'success',
        text: `Sent ${selectedGift.emoji} ${selectedGift.name}!`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleBuyPack(pack) {
    setBusy(true);
    setStatus({ type: '', text: '' });
    try {
      const data = await api('/api/wallet/buy', {
        method: 'POST',
        body: { packageId: pack.id },
      });
      onUserUpdated(data.user);
      setStatus({
        type: 'success',
        text: `Added +${(pack.coins + pack.bonus).toLocaleString()} coins to your wallet!`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const tierStyle = {
    standard: 'border-slate-200 dark:border-slate-700',
    premium: 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/25',
    luxury: 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/25',
  };

  return (
    <ModalShell
      title="🎁 Gift Store & Coin Wallet"
      subtitle={`Current balance: ${(user.coins || 0).toLocaleString()} coins • ${(user.diamonds || 0).toLocaleString()} diamonds earned`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-4">
        {[
          { id: 'send', label: 'Send Gift', icon: Gift },
          { id: 'buy', label: 'Buy Coins', icon: ShoppingBag },
          { id: 'leaderboard', label: 'Top Gifters', icon: Award },
          { id: 'history', label: 'History', icon: History },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setStatus({ type: '', text: '' });
              }}
              className={`flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {status.text && (
        <div
          className={`mb-4 px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
            status.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {status.text}
        </div>
      )}

      {tab === 'send' && (
        <div className="space-y-4">
          {!room && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 font-semibold">
              Open a room first to send gifts live on stage. You can still buy coins right now!
            </div>
          )}

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {(catalog.gifts || []).map((gift) => {
              const active = selectedGift?.id === gift.id;
              return (
                <button
                  key={gift.id}
                  onClick={() => setSelectedGift(gift)}
                  className={`p-3 rounded-xl border-2 text-center transition ${
                    active
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-950/50 scale-[1.03] shadow-sm'
                      : `${tierStyle[gift.tier] || ''} hover:border-brand-300`
                  }`}
                >
                  <div className="text-3xl mb-1">{gift.emoji}</div>
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                    {gift.name}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                    <Coins className="w-3 h-3" /> {gift.price}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Recipient
              </label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="room">🎉 Everyone in the room</option>
                {roster
                  .filter((u) => u.id !== user.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} (@{u.username})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Gift Note (optional)
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Say something nice!"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Recipients earn <strong>60%</strong> of gift value back as bonus coins &amp; diamonds!
            </p>
            <button
              disabled={busy || !room || !selectedGift}
              onClick={handleSendGift}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white text-sm font-bold shadow-md disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Send {selectedGift ? `${selectedGift.emoji} (${selectedGift.price})` : ''}
            </button>
          </div>
        </div>
      )}

      {tab === 'buy' && (
        <div className="space-y-3">
          <div className="px-3.5 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-xs text-sky-800 dark:text-sky-200">
            <strong>Demo Store Mode:</strong> Coin packs credit instantly with no real charge. Ready to wire to Stripe/PayPal for production.
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {(catalog.coinPackages || []).map((pack) => (
              <div
                key={pack.id}
                className="relative p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-white to-amber-50/40 dark:from-slate-800 dark:to-amber-950/20 flex items-center justify-between gap-3"
              >
                {pack.badge && (
                  <span className="absolute -top-2 right-3 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold uppercase shadow-sm">
                    {pack.badge}
                  </span>
                )}
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {pack.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-extrabold text-lg">
                    <Coins className="w-5 h-5" />
                    {pack.coins.toLocaleString()}
                  </div>
                  {pack.bonus > 0 && (
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      + {pack.bonus.toLocaleString()} FREE bonus coins
                    </div>
                  )}
                </div>
                <button
                  disabled={busy}
                  onClick={() => handleBuyPack(pack)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-sm transition shrink-0"
                >
                  ${pack.priceUsd.toFixed(2)}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              🏆 Top Gifters
            </h4>
            {leaderboard.topGifters.map((u, idx) => (
              <div
                key={u.id}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <span className="w-6 text-center text-xs font-extrabold text-amber-500">
                  #{idx + 1}
                </span>
                <Avatar name={u.displayName} color={u.avatarColor} size="sm" role={u.role} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold truncate">{u.displayName}</span>
                    <RoleBadge role={u.role} size="xs" />
                  </div>
                  <div className="text-[11px] text-amber-600 font-bold">
                    {u.totalGifted.toLocaleString()} coins gifted
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              💎 Top Receivers
            </h4>
            {leaderboard.topReceivers.map((u, idx) => (
              <div
                key={u.id}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <span className="w-6 text-center text-xs font-extrabold text-sky-500">
                  #{idx + 1}
                </span>
                <Avatar name={u.displayName} color={u.avatarColor} size="sm" role={u.role} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold truncate">{u.displayName}</span>
                    <RoleBadge role={u.role} size="xs" />
                  </div>
                  <div className="text-[11px] text-sky-600 font-bold">
                    {u.totalReceived.toLocaleString()} received
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2">
          {transactions.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">No transactions yet.</p>
          ) : (
            transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {tx.description}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {new Date(tx.createdAt).toLocaleString()} • Balance:{' '}
                    {tx.balanceAfter?.toLocaleString()}
                  </div>
                </div>
                <span
                  className={`text-xs font-extrabold shrink-0 ${
                    tx.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {tx.amount >= 0 ? '+' : ''}
                  {tx.amount.toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </ModalShell>
  );
}

export function ProfileModal({ user, onUserUpdated, onClose }) {
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [statusMessage, setStatusMessage] = useState(user.statusMessage || '');
  const [bio, setBio] = useState(user.bio || '');
  const [country, setCountry] = useState(user.country || 'US');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#2563eb');
  const [saving, setSaving] = useState(false);

  const colors = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#dc2626', '#14b8a6'];

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await api('/api/auth/profile', {
        method: 'PATCH',
        body: { displayName, statusMessage, bio, country, avatarColor },
      });
      onUserUpdated(data.user);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Edit Profile" subtitle={`@${user.username}`} onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={save} className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar name={displayName || user.username} color={avatarColor} size="xl" role={user.role} />
          <div>
            <RoleBadge role={user.role} />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full border-2 ${
                    avatarColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Display Name</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Status Message</label>
          <input
            value={statusMessage}
            onChange={(e) => setStatusMessage(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Country Code</label>
          <input
            value={country}
            maxLength={4}
            onChange={(e) => setCountry(e.target.value)}
            className="w-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm uppercase"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">
            Cancel
          </button>
          <button disabled={saving} type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-bold">
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ReportModal({ room, targetUser, onClose }) {
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    await api('/api/reports', {
      method: 'POST',
      body: { roomId: room?.id, targetUserId: targetUser?.id, reason },
    });
    setSent(true);
  }

  return (
    <ModalShell
      title="Report to Red Admins"
      subtitle={targetUser ? `Reporting @${targetUser.username}` : `Reporting ${room?.name}`}
      onClose={onClose}
      maxWidth="max-w-sm"
    >
      {sent ? (
        <div className="text-center space-y-3 py-4">
          <p className="text-sm font-bold text-emerald-600">Report sent to Red Admins &amp; Super Admin.</p>
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <textarea
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe what happened..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold">
              Submit Report
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
