import React, {useState} from 'react';
import {Clock, Heart, ListMusic, Play, Plus} from 'lucide-react';
import type {Track, UserPlaylist} from '../types/music';
import {ArtworkImage} from './ArtworkImage';
import {TrackRow} from './TrackRow';

interface LibraryViewProps {
  likedTracks: Track[];
  recentTracks: Track[];
  playlists: UserPlaylist[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isLiked: (id: string) => boolean;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylist: (slug: string) => void;
  onCreatePlaylist: (name: string, description: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  likedTracks,
  recentTracks,
  playlists,
  currentTrack,
  isPlaying,
  isLiked,
  onPlayTrack,
  onToggleLike,
  onAddToPlaylist,
  onAddToQueue,
  onOpenPlaylist,
  onCreatePlaylist,
}) => {
  const [tab, setTab] = useState<'liked' | 'playlists' | 'recent'>('liked');
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    onCreatePlaylist(newPlaylistName, '');
    setNewPlaylistName('');
    setTab('playlists');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Your Library</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Saved songs, custom playlists, and listening history
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newPlaylistName}
            onChange={(e) => setNewPlaylistName(e.target.value)}
            placeholder="New playlist name..."
            className="h-11 w-48 sm:w-56 rounded-full bg-[#141424] border border-white/10 px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF2E5B] transition-colors"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-11 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-4 text-sm font-semibold text-white hover:brightness-110 whitespace-nowrap shrink-0 shadow-md shadow-[#FF2E5B]/20 transition-all"
          >
            <Plus size={16} />
            <span>Create</span>
          </button>
        </form>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('liked')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[40px] ${
            tab === 'liked'
              ? 'bg-[#FF2E5B] text-white font-semibold shadow-md shadow-[#FF2E5B]/25'
              : 'bg-[#141424] text-slate-300 border border-white/[0.07] hover:bg-[#1D1D33] hover:text-white'
          }`}
        >
          <Heart size={14} className={tab === 'liked' ? 'fill-white' : ''} />
          <span className="tabular-nums">Favorite Songs ({likedTracks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('playlists')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[40px] ${
            tab === 'playlists'
              ? 'bg-[#FF2E5B] text-white font-semibold shadow-md shadow-[#FF2E5B]/25'
              : 'bg-[#141424] text-slate-300 border border-white/[0.07] hover:bg-[#1D1D33] hover:text-white'
          }`}
        >
          <ListMusic size={14} />
          <span className="tabular-nums">Playlists ({playlists.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('recent')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[40px] ${
            tab === 'recent'
              ? 'bg-[#FF2E5B] text-white font-semibold shadow-md shadow-[#FF2E5B]/25'
              : 'bg-[#141424] text-slate-300 border border-white/[0.07] hover:bg-[#1D1D33] hover:text-white'
          }`}
        >
          <Clock size={14} />
          <span className="tabular-nums">History ({recentTracks.length})</span>
        </button>
      </div>

      {tab === 'liked' && (
        likedTracks.length === 0 ? (
          <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
            <p className="text-sm font-medium text-white">No liked songs yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Tap the heart icon on any track to save it here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Resso Favorite Songs Hero Strip */}
            <div className="relative overflow-hidden flex items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#FF2E5B]/45 via-[#581C87]/70 to-[#1E1B4B] border border-white/[0.08] p-5 sm:p-6 shadow-xl">
              {likedTracks[0]?.artwork && (
                <img
                  src={likedTracks[0].artwork}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 blur-2xl scale-110"
                />
              )}
              <div className="relative flex items-center gap-4 min-w-0">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white shadow-lg">
                  <Heart size={26} className="fill-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                    Favorite Songs
                  </h2>
                  <p className="text-xs text-slate-200/85 tabular-nums">
                    {likedTracks.length} saved original tracks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPlayTrack(likedTracks[0], likedTracks)}
                className="relative inline-flex items-center gap-2 rounded-full bg-[#FF2E5B] px-5 h-11 text-xs font-semibold tracking-wide text-white hover:bg-[#ff456e] shrink-0 shadow-lg shadow-[#FF2E5B]/30 transition-all"
              >
                <Play size={14} className="fill-white" />
                <span>PLAY</span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#141424]/90 border border-white/[0.06] p-2 divide-y divide-white/[0.04]">
              {likedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  isCurrent={currentTrack?.id === track.id}
                  isPlaying={isPlaying}
                  isLiked={isLiked(track.id)}
                  onPlay={() => onPlayTrack(track, likedTracks)}
                  onToggleLike={() => onToggleLike(track)}
                  onAddToPlaylist={() => onAddToPlaylist(track)}
                  onAddToQueue={() => onAddToQueue(track)}
                />
              ))}
            </div>
          </div>
        )
      )}

      {tab === 'playlists' && (
        playlists.length === 0 ? (
          <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
            <p className="text-sm font-medium text-white">No custom playlists created</p>
            <p className="mt-1 text-xs text-slate-400">
              Use the box above to create your first playlist.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenPlaylist(`user:${pl.id}`)}
                className="text-left rounded-2xl bg-[#141424] border border-white/[0.06] p-3 hover:bg-[#1D1D33] hover:border-[#FF2E5B]/35 transition-all"
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#0E0E1A]">
                  <ArtworkImage
                    src={pl.tracks[0]?.artwork}
                    alt={pl.name}
                    iconSize={28}
                  />
                </div>
                <div className="mt-3 truncate text-sm font-semibold text-white">
                  {pl.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-400 tabular-nums">
                  {pl.tracks.length} tracks
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {tab === 'recent' && (
        recentTracks.length === 0 ? (
          <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
            <p className="text-sm font-medium text-white">No playback history yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Songs you play will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#141424]/90 border border-white/[0.06] p-2 divide-y divide-white/[0.04]">
            {recentTracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}-${idx}`}
                track={track}
                index={idx}
                isCurrent={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                isLiked={isLiked(track.id)}
                onPlay={() => onPlayTrack(track, recentTracks)}
                onToggleLike={() => onToggleLike(track)}
                onAddToPlaylist={() => onAddToPlaylist(track)}
                onAddToQueue={() => onAddToQueue(track)}
              />
            ))}
          </div>
        )
      )}
    </div>
  );
};
