import React from 'react';
import {
  Flame,
  Hand,
  Lock,
  Mic,
  Plus,
  Search,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { RatingBadge } from './RoleBadge.jsx';

export default function DirectoryView({
  categories,
  rooms,
  selectedCategory,
  onSelectCategory,
  ratingFilter,
  onRatingFilter,
  showAdult,
  onToggleShowAdult,
  hasCamsOnly,
  onToggleHasCams,
  search,
  onSearch,
  sort,
  onSort,
  onJoinRoom,
  onOpenCreateRoom,
  totalOnline,
  openRoomIds,
}) {
  const featuredRooms = rooms.filter((r) => r.featured).slice(0, 3);

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left Category Sidebar (Classic Paltalk Tree) */}
      <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Room Categories
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {totalOnline} online
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Browse G, R &amp; A voice &amp; video rooms
          </p>
        </div>

        <nav className="p-2 space-y-0.5 flex-1">
          <button
            onClick={() => onSelectCategory('all')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <span>🌐</span>
              <span>All Rooms</span>
            </span>
            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
              {categories.reduce((acc, c) => acc + c.roomCount, 0)}
            </span>
          </button>

          <button
            onClick={() => onSelectCategory('featured')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition ${
              selectedCategory === 'featured'
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Featured / Top</span>
            </span>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          </button>

          <div className="my-2 border-t border-slate-100 dark:border-slate-800" />

          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onSelectCategory(cat.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition text-left ${
                  active
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base shrink-0">{cat.icon}</span>
                  <span className="truncate">{cat.name}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0 ml-2">
                  {cat.liveUsers > 0 && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      {cat.liveUsers}
                    </span>
                  )}
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    {cat.roomCount}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Rating Legend */}
        <div className="p-3.5 m-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Room Ratings
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <RatingBadge rating="G" size="xs" />
            <span>General (All ages)</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <RatingBadge rating="R" size="xs" />
            <span>Restricted (Mature)</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <RatingBadge rating="A" size="xs" />
            <span>Adult (18+ verified)</span>
          </div>
        </div>
      </aside>

      {/* Main Directory Area */}
      <main className="flex-1 overflow-y-auto bg-slate-100/70 dark:bg-slate-950 p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-5">
          {/* Header & Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                {selectedCategory === 'all'
                  ? '🌐 Room Directory'
                  : selectedCategory === 'featured'
                    ? '🔥 Featured Rooms'
                    : (() => {
                        const c = categories.find((x) => x.id === selectedCategory);
                        return c ? `${c.icon} ${c.name}` : 'Room Directory';
                      })()}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {selectedCategory !== 'all' && selectedCategory !== 'featured'
                  ? categories.find((x) => x.id === selectedCategory)?.description
                  : 'Pick any room below to join live voice, video cams, emojis & gifts.'}
              </p>
            </div>
            <button
              onClick={onOpenCreateRoom}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-md shadow-brand-600/20 transition shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create Room
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-sm flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => onSearch(e.target.value)}
                placeholder="Search rooms, topics, categories or owners..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {/* Rating Pills */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {['ALL', 'G', 'R', 'A'].map((r) => {
                const active = ratingFilter === r;
                const activeStyle =
                  r === 'G'
                    ? 'bg-emerald-600 text-white'
                    : r === 'R'
                      ? 'bg-amber-500 text-white'
                      : r === 'A'
                        ? 'bg-rose-600 text-white'
                        : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm';
                return (
                  <button
                    key={r}
                    onClick={() => onRatingFilter(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                      active ? activeStyle : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {r === 'ALL' ? 'All' : r}
                  </button>
                );
              })}
            </div>

            {/* Show Adult (A) 18+ Toggle */}
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 cursor-pointer text-xs font-semibold text-rose-700 dark:text-rose-300 select-none">
              <input
                type="checkbox"
                checked={showAdult || ratingFilter === 'A'}
                onChange={(e) => onToggleShowAdult(e.target.checked)}
                className="accent-rose-600 rounded"
              />
              Show Adult (A) 18+
            </label>

            <button
              onClick={onToggleHasCams}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                hasCamsOnly
                  ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              Active Cams
            </button>

            <select
              value={sort}
              onChange={(e) => onSort(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="users">Sort: Most Users</option>
              <option value="cams">Sort: Most Cams</option>
              <option value="newest">Sort: Newest</option>
              <option value="alpha">Sort: A → Z</option>
            </select>
          </div>

          {/* Mobile Category Strip */}
          <div className="flex md:hidden gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => onSelectCategory('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-brand-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
              }`}
            >
              🌐 All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectCategory(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                  selectedCategory === c.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>

          {/* Featured Banner Strip */}
          {selectedCategory === 'all' && !search && featuredRooms.length > 0 && (
            <div className="grid md:grid-cols-3 gap-3">
              {featuredRooms.map((room) => (
                <button
                  key={room.id}
                  onClick={() => onJoinRoom(room)}
                  className="text-left group relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-brand-700 via-brand-800 to-slate-900 text-white shadow-md hover:shadow-xl transition"
                >
                  <div className="absolute -right-4 -top-4 text-6xl opacity-15 group-hover:scale-110 transition">
                    {room.categoryIcon}
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/40 text-amber-200 text-[10px] font-extrabold uppercase">
                      <Flame className="w-3 h-3" /> Featured
                    </span>
                    <RatingBadge rating={room.rating} size="xs" />
                  </div>
                  <h3 className="font-bold text-base truncate pr-6">{room.name}</h3>
                  <p className="text-xs text-blue-100/80 line-clamp-1 mt-0.5">{room.topic}</p>
                  <div className="flex items-center gap-3 mt-3 text-[11px] font-semibold text-blue-100">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-emerald-300" /> {room.liveCount}/{room.maxUsers}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Video className="w-3.5 h-3.5 text-sky-300" /> {room.camCount}
                    </span>
                    <span className="ml-auto px-2 py-0.5 rounded-lg bg-white/15 group-hover:bg-white/25 transition">
                      Join →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Room Cards Grid */}
          {rooms.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center">
              <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                No matching rooms found
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Try switching filters, enabling &ldquo;Show Adult (A) 18+&rdquo;, or create a brand-new room!
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {rooms.map((room) => {
                const isOpen = openRoomIds.includes(room.id);
                return (
                  <div
                    key={room.id}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500 rounded-2xl p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <RatingBadge rating={room.rating} />
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                            {room.categoryIcon} {room.categoryName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {room.locked && (
                            <span
                              title="Locked / Password Protected"
                              className="p-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          )}
                          {room.openMic ? (
                            <span
                              title="Open Mic"
                              className="p-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                            >
                              <Mic className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span
                              title="Moderated Mic Queue"
                              className="p-1 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300"
                            >
                              <Hand className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="font-bold text-slate-900 dark:text-white text-base leading-snug group-hover:text-brand-600 dark:group-hover:text-brand-400 transition truncate">
                        {room.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 min-h-[32px]">
                        {room.topic}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1" title="Users in room">
                          <Users className="w-3.5 h-3.5 text-emerald-500" />
                          {room.liveCount}
                          <span className="text-slate-400 font-normal">/{room.maxUsers}</span>
                        </span>
                        <span className="inline-flex items-center gap-1" title="Live cams">
                          <Video className="w-3.5 h-3.5 text-sky-500" />
                          {room.camCount}
                        </span>
                      </div>

                      <button
                        onClick={() => onJoinRoom(room)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                          isOpen
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm'
                        }`}
                      >
                        {isOpen ? 'Open Tab' : 'Join Room'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
