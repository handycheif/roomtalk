import React, { useEffect, useState } from 'react';
import {
  Ban,
  Coins,
  FolderPlus,
  Megaphone,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { Avatar, RatingBadge, RoleBadge } from './RoleBadge.jsx';

export default function AdminConsole({ user, onClose, onDirectoryChanged }) {
  const isSuper = user.role === 'super_admin';
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🎉');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [broadcast, setBroadcast] = useState('');

  async function load() {
    try {
      const res = await api('/api/admin/overview');
      setData(res);
    } catch (err) {
      setNotice(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function flash(msg) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  }

  async function changeRole(targetId, role) {
    await api(`/api/admin/users/${targetId}/role`, { method: 'PATCH', body: { role } });
    flash('Role updated.');
    load();
  }

  async function adjustCoins(targetId, delta) {
    await api(`/api/admin/users/${targetId}/coins`, { method: 'PATCH', body: { delta } });
    flash(`Adjusted coins by ${delta >= 0 ? '+' : ''}${delta}.`);
    load();
  }

  async function toggleBan(target) {
    await api(`/api/admin/users/${target.id}/ban`, {
      method: 'PATCH',
      body: { banned: !target.banned, reason: 'Moderated via Admin Console' },
    });
    flash(target.banned ? 'User unbanned.' : 'User banned.');
    load();
  }

  async function updateRoomRating(roomId, rating) {
    await api(`/api/rooms/${roomId}`, { method: 'PATCH', body: { rating } });
    flash(`Room rating updated to ${rating}.`);
    onDirectoryChanged();
    load();
  }

  async function toggleRoomLock(room) {
    await api(`/api/rooms/${room.id}`, { method: 'PATCH', body: { locked: !room.locked } });
    flash(room.locked ? 'Room unlocked.' : 'Room locked.');
    onDirectoryChanged();
    load();
  }

  async function deleteRoom(roomId) {
    await api(`/api/rooms/${roomId}`, { method: 'DELETE' });
    flash('Room deleted.');
    onDirectoryChanged();
    load();
  }

  async function addCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await api('/api/categories', {
      method: 'POST',
      body: { name: newCatName, icon: newCatIcon, description: newCatDesc },
    });
    setNewCatName('');
    setNewCatDesc('');
    flash('Category created.');
    onDirectoryChanged();
    load();
  }

  async function deleteCategory(id) {
    await api(`/api/categories/${id}`, { method: 'DELETE' });
    flash('Category removed.');
    onDirectoryChanged();
    load();
  }

  async function sendBroadcast(e) {
    e.preventDefault();
    if (!broadcast.trim()) return;
    await api('/api/admin/broadcast', { method: 'POST', body: { text: broadcast } });
    setBroadcast('');
    flash('Global announcement sent to everyone online!');
    load();
  }

  async function resolveReport(id, status) {
    await api(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status } });
    flash(`Report marked ${status}.`);
    load();
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className={`px-6 py-4 text-white flex items-center justify-between ${
            isSuper
              ? 'bg-gradient-to-r from-purple-700 via-fuchsia-700 to-slate-900'
              : 'bg-gradient-to-r from-red-700 via-rose-700 to-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-extrabold">
                {isSuper ? 'Super Admin Command Center' : 'Red Admin Patrol Console'}
              </h2>
              <p className="text-xs text-white/80">
                Manage users, G/R/A rooms, categories, reports &amp; live broadcasts.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/10 hover:bg-white/20">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap gap-1.5">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'users', label: 'Users & Roles' },
            { id: 'rooms', label: 'Rooms Patrol' },
            ...(isSuper ? [{ id: 'categories', label: 'Categories' }] : []),
            { id: 'reports', label: `Reports (${data?.stats?.openReports || 0})` },
            ...(isSuper ? [{ id: 'broadcast', label: 'Broadcast' }] : []),
            { id: 'audit', label: 'Audit Log' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {notice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {!data ? (
            <p className="text-sm text-slate-500">Loading admin overview...</p>
          ) : tab === 'overview' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Users', value: data.stats.totalUsers, color: 'text-brand-600' },
                { label: 'Online Now', value: data.stats.onlineUsers, color: 'text-emerald-600' },
                { label: 'Total Rooms', value: data.stats.totalRooms, color: 'text-sky-600' },
                { label: 'Open Reports', value: data.stats.openReports, color: 'text-rose-600' },
                { label: 'G Rooms', value: data.stats.gRooms, color: 'text-emerald-600' },
                { label: 'R Rooms', value: data.stats.rRooms, color: 'text-amber-600' },
                { label: 'A (18+) Rooms', value: data.stats.aRooms, color: 'text-rose-600' },
                { label: 'Red Admins', value: data.stats.redAdmins, color: 'text-red-600' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {s.label}
                  </div>
                  <div className={`text-2xl font-extrabold mt-1 ${s.color}`}>{s.value}</div>
                </div>
              ))}
            </div>
          ) : tab === 'users' ? (
            <div className="space-y-2">
              {data.users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <div className="flex items-center gap-2.5 min-w-[180px]">
                    <Avatar name={u.displayName} color={u.avatarColor} size="sm" role={u.role} />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold">{u.displayName}</span>
                        <RoleBadge role={u.role} size="xs" />
                        {u.banned && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                            BANNED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        @{u.username} • {u.coins.toLocaleString()} coins
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isSuper && (
                      <>
                        <select
                          value={u.role}
                          onChange={(e) => changeRole(u.id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold"
                        >
                          <option value="member">Member</option>
                          <option value="vip">VIP</option>
                          <option value="red_admin">Red Admin</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                        <button
                          onClick={() => adjustCoins(u.id, 500)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                        >
                          <Coins className="w-3 h-3" /> +500
                        </button>
                      </>
                    )}
                    {u.role !== 'super_admin' && (isSuper || u.role !== 'red_admin') && (
                      <button
                        onClick={() => toggleBan(u)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          u.banned ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                        }`}
                      >
                        <Ban className="w-3 h-3" /> {u.banned ? 'Unban' : 'Ban'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 'rooms' ? (
            <div className="space-y-2">
              {data.rooms.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RatingBadge rating={r.rating} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {r.name} {r.locked ? '🔒' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.categoryIcon} {r.categoryName} • {r.liveCount} live • Owner: {r.ownerName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={r.rating}
                      onChange={(e) => updateRoomRating(r.id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold"
                    >
                      <option value="G">G</option>
                      <option value="R">R</option>
                      <option value="A">A</option>
                    </select>
                    <button
                      onClick={() => toggleRoomLock(r)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold"
                    >
                      {r.locked ? 'Unlock' : 'Lock'}
                    </button>
                    {isSuper && (
                      <button
                        onClick={() => deleteRoom(r.id)}
                        className="p-1.5 rounded-lg bg-red-600 text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 'categories' && isSuper ? (
            <div className="space-y-4">
              <form
                onSubmit={addCategory}
                className="flex flex-wrap gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <input
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  className="w-14 px-2 py-2 rounded-lg border text-center bg-white dark:bg-slate-900"
                />
                <input
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name"
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 text-sm"
                />
                <input
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 text-white text-xs font-bold"
                >
                  <FolderPlus className="w-4 h-4" /> Add
                </button>
              </form>
              <div className="grid sm:grid-cols-2 gap-2">
                {data.categories.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <div>
                      <div className="text-sm font-bold">
                        {c.icon} {c.name}
                      </div>
                      <div className="text-xs text-slate-500">{c.description}</div>
                    </div>
                    <button
                      onClick={() => deleteCategory(c.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'reports' ? (
            <div className="space-y-2">
              {data.reports.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No reports filed yet!</p>
              ) : (
                data.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <div>
                      <div className="text-xs font-bold">
                        {rep.reporterName} reported {rep.targetUserName || rep.roomName}
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] uppercase">
                          {rep.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{rep.reason}</div>
                    </div>
                    {rep.status === 'open' && (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => resolveReport(rep.id, 'resolved')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          Resolve
                        </button>
                        <button
                          onClick={() => resolveReport(rep.id, 'dismissed')}
                          className="px-2.5 py-1 rounded-lg border text-xs font-bold"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'broadcast' && isSuper ? (
            <form onSubmit={sendBroadcast} className="space-y-3 max-w-xl">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Send a live banner announcement to every online user across all RoomTalk rooms.
              </p>
              <textarea
                required
                rows={3}
                value={broadcast}
                onChange={(e) => setBroadcast(e.target.value)}
                placeholder="e.g. Karaoke finals start in 10 minutes in Karaoke Stars Live!"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold"
              >
                <Megaphone className="w-4 h-4" /> Send Global Broadcast
              </button>
            </form>
          ) : (
            <div className="space-y-1.5">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <div>
                    <span className="font-extrabold text-brand-600 mr-2">{log.action}</span>
                    <span className="font-semibold mr-2">{log.actorName}:</span>
                    <span className="text-slate-600 dark:text-slate-300">{log.details}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
