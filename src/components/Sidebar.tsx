import React from 'react';
import {
  Clock,
  Compass,
  Heart,
  Mic2,
  Plus,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import type {UserPlaylist, ViewTab} from '../types/music';

interface SidebarProps {
  activeTab: ViewTab;
  activeSlug: string | null;
  likedCount: number;
  playlists: UserPlaylist[];
  onNavigate: (tab: ViewTab, slug?: string) => void;
  onCreatePlaylist: () => void;
  onOpenSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  activeSlug,
  likedCount,
  playlists,
  onNavigate,
  onCreatePlaylist,
  onOpenSettings,
}) => {
  return (
    <aside className="hidden lg:flex w-60 xl:w-64 shrink-0 flex-col bg-gradient-to-b from-[#0E1330] via-[#0D1026] to-[#0B0B1A] border-r border-white/[0.06] h-full select-none">
      {/* Resso-style Coral Logo Mark + Rhythm Wordmark */}
      <div className="px-6 pt-6 pb-5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 whitespace-nowrap group"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF2E5B] to-[#C026D3] shadow-lg shadow-[#FF2E5B]/25">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"
                fill="white"
              />
            </svg>
          </span>
          <span className="font-display text-2xl font-bold tracking-tight text-white">
            Rhythm
          </span>
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="px-3 space-y-1" aria-label="Primary navigation">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
            activeTab === 'home'
              ? 'bg-white/[0.10] text-white font-semibold'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Heart size={18} className={activeTab === 'home' ? 'text-[#FF2E5B] fill-[#FF2E5B]' : ''} />
          <span>For You</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('search')}
          className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
            activeTab === 'search'
              ? 'bg-white/[0.10] text-white font-semibold'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Compass size={19} className={activeTab === 'search' ? 'text-[#FF2E5B]' : ''} />
          <span>Browse</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('playlist', 'india-top')}
          className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px] ${
            activeSlug === 'india-top'
              ? 'bg-white/[0.10] text-white font-semibold'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Trophy size={18} className={activeSlug === 'india-top' ? 'text-[#FF2E5B]' : ''} />
          <span>Charts</span>
        </button>
      </nav>

      {/* My Library Section */}
      <div className="mt-7 px-6">
        <span className="text-[11px] font-semibold tracking-wider text-slate-500">
          My Library
        </span>
      </div>

      <div className="mt-2 flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-left text-sm transition-colors min-h-[42px] ${
            activeTab === 'library'
              ? 'bg-white/[0.10] text-white font-semibold'
              : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
          }`}
        >
          <span className="truncate">Favorite Songs</span>
          <span className="text-xs text-slate-500 tabular-nums shrink-0">{likedCount}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('singers')}
          className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm transition-colors min-h-[42px] ${
            activeTab === 'singers' || activeTab === 'singer'
              ? 'bg-white/[0.10] text-white font-semibold'
              : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
          }`}
        >
          <Mic2 size={16} className={activeTab === 'singers' || activeTab === 'singer' ? 'text-[#FF2E5B]' : 'text-slate-400'} />
          <span className="truncate">Artists</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('library')}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm text-slate-300 hover:bg-white/[0.05] hover:text-white transition-colors min-h-[42px]"
        >
          <Clock size={16} className="text-slate-400" />
          <span className="truncate">History</span>
        </button>

        {/* User Playlists */}
        <div className="mt-5 px-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500">
            Playlists
          </span>
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Create playlist"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Plus size={16} />
          </button>
        </div>

        <div className="mt-1 space-y-0.5">
          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigate('playlist', `user:${pl.id}`)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2 text-left text-sm transition-colors min-h-[40px] ${
                activeSlug === `user:${pl.id}`
                  ? 'bg-white/[0.10] text-white font-semibold'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="truncate">{pl.name}</span>
              <span className="text-xs text-slate-500 tabular-nums shrink-0">{pl.tracks.length}</span>
            </button>
          ))}
        </div>

        {/* Era & Curated Shortcuts */}
        <div className="pt-3 mt-3 border-t border-white/[0.06] space-y-0.5">
          {[
            {slug: '60s-classics', label: '60s Classics'},
            {slug: '90s-evergreen', label: '90s Superhits'},
            {slug: 'bollywood-latest', label: 'Bollywood Latest'},
            {slug: 'punjabi-hits', label: 'Punjabi Hits'},
          ].map((item) => (
            <button
              key={item.slug}
              type="button"
              onClick={() => onNavigate('playlist', item.slug)}
              className={`flex w-full items-center rounded-xl px-4 py-2 text-left text-sm transition-colors min-h-[38px] ${
                activeSlug === item.slug
                  ? 'bg-white/[0.10] text-white font-semibold'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {onOpenSettings && (
        <div className="p-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors min-h-[44px]"
          >
            <SlidersHorizontal size={17} className="text-[#FF2E5B]" />
            <span>Settings &amp; EQ</span>
          </button>
        </div>
      )}
    </aside>
  );
};
