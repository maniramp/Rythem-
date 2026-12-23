import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  Download,
  MoreVertical,
  Play,
  PlusCircle,
  Share2,
  Shuffle,
  Trash2,
} from 'lucide-react';
import {useTrackActions} from '../context/TrackActionsContext';
import type {CuratedPlaylist, Track, UserPlaylist} from '../types/music';
import {formatTotalDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';
import {TrackRow} from './TrackRow';

interface PlaylistDetailViewProps {
  slug: string;
  userPlaylists: UserPlaylist[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isLiked: (id: string) => boolean;
  onBack: () => void;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onRemoveFromUserPlaylist: (playlistId: string, trackId: string) => void;
  onDeleteUserPlaylist: (playlistId: string) => void;
}

export const PlaylistDetailView: React.FC<PlaylistDetailViewProps> = ({
  slug,
  userPlaylists,
  currentTrack,
  isPlaying,
  isLiked,
  onBack,
  onPlayTrack,
  onToggleLike,
  onAddToPlaylist,
  onAddToQueue,
  onRemoveFromUserPlaylist,
  onDeleteUserPlaylist,
}) => {
  const {openActionSheet, downloadBatch, shareItem} = useTrackActions();
  const isUserPlaylist = slug.startsWith('user:');
  const userPlaylistId = isUserPlaylist ? slug.slice(5) : null;
  const userPlaylist = userPlaylistId
    ? userPlaylists.find((p) => p.id === userPlaylistId)
    : undefined;

  const [remoteMeta, setRemoteMeta] = useState<CuratedPlaylist | null>(null);
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(!isUserPlaylist);

  useEffect(() => {
    if (isUserPlaylist) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/music/playlist/${encodeURIComponent(slug)}`)
      .then((res) => res.json())
      .then((data: {playlist?: CuratedPlaylist; tracks?: Track[]}) => {
        if (cancelled) return;
        setRemoteMeta(data.playlist || null);
        setRemoteTracks(data.tracks || []);
      })
      .catch(() => {
        if (!cancelled) {
          setRemoteTracks([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, isUserPlaylist]);

  const tracks = isUserPlaylist ? userPlaylist?.tracks || [] : remoteTracks;
  const title = isUserPlaylist ? userPlaylist?.name || 'Playlist' : remoteMeta?.title || 'Loading...';
  const subtitle = isUserPlaylist
    ? userPlaylist?.description || 'Custom collection'
    : remoteMeta?.subtitle || '';
  const cover = isUserPlaylist
    ? userPlaylist?.tracks[0]?.artwork || ''
    : remoteMeta?.coverImage || tracks[0]?.artwork || '';

  const handleShufflePlay = () => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    onPlayTrack(shuffled[0], shuffled);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-white/[0.04]" />
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-white/[0.04]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white min-h-[40px]"
      >
        <ArrowLeft size={16} />
        <span>Back</span>
      </button>

      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-end gap-5 rounded-3xl bg-gradient-to-br from-[#FF2E5B]/35 via-[#2B1F68] to-[#111328] border border-white/[0.08] p-5 sm:p-7 shadow-2xl">
        {cover && (
          <img
            src={cover}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-2xl scale-110"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#130E29]/80 via-[#1E1442]/60 to-[#0E1330]/85" />

        <div className="relative h-36 w-36 sm:h-44 sm:w-44 shrink-0 overflow-hidden rounded-2xl bg-[#0E0E1A] shadow-2xl ring-1 ring-white/15">
          <ArtworkImage src={cover} alt={title} iconSize={40} />
        </div>

        <div className="relative min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#FF6B8A]">
            {isUserPlaylist ? 'Your Playlist' : remoteMeta?.accentLabel || 'Collection'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-white [text-wrap:balance]">
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-sm text-slate-200/85">{subtitle}</p>}
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
            <span>{tracks.length} songs</span>
            <span aria-hidden="true">·</span>
            <span>{formatTotalDuration(tracks)}</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 rounded-full bg-[#FF2E5B] px-6 h-11 text-sm font-semibold tracking-wide text-white hover:bg-[#ff456e] disabled:opacity-40 transition-all shadow-lg shadow-[#FF2E5B]/30"
              >
                <Play size={16} className="fill-white" />
                <span>PLAY</span>
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onToggleLike(tracks[0])}
                aria-label="Add to library"
                title="Add to library"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <PlusCircle size={20} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => downloadBatch(tracks)}
                aria-label="Download all songs"
                title="Download all songs"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-[#FF6B8A] hover:border-[#FF2E5B]/50 hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <Download size={19} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => shareItem(title, `${title} (${tracks.length} songs) on Rhythm`)}
                aria-label="Share playlist"
                title="Share"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <Share2 size={18} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() =>
                  tracks[0] &&
                  openActionSheet({
                    track: tracks[0],
                    collectionTitle: title,
                    collectionTracks: tracks,
                  })
                }
                aria-label="More options"
                title="More options"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <MoreVertical size={18} />
              </button>

              {isUserPlaylist && userPlaylist && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteUserPlaylist(userPlaylist.id);
                    onBack();
                  }}
                  aria-label="Delete playlist"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/15 transition-colors min-h-[44px]"
                >
                  <Trash2 size={15} />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={handleShufflePlay}
              aria-label="Shuffle play"
              title="Shuffle play"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#FF6B8A] hover:bg-white/10 disabled:opacity-40 transition-colors ml-auto"
            >
              <Shuffle size={20} />
            </button>
          </div>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
          <p className="text-sm font-medium text-white">This playlist has no tracks yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Tap the three-dot menu on any song to add it here.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#141424]/90 border border-white/[0.06] p-2 divide-y divide-white/[0.04]">
          {tracks.map((track, idx) => (
            <TrackRow
              key={`${track.id}-${idx}`}
              track={track}
              index={idx}
              isCurrent={currentTrack?.id === track.id}
              isPlaying={isPlaying}
              isLiked={isLiked(track.id)}
              onPlay={() => onPlayTrack(track, tracks)}
              onToggleLike={() => onToggleLike(track)}
              onAddToPlaylist={() => onAddToPlaylist(track)}
              onAddToQueue={() => onAddToQueue(track)}
              onRemoveFromPlaylist={
                isUserPlaylist && userPlaylist
                  ? () => onRemoveFromUserPlaylist(userPlaylist.id, track.id)
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};
