import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlignLeft,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {useTrackActions} from '../context/TrackActionsContext';
import type {LyricsResponse, RadioState, RepeatMode, Track} from '../types/music';
import {formatDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';

interface NowPlayingModalProps {
  isOpen: boolean;
  initialView: 'player' | 'lyrics' | 'queue';
  track: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  radioState?: RadioState | null;
  radioLoading?: boolean;
  isLiked: boolean;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: (track: Track) => void;
  onPlayQueueTrack: (track: Track) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onToggleRadio?: (track: Track) => void;
  onStopRadio?: () => void;
  onOpenSettings?: () => void;
}

export const NowPlayingModal: React.FC<NowPlayingModalProps> = ({
  isOpen,
  initialView,
  track,
  queue,
  currentIndex,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  radioState,
  radioLoading = false,
  isLiked,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onAddToPlaylist,
  onPlayQueueTrack,
  onRemoveFromQueue,
  onToggleRadio,
  onStopRadio,
  onOpenSettings,
}) => {
  const {openActionSheet, downloadTrack} = useTrackActions();
  const [view, setView] = useState<'player' | 'lyrics' | 'queue'>(initialView);
  const [lyrics, setLyrics] = useState<LyricsResponse | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [loadedTrackId, setLoadedTrackId] = useState<string | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setView(initialView);
  }, [initialView, isOpen]);

  // Load real synced lyrics when Lyrics tab is opened or track changes
  useEffect(() => {
    if (!isOpen || !track || view !== 'lyrics') return;
    if (loadedTrackId === track.id) return;

    let cancelled = false;
    setLyricsLoading(true);
    setLyrics(null);
    const params = new URLSearchParams({
      id: track.id,
      title: track.title,
      artist: track.artist,
    });
    fetch(`/api/music/lyrics?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LyricsResponse | null) => {
        if (cancelled) return;
        setLyrics(data || {syncedLines: [], plainLyrics: null, source: null});
        setLoadedTrackId(track.id);
      })
      .catch(() => {
        if (!cancelled) {
          setLyrics({syncedLines: [], plainLyrics: null, source: null});
          setLoadedTrackId(track.id);
        }
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, track, view, loadedTrackId]);

  const activeLyricIndex = useMemo(() => {
    const lines = lyrics?.syncedLines;
    if (!lines || lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= currentTime + 0.35) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, currentTime]);

  useEffect(() => {
    if (view === 'lyrics' && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [activeLyricIndex, view]);

  if (!isOpen || !track) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0B14] text-white overflow-hidden">
      {/* Immersive Resso Blurred Artwork Atmosphere Backdrop */}
      {track.artwork && (
        <img
          src={track.artwork}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-3xl opacity-35"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#161538]/80 via-[#0F1024]/82 to-[#090913]/95" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Minimize player"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-slate-200 hover:bg-white/15 hover:text-white transition-colors"
        >
          <ChevronDown size={22} />
        </button>

        <div className="flex items-center gap-1 rounded-xl bg-white/[0.08] backdrop-blur-md p-1">
          <button
            type="button"
            onClick={() => setView('player')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              view === 'player'
                ? 'bg-[#FF2E5B] text-white font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Playing
          </button>
          <button
            type="button"
            onClick={() => setView('lyrics')}
            className={`flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              view === 'lyrics'
                ? 'bg-[#FF2E5B] text-white font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <AlignLeft size={13} />
            <span>Lyrics</span>
          </button>
          <button
            type="button"
            onClick={() => setView('queue')}
            className={`flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              view === 'queue'
                ? 'bg-[#FF2E5B] text-white font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ListMusic size={13} />
            <span>Queue ({queue.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => openActionSheet({track})}
          aria-label="More options for current song"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-slate-200 hover:bg-white/15 hover:text-white transition-colors"
        >
          <MoreHorizontal size={20} />
        </button>
      </div>

      {view === 'player' ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-5 max-w-2xl mx-auto w-full overflow-y-auto">
          <div className="text-center mb-5">
            <div className="text-xs font-semibold text-white/90">Now Playing</div>
            <div className="mt-0.5 text-[11px] text-slate-300/75">
              {radioState ? (
                <span className="inline-flex items-center gap-1 text-[#FF6B8A] font-medium">
                  <Radio size={11} />
                  {radioState.title} · Radio ON
                </span>
              ) : track.source === 'youtube' ? (
                'YouTube stream'
              ) : (
                `Screen-off audio ready · ${track.genre}`
              )}
            </div>
          </div>

          {/* Iconic Resso Glowing Circular Album Halo */}
          <div className="relative flex items-center justify-center">
            <div
              className={`absolute -inset-3 rounded-full bg-gradient-to-tr from-[#FF2E5B]/45 via-[#C026D3]/30 to-[#6366F1]/45 blur-2xl ${
                isPlaying ? 'opacity-90' : 'opacity-45'
              } transition-opacity duration-500`}
            />
            <div className="relative h-60 w-60 sm:h-72 sm:w-72 rounded-full p-1.5 bg-gradient-to-tr from-[#FF2E5B] via-[#A855F7] to-[#6366F1] shadow-2xl">
              <div
                className={`h-full w-full overflow-hidden rounded-full bg-[#0F1020] ${
                  isPlaying ? 'animate-vinyl' : ''
                }`}
              >
                <ArtworkImage src={track.artwork} alt={track.title} iconSize={56} />
              </div>
            </div>
          </div>

          {/* Title & Artist + Heart */}
          <div className="w-full max-w-md mt-7 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 text-left">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                {track.title}
              </h2>
              <p className="mt-1 text-sm text-slate-300 truncate">
                {track.artist}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? 'Unlike song' : 'Like song'}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-white/15 shrink-0 transition-colors"
            >
              <Heart size={22} className={isLiked ? 'text-[#FF2E5B] fill-[#FF2E5B]' : ''} />
            </button>
          </div>

          {/* Scrubber */}
          <div className="w-full max-w-md mt-6">
            <input
              type="range"
              min={0}
              max={duration || 30}
              step={0.5}
              value={Math.min(currentTime, duration || 30)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track progress"
              className="w-full h-1.5 cursor-pointer appearance-none rounded-full bg-white/20 accent-[#FF2E5B]"
            />
            <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums text-slate-300/80">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Resso Transport Controls */}
          <div className="w-full max-w-sm mt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              className={`flex h-12 w-12 items-center justify-center rounded-full ${
                shuffle ? 'text-[#FF2E5B]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shuffle size={20} />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="flex h-12 w-12 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipBack size={26} className="fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-gradient-to-br from-[#FF2E5B] via-[#D946EF] to-[#6366F1] text-white shadow-xl shadow-[#FF2E5B]/35 hover:scale-105 active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause size={30} className="fill-white" />
              ) : (
                <Play size={30} className="fill-white ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-12 w-12 items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <SkipForward size={26} className="fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Repeat"
              className={`flex h-12 w-12 items-center justify-center rounded-full ${
                repeat !== 'off' ? 'text-[#FF2E5B]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {repeat === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
            </button>
          </div>

          {/* Utility Row: Radio ON/OFF, Equalizer, Download, Playlist */}
          <div className="w-full max-w-md mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {onToggleRadio && (
              <button
                type="button"
                disabled={radioLoading}
                onClick={() => onToggleRadio(track)}
                aria-pressed={Boolean(radioState)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors min-h-[42px] disabled:opacity-70 ${
                  radioState
                    ? 'bg-[#FF2E5B] border-[#FF5E82] text-white shadow-md shadow-[#FF2E5B]/25'
                    : 'bg-white/[0.08] border-white/[0.10] text-slate-200 hover:bg-white/15'
                }`}
              >
                {radioLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Radio size={14} />
                )}
                <span>{radioLoading ? 'Loading...' : radioState ? 'Radio ON' : 'Radio OFF'}</span>
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] border border-white/[0.10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors min-h-[42px]"
              >
                <SlidersHorizontal size={14} className="text-[#FF6B8A]" />
                <span>Equalizer</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadTrack(track)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] border border-white/[0.10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors min-h-[42px]"
            >
              <Download size={14} className="text-[#FF6B8A]" />
              <span>{track.source === 'saavn' ? 'Download' : 'Save Info'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAddToPlaylist(track)}
              aria-label="Add to playlist"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] border border-white/[0.10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors min-h-[42px]"
            >
              <Plus size={14} />
              <span>Playlist</span>
            </button>
          </div>
        </div>
      ) : view === 'lyrics' ? (
        <div className="relative z-10 flex-1 flex flex-col overflow-hidden max-w-2xl mx-auto w-full px-5 sm:px-8 pt-5 pb-5">
          <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08] shrink-0">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-[#FF2E5B]/50">
              <ArtworkImage src={track.artwork} alt={track.title} iconSize={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-white">{track.title}</div>
              <div className="truncate text-xs text-slate-300/80">
                {track.artist}
                {lyrics?.source ? ` · ${lyrics.source}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white shrink-0 shadow-md"
            >
              {isPlaying ? <Pause size={17} className="fill-white" /> : <Play size={17} className="fill-white ml-0.5" />}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-8 no-scrollbar">
            {lyricsLoading ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-300">
                <Loader2 size={24} className="animate-spin text-[#FF2E5B]" />
                <span className="text-sm">Loading live lyrics...</span>
              </div>
            ) : lyrics?.syncedLines && lyrics.syncedLines.length > 0 ? (
              <div className="space-y-5 pb-24">
                {lyrics.syncedLines.map((line, idx) => {
                  const isActive = idx === activeLyricIndex;
                  const isPast = idx < activeLyricIndex;
                  return (
                    <button
                      key={`${line.time}-${idx}`}
                      ref={isActive ? activeLineRef : null}
                      type="button"
                      onClick={() => onSeek(line.time)}
                      className={`block w-full text-left transition-all duration-200 leading-snug ${
                        isActive
                          ? 'text-white text-2xl sm:text-3xl font-bold drop-shadow-[0_2px_12px_rgba(255,46,91,0.5)]'
                          : isPast
                            ? 'text-white/40 text-lg sm:text-xl font-medium hover:text-white/75'
                            : 'text-white/65 text-lg sm:text-xl font-medium hover:text-white'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })}
              </div>
            ) : lyrics?.plainLyrics ? (
              <div className="whitespace-pre-line text-lg sm:text-xl leading-relaxed text-white/90 font-medium pb-14">
                {lyrics.plainLyrics}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <AlignLeft size={36} className="text-slate-500 mb-3" />
                <p className="text-sm font-semibold text-white">Lyrics not available for this track</p>
                <p className="mt-1 text-xs text-slate-400">
                  Try another official song or switch back to Playing view.
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-white/[0.08] shrink-0">
            <input
              type="range"
              min={0}
              max={duration || 30}
              step={0.5}
              value={Math.min(currentTime, duration || 30)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track progress"
              className="w-full h-1.5 cursor-pointer appearance-none rounded-full bg-white/20 accent-[#FF2E5B]"
            />
            <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-300">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-3xl mx-auto w-full">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {radioState ? radioState.title : 'Up Next in Queue'}
              </h3>
              <p className={`text-xs ${radioState ? 'text-[#FF6B8A]' : 'text-slate-400'}`}>
                {radioState
                  ? `Radio ON · ${radioState.moodLabel}`
                  : 'Radio OFF · Plays songs in this queue only'}
              </p>
            </div>
            {(radioState ? onStopRadio : onToggleRadio) && (
              <button
                type="button"
                disabled={radioLoading}
                onClick={() => {
                  if (radioState && onStopRadio) onStopRadio();
                  else if (onToggleRadio) onToggleRadio(track);
                }}
                aria-pressed={Boolean(radioState)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shrink-0 transition-colors ${
                  radioState
                    ? 'bg-[#FF2E5B] text-white hover:bg-[#ff456e]'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <Radio size={13} />
                <span>{radioState ? 'Radio: ON' : 'Radio: OFF'}</span>
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {queue.map((item, idx) => {
              const active = idx === currentIndex;
              return (
                <div
                  key={`${item.id}-${idx}`}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                    active ? 'bg-white/12' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayQueueTrack(item)}
                    className="flex flex-1 min-w-0 items-center gap-3 text-left min-h-[44px]"
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                      <ArtworkImage src={item.artwork} alt={item.title} iconSize={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm font-medium ${active ? 'text-[#FF2E5B]' : 'text-white'}`}>
                        {item.title}
                      </div>
                      <div className="truncate text-xs text-slate-400">
                        {item.artist} · {formatDuration(item.durationSec)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(item.id)}
                    aria-label={`Remove ${item.title} from queue`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
