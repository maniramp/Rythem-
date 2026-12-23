import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleHelp,
  Copy,
  Download,
  ListMusic,
  Loader2,
  Plus,
  PlusCircle,
  Radio,
  Share2,
  Trash2,
  UserRound,
  Waves,
  X,
} from 'lucide-react';
import type {Track} from '../types/music';
import {formatDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';

interface TrackActionSheetProps {
  track: Track | null;
  collectionTitle?: string;
  collectionTracks?: Track[];
  isLiked: boolean;
  isDownloading: boolean;
  isDownloaded: boolean;
  isRadioActive?: boolean;
  radioLoading?: boolean;
  onClose: () => void;
  onShare: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onDownload: (track: Track) => void;
  onDownloadCollection?: (tracks: Track[]) => void;
  onGoToArtist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onGoToRadio: (track: Track) => void;
  onStopRadio?: () => void;
  onAddToPlaylist: (track: Track) => void;
  onRemoveFromPlaylist?: () => void;
  onToast: (msg: string) => void;
}

function generateRhythmBars(seedStr: string, count = 23): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const norm = (Math.abs(hash) % 100) / 100;
    bars.push(Math.round(22 + norm * 78));
  }
  return bars;
}

export const TrackActionSheet: React.FC<TrackActionSheetProps> = ({
  track,
  collectionTitle,
  collectionTracks,
  isLiked,
  isDownloading,
  isDownloaded,
  isRadioActive = false,
  radioLoading = false,
  onClose,
  onShare,
  onToggleLike,
  onDownload,
  onDownloadCollection,
  onGoToArtist,
  onAddToQueue,
  onGoToRadio,
  onStopRadio,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onToast,
}) => {
  const [subView, setSubView] = useState<'menu' | 'code' | 'legal'>('menu');
  const [copiedCode, setCopiedCode] = useState(false);

  React.useEffect(() => {
    setSubView('menu');
    setCopiedCode(false);
  }, [track?.id, collectionTitle]);

  const bars = useMemo(
    () => (track ? generateRhythmBars(`${track.id}:${track.title}`) : []),
    [track],
  );

  if (!track) return null;

  const isCollectionMode = Boolean(collectionTracks && collectionTracks.length > 1 && collectionTitle);
  const displayTitle = isCollectionMode ? collectionTitle : track.title;
  const displaySubtitle = isCollectionMode
    ? `${track.artist.split(',')[0]} · ${collectionTracks?.length} songs`
    : track.artist;

  const shareText = `${displayTitle} — ${track.artist} on Rhythm`;

  const handleCopyCode = () => {
    const codeText = `rhythm://track/${track.id} (${shareText})`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(codeText).catch(() => {});
    }
    setCopiedCode(true);
    onToast('Rhythm code copied');
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleClose = () => {
    setSubView('menu');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#16162A] border-t sm:border border-white/10 shadow-2xl pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-white/25" />
        </div>

        {/* Header */}
        <div className="flex items-center gap-3.5 px-5 pt-3 pb-4 border-b border-white/[0.08]">
          {subView !== 'menu' && (
            <button
              type="button"
              onClick={() => setSubView('menu')}
              aria-label="Back to menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-900 shadow-md">
            <ArtworkImage src={track.artwork} alt={displayTitle || track.title} iconSize={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold text-white">
              {displayTitle}
            </div>
            <div className="truncate text-xs text-zinc-400 mt-0.5">{displaySubtitle}</div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close options"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {subView === 'menu' && (
          <div className="py-2">
            {/* Share */}
            <button
              type="button"
              onClick={() => {
                onShare(track);
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <Share2 size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Share</span>
            </button>

            {/* Add to Your Library */}
            <button
              type="button"
              onClick={() => {
                onToggleLike(track);
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              {isLiked ? (
                <CheckCircle2 size={21} className="text-[#FF2E5B] shrink-0" />
              ) : (
                <PlusCircle size={21} className="text-slate-300 shrink-0" />
              )}
              <span className="flex-1">
                {isLiked ? 'Remove from Your Library' : 'Add to Your Library'}
              </span>
            </button>

            {/* Download (One-click FREE direct file download) */}
            <button
              type="button"
              disabled={isDownloading}
              onClick={() => {
                if (isCollectionMode && onDownloadCollection && collectionTracks) {
                  onDownloadCollection(collectionTracks);
                } else {
                  onDownload(track);
                }
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-slate-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 size={21} className="text-[#FF2E5B] animate-spin shrink-0" />
              ) : isDownloaded && !isCollectionMode ? (
                <CheckCircle2 size={21} className="text-[#FF2E5B] shrink-0" />
              ) : (
                <Download size={21} className="text-slate-300 shrink-0" />
              )}
              <span className="flex-1">
                {isCollectionMode
                  ? 'Download All Songs'
                  : isDownloading
                    ? 'Downloading...'
                    : isDownloaded
                      ? 'Download Again'
                      : 'Download'}
              </span>
              <span className="text-xs font-semibold text-[#FF6B8A]">
                {track.source === 'saavn' ? 'Free File' : 'Stream Only'}
              </span>
            </button>

            {/* Go to artist */}
            <button
              type="button"
              onClick={() => {
                onGoToArtist(track);
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <UserRound size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Go to artist</span>
            </button>

            {/* Add to Queue */}
            <button
              type="button"
              onClick={() => {
                onAddToQueue(track);
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <ListMusic size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Add to Queue</span>
            </button>

            {/* Go to album/song radio with clear ON/OFF switch */}
            <button
              type="button"
              disabled={radioLoading}
              onClick={() => {
                if (isRadioActive && onStopRadio) {
                  onStopRadio();
                } else {
                  onGoToRadio(track);
                }
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors disabled:opacity-60"
            >
              <Radio size={21} className={isRadioActive ? 'text-[#FF2E5B] shrink-0' : 'text-slate-300 shrink-0'} />
              <div className="flex-1 min-w-0">
                <div>{isCollectionMode ? 'Go to album radio' : 'Go to song radio'}</div>
                <div className="text-[11px] font-normal text-slate-400">
                  {isRadioActive ? 'ON · Playing related songs continuously' : 'OFF · Tap to play similar songs'}
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide transition-colors shrink-0 ${
                  isRadioActive
                    ? 'bg-[#FF2E5B] text-white'
                    : 'bg-white/10 text-slate-300 border border-white/15'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRadioActive ? 'bg-white' : 'bg-slate-500'
                  }`}
                />
                {isRadioActive ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Add to playlist */}
            <button
              type="button"
              onClick={() => {
                onAddToPlaylist(track);
                handleClose();
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <Plus size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Add to playlist</span>
            </button>

            {/* Show Rhythm Code */}
            <button
              type="button"
              onClick={() => setSubView('code')}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <Waves size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Show Rhythm Code</span>
            </button>

            {/* Legal disclosure */}
            <button
              type="button"
              onClick={() => setSubView('legal')}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-zinc-100 hover:bg-white/[0.06] active:bg-white/10 transition-colors"
            >
              <CircleHelp size={21} className="text-zinc-300 shrink-0" />
              <span className="flex-1">Legal disclosure</span>
            </button>

            {onRemoveFromPlaylist && (
              <button
                type="button"
                onClick={() => {
                  onRemoveFromPlaylist();
                  handleClose();
                }}
                className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 size={21} className="shrink-0" />
                <span className="flex-1">Remove from playlist</span>
              </button>
            )}
          </div>
        )}

        {subView === 'code' && (
          <div className="p-6 flex flex-col items-center text-center">
            <div className="w-full max-w-[290px] rounded-2xl bg-[#0B0B14] border border-white/10 p-5 shadow-xl">
              <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#141424]">
                <ArtworkImage src={track.artwork} alt={track.title} iconSize={48} />
              </div>

              {/* Rhythm Waveform Code */}
              <div className="mt-4 flex items-center justify-center gap-1 h-11 rounded-xl bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-3">
                <span className="font-display font-black text-white text-base mr-1">R</span>
                <div className="flex items-center gap-[3px] h-7">
                  {bars.map((height, idx) => (
                    <span
                      key={idx}
                      style={{height: `${height}%`}}
                      className="w-[3px] rounded-full bg-white/95"
                    />
                  ))}
                </div>
              </div>

              <div className="mt-4 text-sm font-bold text-white truncate">{displayTitle}</div>
              <div className="text-xs text-slate-400 truncate mt-0.5">{displaySubtitle}</div>
            </div>

            <div className="mt-5 flex w-full max-w-[290px] gap-2.5">
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex-1 inline-flex items-center justify-center gap-2 h-11 rounded-full bg-[#FF2E5B] text-sm font-semibold text-white hover:bg-[#ff456e] transition-colors"
              >
                {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={() => onShare(track)}
                className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/15"
              >
                <Share2 size={16} />
                <span>Share</span>
              </button>
            </div>
          </div>
        )}

        {subView === 'legal' && (
          <div className="p-5 space-y-4 text-sm">
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-4 space-y-2.5">
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Title</span>
                <span className="text-white text-right font-medium truncate">{track.title}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Artist</span>
                <span className="text-white text-right truncate">{track.artist}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Album</span>
                <span className="text-white text-right truncate">{track.album}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Language / Genre</span>
                <span className="text-white text-right">{track.genre}</span>
              </div>
              {track.releaseYear && (
                <div className="flex justify-between gap-3">
                  <span className="text-zinc-400">Year</span>
                  <span className="text-white text-right tabular-nums">{track.releaseYear}</span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Duration</span>
                <span className="text-white text-right tabular-nums">
                  {formatDuration(track.durationSec)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-zinc-400">Audio Source</span>
                <span className="text-[#FF6B8A] text-right font-medium">
                  {track.source === 'saavn' ? 'Official Studio Stream (Up to 320 kbps)' : 'Official YouTube Embed'}
                </span>
              </div>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Rhythm displays and plays original licensed catalog recordings from official
              providers. All copyrights, trademarks, and master recordings belong to their
              respective artists, composers, and music labels. AI-generated, duplicate, and cover
              uploads are automatically filtered out.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
