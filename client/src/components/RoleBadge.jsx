import React from 'react';
import { Crown, ShieldAlert, ShieldCheck, Star } from 'lucide-react';

export function getRoleMeta(role) {
  switch (role) {
    case 'super_admin':
      return {
        label: 'Super Admin',
        short: 'SUPER',
        nameClass: 'text-purple-700 dark:text-purple-300 font-bold',
        badgeClass:
          'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-sm',
        icon: Crown,
      };
    case 'red_admin':
      return {
        label: 'Red Admin',
        short: 'RED @',
        nameClass: 'text-red-600 dark:text-red-400 font-bold',
        badgeClass: 'bg-red-600 text-white shadow-sm',
        icon: ShieldAlert,
      };
    case 'room_admin':
      return {
        label: 'Room Admin',
        short: '@',
        nameClass: 'text-sky-700 dark:text-sky-300 font-semibold',
        badgeClass: 'bg-sky-600 text-white',
        icon: ShieldCheck,
      };
    case 'vip':
      return {
        label: 'VIP',
        short: 'VIP',
        nameClass: 'text-amber-700 dark:text-amber-300 font-semibold',
        badgeClass: 'bg-amber-500 text-white',
        icon: Star,
      };
    default:
      return {
        label: 'Member',
        short: '',
        nameClass: 'text-slate-800 dark:text-slate-100 font-medium',
        badgeClass: '',
        icon: null,
      };
  }
}

export function RoleBadge({ role, size = 'sm' }) {
  const meta = getRoleMeta(role);
  if (!meta.short) return null;
  const Icon = meta.icon;
  const sizeClass =
    size === 'xs' ? 'text-[10px] px-1.5 py-0.5 gap-0.5' : 'text-[11px] px-2 py-0.5 gap-1';
  return (
    <span
      title={meta.label}
      className={`inline-flex items-center rounded-full font-bold tracking-wide uppercase shrink-0 ${sizeClass} ${meta.badgeClass}`}
    >
      {Icon && <Icon className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />}
      {meta.short}
    </span>
  );
}

export function RatingBadge({ rating, size = 'sm' }) {
  const styles = {
    G: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300',
    R: 'bg-amber-500/15 text-amber-800 border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300',
    A: 'bg-rose-600/15 text-rose-700 border-rose-500/40 dark:bg-rose-500/25 dark:text-rose-300',
  };
  const titles = {
    G: 'G — General Audiences (All Ages)',
    R: 'R — Restricted (18+ Mature Topics)',
    A: 'A — Adult Only (18+ Verified)',
  };
  const s =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'lg'
        ? 'px-2.5 py-0.5 text-xs font-extrabold'
        : 'w-6 h-6 text-xs';
  return (
    <span
      title={titles[rating] || rating}
      className={`inline-flex items-center justify-center rounded-md border font-extrabold shrink-0 ${s} ${styles[rating] || styles.G}`}
    >
      {size === 'lg' ? `${rating} • ${rating === 'G' ? 'General' : rating === 'R' ? 'Restricted' : 'Adult 18+'}` : rating}
    </span>
  );
}

export function Avatar({ name = '?', color = '#2563eb', size = 'md', speaking = false, online = false, role = 'member' }) {
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
  const dims = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
  }[size] || 'w-10 h-10 text-sm';

  const ringClass = speaking
    ? 'ring-2 ring-emerald-400 animate-pulseRing'
    : role === 'super_admin'
      ? 'ring-2 ring-purple-500/70'
      : role === 'red_admin'
        ? 'ring-2 ring-red-500/80'
        : '';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        style={{ backgroundColor: color }}
        className={`${dims} ${ringClass} rounded-full text-white font-bold flex items-center justify-center select-none shadow-sm`}
      >
        {initials}
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
      )}
    </div>
  );
}
