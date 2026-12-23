import React from 'react';
import {
  AlignLeft,
  Heart,
  ListMusic,
  Maximize2,
  MoreHorizontal,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useTrackActions} from '../context/TrackActionsContext';
import type {RepeatMode, Track} from '../types/music';
import {formatDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';

interface MiniPlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isRadioActive?: boolean;
  isLiked: boolean;
  playbackError: string | null;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleRadio?: () => void;
  onToggleLike: () => void;
  onOpenFullPlayer: (tab?: 'player' | 'lyrics' | 'queue') => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  track,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeat,
  isRadioActive = false,
  isLiked,
  playbackError,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleRadio,
  onToggleLike,
  onOpenFullPlayer,
}) => {
  const {openActionSheet} = useTrackActions();
  if (!track) return null;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {/* Mobile / Tablet Compact Floating Player docked cleanly above 56px bottom nav */}
      <div className="lg:hidden fixed bottom-14 left-0 right-0 z-30 h-14 px-2 bg-gradient-to-r from-[#21153A]/95 via-[#181B3F]/95 to-[#12152E]/95 backdrop-blur-xl border-t border-white/[0.10]">
        <div className="relative h-full flex items-center justify-between gap-2 px-1">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/15">
            <div
              className="h-full bg-gradient-to-r from-[#FF2E5B] to-[#818CF8] transition-[width] duration-150"
              style={{width: `${progressPct}%`}}
            />
          </div>

          <button
            type="button"
            onClick={() => onOpenFullPlayer('player')}
            className="flex flex-1 min-w-0 items-center gap-2.5 text-left min-h-[44px]"
          >
            <div
              className={`h-10 w-10 shrink-0 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-[#FF2E5B]/50 ${
                isPlaying ? 'animate-vinyl' : ''
              }`}
            >
              <ArtworkImage src={track.artwork} alt={track.title} iconSize={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-white">{track.title}</span>
                {isRadioActive && (
                  <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-[#FF2E5B]/20 px-1 py-0.5 text-[9px] font-bold text-[#FF6B8A]">
                    <Radio size={9} />
                    ON
                  </span>
                )}
              </div>
              <div className="truncate text-[11px] text-slate-300/80">
                {playbackError ? playbackError : track.artist}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLike}
              aria-label="Like track"
              className="flex h-11 w-10 items-center justify-center text-slate-200"
            >
              <Heart size={18} className={isLiked ? 'text-[#FF2E5B] fill-[#FF2E5B]' : ''} />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white shadow-md"
            >
              {isBuffering ? (
                <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : isPlaying ? (
                <Pause size={16} className="fill-white" />
              ) : (
                <Play size={16} className="fill-white ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-11 w-9 items-center justify-center text-slate-200"
            >
              <SkipForward size={17} className="fill-current" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop / Laptop Resso Indigo Full-Width Player Bar */}
      <footer className="hidden lg:flex relative h-20 shrink-0 items-center justify-between gap-6 bg-gradient-to-r from-[#232F73] via-[#263278] to-[#1A245A] border-t border-white/[0.12] px-5 z-30 shadow-[0_-10px_30px_rgba(0,0,0,0.45)]">
        {/* Full-Width Interactive Top Progress Bar (classic Resso Desktop look) */}
        <div className="absolute -top-1.5 left-0 right-0 h-3 flex items-center group cursor-pointer">
          <div className="relative w-full h-[3px] bg-white/20">
            <div
              className="h-full bg-gradient-to-r from-[#FF2E5B] to-[#F43F5E]"
              style={{width: `${progressPct}%`}}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 30}
            step={0.5}
            value={Math.min(currentTime, duration || 30)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek audio position"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>

        {/* Left: Artwork + Track Info + Like + More */}
        <div className="flex items-center gap-3.5 w-[30%] min-w-0">
          <button
            type="button"
            onClick={() => onOpenFullPlayer('player')}
            className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-zinc-900 shadow-lg ring-1 ring-white/15 hover:scale-[1.03] transition-transform"
          >
            <ArtworkImage src={track.artwork} alt={track.title} iconSize={20} />
          </button>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpenFullPlayer('player')}
              className="block w-full truncate text-left text-sm font-bold text-white hover:underline"
            >
              {track.title}
            </button>
            <div className="truncate text-xs text-blue-100/75 mt-0.5">
              {playbackError ? (
                <span className="text-[#FF8DA3]">{playbackError}</span>
              ) : (
                track.artist
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLike}
            aria-label={isLiked ? 'Remove from Favorite Songs' : 'Save to Favorite Songs'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white shrink-0"
          >
            <Heart size={18} className={isLiked ? 'text-[#FF2E5B] fill-[#FF2E5B]' : ''} />
          </button>
          <button
            type="button"
            onClick={() => openActionSheet({track})}
            aria-label="More options"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white shrink-0"
          >
            <MoreHorizontal size={18} />
          </button>
        </div>

        {/* Center: Resso Transport Controls */}
        <div className="flex items-center justify-center gap-4 w-[40%]">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              shuffle ? 'text-[#FF2E5B]' : 'text-blue-100/75 hover:text-white'
            }`}
          >
            <Shuffle size={17} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors"
          >
            <SkipBack size={20} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white shadow-lg shadow-[#FF2E5B]/30 hover:scale-105 transition-transform"
          >
            {isBuffering ? (
              <div className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
            ) : isPlaying ? (
              <Pause size={21} className="fill-white" />
            ) : (
              <Play size={21} className="fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/10 transition-colors"
          >
            <SkipForward size={20} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Cycle repeat mode"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              repeat !== 'off' ? 'text-[#FF2E5B]' : 'text-blue-100/75 hover:text-white'
            }`}
          >
            {repeat === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
          </button>
        </div>

        {/* Right: Time, Radio ON/OFF, Lyrics, Queue, Volume, Expand */}
        <div className="flex items-center justify-end gap-2 w-[30%]">
          <span className="hidden xl:inline-block font-mono text-[11px] tabular-nums text-blue-100/80 mr-1">
            {formatDuration(currentTime)} / {formatDuration(duration)}
          </span>

          {onToggleRadio && (
            <button
              type="button"
              onClick={onToggleRadio}
              aria-pressed={isRadioActive}
              aria-label={isRadioActive ? 'Turn Song Radio off' : 'Turn Song Radio on'}
              title={isRadioActive ? 'Song Radio ON' : 'Song Radio OFF'}
              className={`inline-flex items-center gap-1 h-8 rounded-lg px-2.5 text-[11px] font-semibold transition-colors shrink-0 ${
                isRadioActive
                  ? 'bg-[#FF2E5B] text-white hover:bg-[#ff456e]'
                  : 'bg-white/10 text-blue-100 hover:bg-white/20 hover:text-white'
              }`}
            >
              <Radio size={12} />
              <span>{isRadioActive ? 'ON' : 'OFF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenFullPlayer('lyrics')}
            aria-label="Open synced lyrics"
            title="Lyrics"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white transition-colors"
          >
            <AlignLeft size={17} />
          </button>

          <button
            type="button"
            onClick={() => onOpenFullPlayer('queue')}
            aria-label="Open queue"
            title="Queue"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white transition-colors"
          >
            <ListMusic size={17} />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white transition-colors"
          >
            {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="w-20 h-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-[#FF2E5B]"
          />

          <button
            type="button"
            onClick={() => onOpenFullPlayer('player')}
            aria-label="Expand player"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100/80 hover:text-white transition-colors"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </footer>
    </>
  );
};
