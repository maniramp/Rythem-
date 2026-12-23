import React, {useEffect, useState} from 'react';
import {ArrowLeft, Download, MoreVertical, Play, Share2, Shuffle} from 'lucide-react';
import {useTrackActions} from '../context/TrackActionsContext';
import type {SingerProfile, Track} from '../types/music';
import {formatTotalDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';
import {TrackRow} from './TrackRow';

interface SingerDetailViewProps {
  singerSlug: string;
  currentTrack: Track | null;
  isPlaying: boolean;
  isLiked: (id: string) => boolean;
  onBack: () => void;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
}

export const SingerDetailView: React.FC<SingerDetailViewProps> = ({
  singerSlug,
  currentTrack,
  isPlaying,
  isLiked,
  onBack,
  onPlayTrack,
  onToggleLike,
  onAddToPlaylist,
  onAddToQueue,
}) => {
  const {openActionSheet, downloadBatch, shareItem} = useTrackActions();
  const [singer, setSinger] = useState<SingerProfile | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/music/singer/${encodeURIComponent(singerSlug)}`)
      .then((r) => r.json())
      .then((data: {singer?: SingerProfile; tracks?: Track[]}) => {
        if (cancelled) return;
        setSinger(data.singer || null);
        setTracks(data.tracks || []);
      })
      .catch(() => {
        if (!cancelled) setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [singerSlug]);

  const handleShuffle = () => {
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

      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-end gap-5 rounded-3xl bg-gradient-to-br from-[#FF2E5B]/40 via-[#2B1F68] to-[#111328] border border-white/[0.08] p-5 sm:p-7 shadow-2xl">
        {(singer?.image || tracks[0]?.artwork) && (
          <img
            src={singer?.image || tracks[0]?.artwork}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 blur-2xl scale-110"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#140E2A]/75 via-[#1C1438]/55 to-[#0E1330]/80" />

        <div className="relative h-36 w-36 sm:h-44 sm:w-44 shrink-0 overflow-hidden rounded-full bg-[#0E0E1A] shadow-2xl ring-2 ring-[#FF2E5B]/60">
          <ArtworkImage
            src={singer?.image || tracks[0]?.artwork}
            alt={singer?.name || 'Singer'}
            iconSize={44}
          />
        </div>

        <div className="relative min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#FF6B8A]">
            This Is {singer?.name} · {singer?.language}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold text-white [text-wrap:balance]">
            {singer?.name || 'Artist Mix'}
          </h1>
          {singer?.tagline && (
            <p className="mt-2 text-sm text-slate-200/85">{singer.tagline}</p>
          )}
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-300 tabular-nums">
            <span>{tracks.length} full songs</span>
            <span aria-hidden="true">·</span>
            <span>{formatTotalDuration(tracks)}</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => downloadBatch(tracks)}
                aria-label="Download all songs"
                title="Download all songs"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-[#FF6B8A] hover:border-[#FF2E5B]/50 hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <Download size={20} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() =>
                  shareItem(
                    singer?.name || 'Artist Mix',
                    `${singer?.name || 'Artist'} songs on Rhythm`,
                  )
                }
                aria-label="Share singer"
                title="Share"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <Share2 size={19} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() =>
                  tracks[0] &&
                  openActionSheet({
                    track: tracks[0],
                    collectionTitle: singer?.name || 'Artist Mix',
                    collectionTracks: tracks,
                  })
                }
                aria-label="More options"
                title="More options"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-100 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <MoreVertical size={19} />
              </button>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={handleShuffle}
                aria-label="Shuffle play"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#FF6B8A] hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                <Shuffle size={20} />
              </button>

              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                aria-label="Play top songs"
                className="flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white hover:brightness-110 disabled:opacity-40 transition-all shadow-xl shadow-[#FF2E5B]/30"
              >
                <Play size={22} className="fill-white ml-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
          <p className="text-sm font-medium text-white">No tracks found for this singer</p>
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
            />
          ))}
        </div>
      )}
    </div>
  );
};
