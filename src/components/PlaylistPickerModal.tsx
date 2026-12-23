import React, {useState} from 'react';
import {ListMusic, Plus, X} from 'lucide-react';
import type {Track, UserPlaylist} from '../types/music';

interface PlaylistPickerModalProps {
  track: Track | null;
  playlists: UserPlaylist[];
  onClose: () => void;
  onSelectPlaylist: (playlistId: string, track: Track) => void;
  onCreatePlaylist: (name: string, description: string, initialTrack?: Track) => void;
}

export const PlaylistPickerModal: React.FC<PlaylistPickerModalProps> = ({
  track,
  playlists,
  onClose,
  onSelectPlaylist,
  onCreatePlaylist,
}) => {
  const [newName, setNewName] = useState('');

  if (!track) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName, '', track);
    setNewName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#16162A] border border-white/10 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-white">Add to Playlist</h3>
            <p className="truncate text-xs text-slate-400">{track.title} · {track.artist}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 h-11 rounded-full bg-[#0E0E1C] border border-white/10 px-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF2E5B] transition-colors"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-11 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-4 text-sm font-semibold text-white hover:brightness-110 whitespace-nowrap shrink-0 transition-all"
          >
            <Plus size={16} />
            <span>Create</span>
          </button>
        </form>

        <div className="mt-4 max-h-60 overflow-y-auto space-y-1">
          {playlists.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              No custom playlists yet. Create one above.
            </p>
          ) : (
            playlists.map((pl) => {
              const alreadyAdded = pl.tracks.some((t) => t.id === track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => {
                    onSelectPlaylist(pl.id, track);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/10 disabled:opacity-50 min-h-[44px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
                      <ListMusic size={16} />
                    </div>
                    <span className="truncate font-medium">{pl.name}</span>
                  </div>
                  <span className="text-xs text-zinc-400 shrink-0">
                    {alreadyAdded ? 'Added' : `${pl.tracks.length} tracks`}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
