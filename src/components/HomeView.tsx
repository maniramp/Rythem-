import React, {useEffect, useState} from 'react';
import {
  ArrowRight,
  ChevronRight,
  Headphones,
  Heart,
  Pause,
  Play,
  SkipForward,
  UserRound,
} from 'lucide-react';
import type {CuratedPlaylist, HomeFeedResponse, Track} from '../types/music';
import {formatDuration} from '../utils/format';
import {ArtworkImage} from './ArtworkImage';
import {TrackRow} from './TrackRow';

interface HomeViewProps {
  feed: HomeFeedResponse | null;
  loading: boolean;
  error: string | null;
  currentTrack: Track | null;
  isPlaying: boolean;
  isLiked: (id: string) => boolean;
  onRetry: () => void;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onOpenPlaylist: (slug: string) => void;
  onOpenSinger: (slug: string) => void;
  onOpenAllSingers: () => void;
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onNext?: () => void;
  onOpenFullPlayer?: (tab?: 'player' | 'lyrics' | 'queue') => void;
}

const LANGUAGE_TILE_COLORS: Record<string, string> = {
  all: 'from-[#FF2E5B] to-[#B91C1C]',
  hindi: 'from-[#3B82F6] to-[#1D4ED8]',
  punjabi: 'from-[#EC4899] to-[#BE185D]',
  english: 'from-[#06B6D4] to-[#0E7490]',
  tamil: 'from-[#8B5CF6] to-[#6D28D9]',
  telugu: 'from-[#F97316] to-[#C2410C]',
  bhojpuri: 'from-[#10B981] to-[#047857]',
  haryanvi: 'from-[#E11D48] to-[#9F1239]',
  marathi: 'from-[#6366F1] to-[#4338CA]',
  bengali: 'from-[#14B8A6] to-[#0F766E]',
  kpop: 'from-[#D946EF] to-[#86198F]',
};

export const HomeView: React.FC<HomeViewProps> = ({
  feed,
  loading,
  error,
  currentTrack,
  isPlaying,
  isLiked,
  onRetry,
  onPlayTrack,
  onOpenPlaylist,
  onOpenSinger,
  onOpenAllSingers,
  onToggleLike,
  onAddToPlaylist,
  onAddToQueue,
  onNext,
  onOpenFullPlayer,
}) => {
  const [selectedLang, setSelectedLang] = useState<string>('all');
  const [langTracks, setLangTracks] = useState<Track[]>([]);
  const [langLabel, setLangLabel] = useState<string>('');
  const [langLoading, setLangLoading] = useState(false);

  useEffect(() => {
    if (selectedLang === 'all') {
      setLangTracks([]);
      setLangLabel('');
      return;
    }

    let cancelled = false;
    setLangLoading(true);
    fetch(`/api/music/language/${encodeURIComponent(selectedLang)}`)
      .then((r) => r.json())
      .then((data: {language?: string; tracks?: Track[]}) => {
        if (cancelled) return;
        setLangLabel(data.language || selectedLang);
        setLangTracks(data.tracks || []);
      })
      .catch(() => {
        if (!cancelled) setLangTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLangLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLang]);

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-52 sm:h-64 rounded-3xl bg-white/[0.05]" />
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 w-28 rounded-2xl bg-white/[0.05] shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-square rounded-2xl bg-white/[0.05]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !feed) {
    return (
      <div className="rounded-3xl bg-[#141424] border border-white/[0.07] p-8 text-center">
        <h2 className="font-display text-lg font-semibold text-white">
          Unable to load latest tracks
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          {error || 'Please check your connection and try again.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center justify-center rounded-full bg-[#FF2E5B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#ff456e] transition-colors min-h-[44px]"
        >
          Retry
        </button>
      </div>
    );
  }

  const spotlightTrack =
    currentTrack || feed.indiaTopTracks[0] || feed.youtubeTrending[0] || null;
  const spotlightQueue =
    feed.indiaTopTracks.length > 0 ? feed.indiaTopTracks : feed.youtubeTrending;

  const renderTrackCard = (track: Track, queue: Track[]) => {
    const active = currentTrack?.id === track.id;
    return (
      <div
        key={track.id}
        className="group rounded-2xl bg-[#141424] hover:bg-[#1D1D33] border border-white/[0.06] p-3 transition-colors"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
          <ArtworkImage src={track.artwork} alt={track.title} iconSize={28} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 to-transparent" />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 text-[10px] font-medium text-white/90 tabular-nums">
            <Headphones size={10} />
            {formatDuration(track.durationSec)}
          </span>
          <button
            type="button"
            onClick={() => onPlayTrack(track, queue)}
            aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className={`absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#FF2E5B] text-white shadow-lg transition-all duration-150 hover:scale-105 ${
              active
                ? 'opacity-100 translate-y-0'
                : 'opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0'
            }`}
          >
            {active && isPlaying ? (
              <Pause size={16} className="fill-white" />
            ) : (
              <Play size={16} className="fill-white ml-0.5" />
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={() => onPlayTrack(track, queue)}
          className="mt-2.5 block w-full text-left"
        >
          <div className={`truncate text-sm font-semibold ${active ? 'text-[#FF2E5B]' : 'text-white'}`}>
            {track.title}
          </div>
          <div className="mt-0.5 truncate text-xs text-slate-400">
            {track.artist}
          </div>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Resso Hero Split: Vibrant Crimson/Indigo Now-Playing Card + Desktop Featured Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left/Main Resso Crimson Greeting & Quick-Play Card */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FF2E5B] via-[#C81D65] to-[#2B1F68] p-5 sm:p-7 flex flex-col justify-between shadow-2xl shadow-[#FF2E5B]/15 min-h-[220px]">
          <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-white/10 blur-3xl" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white/80">
                For You · Original Music
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                {spotlightTrack ? spotlightTrack.title : 'Listen Free on Rhythm'}
              </h1>
              <p className="mt-1.5 text-sm text-white/85 truncate">
                {spotlightTrack
                  ? `${spotlightTrack.artist} · ${spotlightTrack.genre}`
                  : 'Hindi, Punjabi, English, 60s & 90s hits.'}
              </p>
            </div>
            {spotlightTrack && (
              <button
                type="button"
                onClick={() =>
                  onOpenFullPlayer
                    ? onOpenFullPlayer('player')
                    : onPlayTrack(spotlightTrack, spotlightQueue)
                }
                className="h-20 w-20 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl bg-black/30 shadow-xl ring-2 ring-white/25 hover:scale-[1.03] transition-transform"
              >
                <ArtworkImage src={spotlightTrack.artwork} alt={spotlightTrack.title} iconSize={30} />
              </button>
            )}
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2.5">
            {spotlightTrack && (
              <button
                type="button"
                onClick={() => onPlayTrack(spotlightTrack, spotlightQueue)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-[#0F1024] hover:bg-white/90 transition-colors min-h-[44px] whitespace-nowrap shadow-md"
              >
                {currentTrack?.id === spotlightTrack.id && isPlaying ? (
                  <>
                    <Pause size={16} className="fill-[#0F1024]" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={16} className="fill-[#0F1024]" />
                    <span>Play Now</span>
                  </>
                )}
              </button>
            )}

            {spotlightTrack && (
              <button
                type="button"
                onClick={() => onToggleLike(spotlightTrack)}
                aria-label="Favorite spotlight song"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40 transition-colors"
              >
                <Heart
                  size={18}
                  className={isLiked(spotlightTrack.id) ? 'fill-white text-white' : ''}
                />
              </button>
            )}

            {currentTrack && onNext && (
              <button
                type="button"
                onClick={onNext}
                aria-label="Next song"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40 transition-colors"
              >
                <SkipForward size={18} className="fill-white" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAllSingers}
              className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-4 py-2.5 text-xs font-semibold text-white hover:bg-black/40 transition-colors min-h-[44px] whitespace-nowrap ml-auto sm:ml-0"
            >
              <span>Browse Artists</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Right Resso Quick Chart Tiles (Desktop/Tablet) */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          {[
            {
              slug: '60s-classics',
              title: '60s Classics',
              sub: 'Rafi, Lata & Kishore',
              grad: 'from-[#1E293B] via-[#312E81] to-[#1E1B4B]',
              cover: feed.sixtiesTracks?.[0]?.artwork,
            },
            {
              slug: '90s-evergreen',
              title: '90s Superhits',
              sub: 'Sanu, Alka & Udit',
              grad: 'from-[#4C1D95] via-[#6D28D9] to-[#1E1B4B]',
              cover: feed.ninetiesTracks?.[0]?.artwork,
            },
            {
              slug: 'india-top',
              title: 'India Top 30',
              sub: 'Most played daily',
              grad: 'from-[#881337] via-[#BE123C] to-[#1E1B4B]',
              cover: feed.indiaTopTracks?.[1]?.artwork,
            },
            {
              slug: 'bollywood-latest',
              title: 'New Releases',
              sub: 'Latest originals',
              grad: 'from-[#0E7490] via-[#1D4ED8] to-[#1E1B4B]',
              cover: feed.bollywoodLatest?.[0]?.artwork,
            },
          ].map((tile) => (
            <button
              key={tile.slug}
              type="button"
              onClick={() => onOpenPlaylist(tile.slug)}
              className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${tile.grad} border border-white/[0.08] p-4 text-left flex flex-col justify-between min-h-[104px] hover:scale-[1.01] transition-transform`}
            >
              {tile.cover && (
                <img
                  src={tile.cover}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 rounded-xl object-cover rotate-12 opacity-75 group-hover:scale-110 transition-transform shadow-lg"
                />
              )}
              <div className="relative z-10 pr-8">
                <div className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                  {tile.title}
                </div>
                <div className="mt-1 text-[11px] text-white/75 truncate">{tile.sub}</div>
              </div>
              <div className="relative z-10 mt-3 inline-flex items-center gap-0.5 text-[11px] font-semibold text-white/90">
                <span>Play</span>
                <ChevronRight size={13} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Vibrant Resso Color Category Tiles (Every Language) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            Genres &amp; Languages
          </h2>
          {selectedLang !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedLang('all')}
              className="text-xs font-semibold text-[#FF2E5B] hover:text-[#ff597c]"
            >
              Show All
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedLang('all')}
            className={`px-5 py-3 rounded-2xl text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[48px] bg-gradient-to-br ${
              LANGUAGE_TILE_COLORS.all
            } ${
              selectedLang === 'all'
                ? 'text-white ring-2 ring-white shadow-lg shadow-[#FF2E5B]/25'
                : 'text-white/85 opacity-80 hover:opacity-100'
            }`}
          >
            All Music
          </button>
          {feed.languages.map((lang) => {
            const grad = LANGUAGE_TILE_COLORS[lang.code] || 'from-[#4F46E5] to-[#312E81]';
            const active = selectedLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setSelectedLang(lang.code)}
                className={`px-5 py-3 rounded-2xl text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[48px] bg-gradient-to-br ${grad} ${
                  active
                    ? 'text-white ring-2 ring-white shadow-lg'
                    : 'text-white/90 opacity-85 hover:opacity-100'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Filtered Language Feed */}
      {selectedLang !== 'all' ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {langLabel || selectedLang} Hits
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Original full-length songs &amp; official YouTube tracks
              </p>
            </div>
            {langTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTrack(langTracks[0], langTracks)}
                className="inline-flex items-center gap-2 rounded-full bg-[#FF2E5B] px-5 py-2 text-xs font-bold text-white hover:bg-[#ff456e] min-h-[40px] shrink-0"
              >
                <Play size={14} className="fill-white" />
                <span>Play All</span>
              </button>
            )}
          </div>

          {langLoading ? (
            <div className="space-y-2.5 animate-pulse">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-white/[0.05]" />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl bg-[#141424] border border-white/[0.06] p-2 divide-y divide-white/[0.05]">
              {langTracks.map((track, idx) => (
                <TrackRow
                  key={`${track.id}-${idx}`}
                  track={track}
                  index={idx}
                  isCurrent={currentTrack?.id === track.id}
                  isPlaying={isPlaying}
                  isLiked={isLiked(track.id)}
                  onPlay={() => onPlayTrack(track, langTracks)}
                  onToggleLike={() => onToggleLike(track)}
                  onAddToPlaylist={() => onAddToPlaylist(track)}
                  onAddToQueue={() => onAddToQueue(track)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Popular Artists */}
          {feed.singers && feed.singers.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                    Popular Artists
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tap any singer for their playlist
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAllSingers}
                  className="text-xs font-semibold text-[#FF2E5B] hover:text-[#ff597c] whitespace-nowrap shrink-0 min-h-[40px] px-2"
                >
                  See all
                </button>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {feed.singers.map((singer) => (
                  <button
                    key={singer.slug}
                    type="button"
                    onClick={() => onOpenSinger(singer.slug)}
                    className="group flex flex-col items-center text-center w-24 sm:w-28 shrink-0"
                  >
                    <div className="h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full bg-zinc-900 ring-2 ring-white/10 group-hover:ring-[#FF2E5B] transition-all shadow-lg">
                      {singer.image ? (
                        <ArtworkImage src={singer.image} alt={singer.name} iconSize={24} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#1D1D33] text-slate-400">
                          <UserRound size={28} />
                        </div>
                      )}
                    </div>
                    <div className="mt-2.5 w-full truncate text-xs sm:text-sm font-semibold text-white">
                      {singer.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {singer.language}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* For You / Trending on YouTube */}
          {feed.youtubeTrending && feed.youtubeTrending.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                    For You · Trending
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Fresh official songs &amp; YouTube hits
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {feed.youtubeTrending
                  .slice(0, 5)
                  .map((track) => renderTrackCard(track, feed.youtubeTrending))}
              </div>
            </section>
          )}

          {/* 60s Evergreen Classics */}
          {feed.sixtiesTracks && feed.sixtiesTracks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                    60s Evergreen Classics
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Rafi, Lata, Kishore &amp; Mukesh golden originals
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlaylist('60s-classics')}
                  className="text-xs font-semibold text-[#FF2E5B] hover:text-[#ff597c] whitespace-nowrap shrink-0 min-h-[40px] px-2"
                >
                  See all
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {feed.sixtiesTracks
                  .slice(0, 5)
                  .map((track) => renderTrackCard(track, feed.sixtiesTracks))}
              </div>
            </section>
          )}

          {/* 90s Bollywood Superhits */}
          {feed.ninetiesTracks && feed.ninetiesTracks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                    90s Bollywood Superhits
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Kumar Sanu, Udit Narayan &amp; Alka Yagnik classics
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlaylist('90s-evergreen')}
                  className="text-xs font-semibold text-[#FF2E5B] hover:text-[#ff597c] whitespace-nowrap shrink-0 min-h-[40px] px-2"
                >
                  See all
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {feed.ninetiesTracks
                  .slice(0, 5)
                  .map((track) => renderTrackCard(track, feed.ninetiesTracks))}
              </div>
            </section>
          )}

          {/* Top Charts List (Resso Desktop Table Look) */}
          {feed.indiaTopTracks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                    Top Charts
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Most streamed original songs across India
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlaylist('india-top')}
                  className="text-xs font-semibold text-[#FF2E5B] hover:text-[#ff597c] whitespace-nowrap shrink-0 min-h-[40px] px-2"
                >
                  Full chart
                </button>
              </div>
              <div className="rounded-3xl bg-gradient-to-b from-[#171731] to-[#111124] border border-white/[0.06] p-2 sm:p-3 divide-y divide-white/[0.04]">
                {feed.indiaTopTracks.slice(0, 10).map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    isCurrent={currentTrack?.id === track.id}
                    isPlaying={isPlaying}
                    isLiked={isLiked(track.id)}
                    onPlay={() => onPlayTrack(track, feed.indiaTopTracks)}
                    onToggleLike={() => onToggleLike(track)}
                    onAddToPlaylist={() => onAddToPlaylist(track)}
                    onAddToQueue={() => onAddToQueue(track)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Curated Mixes */}
          <section>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white mb-4">
              Curated Playlists
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {feed.featuredPlaylists.map((pl: CuratedPlaylist) => (
                <button
                  key={pl.slug}
                  type="button"
                  onClick={() => onOpenPlaylist(pl.slug)}
                  className="group text-left rounded-2xl bg-[#141424] border border-white/[0.06] p-3 hover:bg-[#1D1D33] transition-colors"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900">
                    <ArtworkImage src={pl.coverImage} alt={pl.title} iconSize={28} />
                  </div>
                  <div className="mt-3 text-sm font-semibold text-white truncate">
                    {pl.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400 truncate">
                    {pl.accentLabel} · {pl.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
