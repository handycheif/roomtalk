import React, { useState } from 'react';
import {
  Crown,
  Gift,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Smile,
  User,
  Video,
} from 'lucide-react';
import { api, setToken } from '../api.js';

const DEMO_ACCOUNTS = [
  {
    username: 'superadmin',
    password: 'Super123!',
    label: 'Super Admin',
    desc: 'Full platform control, categories, coins & roles',
    color: 'from-purple-600 to-fuchsia-600',
    icon: Crown,
  },
  {
    username: 'redadmin',
    password: 'Red123!',
    label: 'Red Admin',
    desc: 'Crimson badge, lock bypass, patrol & bounce',
    color: 'from-red-600 to-rose-600',
    icon: ShieldAlert,
  },
  {
    username: 'roomhost',
    password: 'Host123!',
    label: 'Room Admin',
    desc: 'Manages mic queue, red-dots & room settings',
    color: 'from-sky-600 to-cyan-600',
    icon: ShieldCheck,
  },
  {
    username: 'alex',
    password: 'User123!',
    label: 'Member',
    desc: '1,200 coins • browse G/R/A rooms & send gifts',
    color: 'from-emerald-600 to-teal-600',
    icon: User,
  },
];

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { username, password }
          : { username, displayName, email, password };
      const data = await api(endpoint, { method: 'POST', body });
      setToken(data.token);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(acct) {
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { username: acct.username, password: acct.password },
      });
      setToken(data.token);
      onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-900 to-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid lg:grid-cols-5 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-white/10">
        {/* Left Feature Hero */}
        <div className="lg:col-span-2 bg-gradient-to-br from-brand-700 via-brand-800 to-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center border border-white/20 shadow-inner">
                <Mic className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">RoomTalk</h1>
                <p className="text-xs text-blue-200 font-medium tracking-wide uppercase">
                  Live Voice • Video • Group Chat
                </p>
              </div>
            </div>

            <h2 className="text-2xl font-bold leading-snug mb-3">
              Classic group chat rooms, reimagined for today.
            </h2>
            <p className="text-blue-100/85 text-sm leading-relaxed mb-8">
              Jump into categorized G, R &amp; A rooms, take the live mic, turn on your webcam,
              cheer with animated room emojis, and send virtual gifts.
            </p>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <Video className="w-4 h-4 text-sky-300" />
                </span>
                <span>Multi-cam WebRTC video &amp; raise-hand mic queue</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <ShieldAlert className="w-4 h-4 text-rose-300" />
                </span>
                <span>Super Admin, Red Admins &amp; Room Admins</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <Smile className="w-4 h-4 text-amber-300" />
                </span>
                <span>Room emojis &amp; live floating reactions</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <Gift className="w-4 h-4 text-pink-300" />
                </span>
                <span>Coin wallet, gift store &amp; room celebrations</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-white/15 flex items-center gap-2 text-xs font-semibold">
            <span className="px-2 py-0.5 rounded bg-emerald-500/30 border border-emerald-400/40 text-emerald-200">G</span>
            <span className="px-2 py-0.5 rounded bg-amber-500/30 border border-amber-400/40 text-amber-200">R</span>
            <span className="px-2 py-0.5 rounded bg-rose-500/30 border border-rose-400/40 text-rose-200">A</span>
            <span className="text-blue-200 ml-1">11 Categories • Age-gated rooms</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-3 p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-6 w-fit">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className={mode === 'register' ? 'grid sm:grid-cols-2 gap-4' : ''}>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Username
                  </label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. alex"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Display Name
                    </label>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your chat nickname"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                )}
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-md shadow-brand-600/20 transition disabled:opacity-60"
              >
                {loading
                  ? 'Signing in...'
                  : mode === 'login'
                    ? 'Enter RoomTalk'
                    : 'Create Account & Get 500 Free Coins'}
              </button>
            </form>
          </div>

          {/* One-click Demo Login */}
          <div className="mt-7 pt-5 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Quick Demo Login — Try Every Role
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acct) => {
                const Icon = acct.icon;
                return (
                  <button
                    key={acct.username}
                    type="button"
                    disabled={loading}
                    onClick={() => quickLogin(acct)}
                    className="group flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 text-left transition"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg bg-gradient-to-br ${acct.color} text-white flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {acct.label}
                        <span className="font-normal text-slate-400">@{acct.username}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {acct.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
