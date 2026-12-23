export const ROLE_RANK = {
  member: 1,
  vip: 2,
  room_admin: 3,
  red_admin: 4,
  super_admin: 5,
};

export function isSuperAdmin(user) {
  return Boolean(user && user.role === 'super_admin');
}

export function isRedAdmin(user) {
  return Boolean(user && (user.role === 'red_admin' || user.role === 'super_admin'));
}

export function isRoomOwner(user, room) {
  return Boolean(user && room && room.ownerId === user.id);
}

export function isRoomAdmin(user, room) {
  if (!user || !room) return false;
  if (isRedAdmin(user)) return true;
  if (room.ownerId === user.id) return true;
  return Array.isArray(room.roomAdmins) && room.roomAdmins.includes(user.id);
}

export function getEffectiveRoomRole(user, room) {
  if (!user) return 'member';
  if (user.role === 'super_admin') return 'super_admin';
  if (user.role === 'red_admin') return 'red_admin';
  if (room && (room.ownerId === user.id || (room.roomAdmins || []).includes(user.id))) {
    return 'room_admin';
  }
  return user.role === 'vip' ? 'vip' : 'member';
}

export function canModerateTarget(actor, target, room) {
  if (!actor || !target || actor.id === target.id) return false;
  const actorRank = ROLE_RANK[getEffectiveRoomRole(actor, room)] || 1;
  const targetRank = ROLE_RANK[getEffectiveRoomRole(target, room)] || 1;
  if (actorRank < ROLE_RANK.room_admin) return false;
  if (isSuperAdmin(actor)) return true;
  return actorRank > targetRank;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}
