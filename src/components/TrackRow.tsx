import React from 'react';
import {Check, Download, Heart, Loader2, MoreVertical, Pause, Play} from 'lucide-react';
import {useTrackActions} from '../context/TrackActionsContext';
import type {Track} from '../types/music';
import {formatDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';

interface TrackRowProps {
  track: Track;
  index?: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onAddToQueue: () => void;
  onRemoveFromPlaylist?: () => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isCurrent,
  isPlaying,
  isLiked,
  onPlay,
  onToggleLike,
  onRemoveFromPlaylist,
}) => {
  const {openActionSheet, downloadTrack, isDownloading, isDownloaded} = useTrackActions();
  const downloading = isDownloading(track.id);
  const downloaded = isDownloaded(track.id);

  return (
    <div
      className={`group relative flex items-center gap-2 sm:gap-3 rounded-xl px-2.5 sm:px-3 py-2 transition-colors ${
        isCurrent
          ? 'bg-white/[0.10] text-white'
          : 'hover:bg-white/[0.06] text-slate-200'
      }`}
    >
      {typeof index === 'number' && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="hidden sm:flex w-8 h-11 items-center justify-center shrink-0 text-sm font-mono tabular-nums text-zinc-400 hover:text-white"
        >
          {isCurrent && isPlaying ? (
            <Pause size={15} className="text-[#FF2E5B] fill-[#FF2E5B]" />
          ) : (
            <>
              <span className={`group-hover:hidden ${isCurrent ? 'text-[#FF2E5B]' : ''}`}>
                {index + 1}
              </span>
              <Play size={15} className="hidden group-hover:block fill-current" />
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={onPlay}
        className="flex flex-1 min-w-0 items-center gap-3 text-left min-h-[44px]"
      >
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
          <ArtworkImage src={track.artwork} alt={track.title} iconSize={20} />
          <div
            className={`absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity ${
              isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isCurrent && isPlaying ? (
              <Pause size={18} className="text-[#FF2E5B] fill-[#FF2E5B]" />
            ) : (
              <Play size={18} className="text-white fill-white" />
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-sm font-medium ${
              isCurrent ? 'text-[#FF2E5B]' : 'text-white'
            }`}
          >
            {track.title}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">
              {track.source === 'youtube' ? 'YouTube' : track.isFullLength ? 'Full' : '30s'}
            </span>
          </div>
        </div>
      </button>

      <div className="hidden md:block max-w-[180px] truncate text-xs text-zinc-400 pr-2">
        {track.album}
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        {track.source === 'saavn' && (
          <button
            type="button"
            disabled={downloading}
            onClick={() => downloadTrack(track)}
            aria-label={`Download ${track.title}`}
            title="Download file"
            className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-[#FF2E5B] transition-colors disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 size={16} className="animate-spin text-[#FF2E5B]" />
            ) : downloaded ? (
              <Check size={16} className="text-[#FF2E5B]" />
            ) : (
              <Download size={16} />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? `Remove ${track.title} from Liked Songs` : `Save ${track.title} to Liked Songs`}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-white transition-colors"
        >
          <Heart
            size={17}
            className={isLiked ? 'text-[#FF2E5B] fill-[#FF2E5B]' : ''}
          />
        </button>

        <span className="hidden sm:inline-block w-11 text-right font-mono text-xs tabular-nums text-zinc-400">
          {formatDuration(track.durationSec)}
        </span>

        <button
          type="button"
          onClick={() => openActionSheet({track, onRemoveFromPlaylist})}
          aria-label={`More options for ${track.title}`}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:text-white transition-colors"
        >
          <MoreVertical size={18} />
        </button>
      </div>
    </div>
  );
};

