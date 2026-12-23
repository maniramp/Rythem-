import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Headphones,
  Play,
  Radio,
  Search,
  Shuffle,
  Tv2,
  X,
} from 'lucide-react';
import type {Track, YouTubeChannel} from '../types/music';
import {ArtworkImage} from './ArtworkImage';
import {TrackRow} from './TrackRow';

interface SearchViewProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLiked: (id: string) => boolean;
  onPlayTrack: (track: Track, queue: Track[]) => void;
  onToggleLike: (track: Track) => void;
  onAddToPlaylist: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylist: (slug: string) => void;
}

type SearchFilter = 'all' | 'audio' | 'youtube' | 'channels' | 'podcast';

interface SuggestionItem {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  track: Track;
}

const FEATURED_CHANNELS: Array<{name: string; handle: string; tag: string; grad: string}> = [
  {name: '7clouds', handle: '/@7clouds', tag: '34M+ · Lyrics & Hits', grad: 'from-[#2A1B5E] to-[#171630]'},
  {name: 'T-Series', handle: '/@tseries', tag: '317M+ · Bollywood', grad: 'from-[#6B152A] to-[#1C1226]'},
  {name: 'Sony Music India', handle: '/@SonyMusicIndia', tag: '60M+ · Official', grad: 'from-[#182E66] to-[#12162E]'},
  {name: 'Zee Music Company', handle: '/@zeemusiccompany', tag: '115M+ · Hindi Hits', grad: 'from-[#144B63] to-[#11192E]'},
  {name: 'YRF', handle: '/@yrf', tag: '60M+ · Originals', grad: 'from-[#5E1A3C] to-[#1E142D]'},
  {name: 'Coke Studio', handle: '/@cokestudio', tag: '15M+ · Live Hits', grad: 'from-[#5A1E52] to-[#1A132C]'},
];

const PODCAST_SHORTCUTS = [
  {label: 'The Ranveer Show', query: 'The Ranveer Show podcast', grad: 'from-[#3B1F68] to-[#16152B]'},
  {label: 'Raj Shamani Podcast', query: 'Raj Shamani podcast', grad: 'from-[#1A3566] to-[#14172C]'},
  {label: 'Hindi Stories & Horror', query: 'Hindi horror story podcast', grad: 'from-[#5A1833] to-[#1A1228]'},
  {label: 'Music & Singer Talks', query: 'Arijit Singh interview podcast', grad: 'from-[#124A59] to-[#12172B]'},
];

const LANGUAGE_SHORTCUTS = [
  {label: 'Hindi Hits', query: 'Hindi Latest Bollywood Hit Song', grad: 'from-[#E11D48] via-[#B91C5E] to-[#4C1D95]'},
  {label: 'Punjabi Beats', query: 'Latest Punjabi Hit Song', grad: 'from-[#4F46E5] via-[#3B3899] to-[#1E1B4B]'},
  {label: 'Tamil Songs', query: 'Latest Tamil Hit Song', grad: 'from-[#0284C7] via-[#0369A1] to-[#1E293B]'},
  {label: 'Telugu Songs', query: 'Latest Telugu Hit Song', grad: 'from-[#DB2777] via-[#9D174D] to-[#3B0764]'},
  {label: 'Bhojpuri Hits', query: 'Latest Bhojpuri Hit Song', grad: 'from-[#C026D3] via-[#86198F] to-[#2E1065]'},
  {label: 'Haryanvi Songs', query: 'Latest Haryanvi Hit Song', grad: 'from-[#2563EB] via-[#1D4ED8] to-[#172554]'},
  {label: 'Marathi Hits', query: 'Latest Marathi Hit Song', grad: 'from-[#0891B2] via-[#0E7490] to-[#164E63]'},
  {label: 'Bengali Songs', query: 'Latest Bengali Hit Song', grad: 'from-[#7C3AED] via-[#5B21B6] to-[#2E1065]'},
  {label: 'English Pop', query: 'Latest English Pop Hit Song', grad: 'from-[#FF2E5B] via-[#E11D48] to-[#4F46E5]'},
  {label: 'K-Pop Hits', query: 'BTS Jungkook Blackpink Hit Song', grad: 'from-[#EC4899] via-[#9333EA] to-[#312E81]'},
];

export const SearchView: React.FC<SearchViewProps> = ({
  currentTrack,
  isPlaying,
  isLiked,
  onPlayTrack,
  onToggleLike,
  onAddToPlaylist,
  onAddToQueue,
  onOpenPlaylist,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [results, setResults] = useState<Track[]>([]);
  const [channels, setChannels] = useState<YouTubeChannel[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Selected YouTube channel browser state
  const [selectedChannel, setSelectedChannel] = useState<{
    id: string;
    name: string;
    handle: string;
    avatar?: string;
  } | null>(null);
  const [channelTracks, setChannelTracks] = useState<Track[]>([]);
  const [loadingChannel, setLoadingChannel] = useState(false);

  // Strictly original song autocomplete suggestions (only in song filters)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || filter === 'channels' || filter === 'podcast') {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/music/suggest?q=${encodeURIComponent(trimmed)}`,
          {signal: controller.signal},
        );
        const data = (await res.json()) as {suggestions?: SuggestionItem[]};
        setSuggestions(data.suggestions || []);
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filter]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setChannels([]);
      setSearched(false);
      setSearchError(false);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setSearchError(false);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/music/search?q=${encodeURIComponent(trimmed)}&filter=${filter}`,
          {signal: controller.signal},
        );
        if (!res.ok) throw new Error('search_failed');
        const data = (await res.json()) as {tracks?: Track[]; channels?: YouTubeChannel[]};
        if (!controller.signal.aborted) {
          setResults(data.tracks || []);
          setChannels(data.channels || []);
          setSearched(true);
        }
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setChannels([]);
          setSearchError(true);
          setSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filter, retryKey]);

  const openChannel = async (ch: {id: string; name: string; handle: string; avatar?: string}) => {
    setSelectedChannel(ch);
    setShowSuggestions(false);
    setLoadingChannel(true);
    setChannelTracks([]);
    try {
      const params = new URLSearchParams({
        channelId: ch.id || '',
        handle: ch.handle || '',
        name: ch.name,
      });
      const res = await fetch(`/api/music/youtube-channel?${params.toString()}`);
      const data = (await res.json()) as {tracks?: Track[]};
      setChannelTracks(data.tracks || []);
    } catch {
      setChannelTracks([]);
    } finally {
      setLoadingChannel(false);
    }
  };

  // Channel Songs Browser View
  if (selectedChannel) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedChannel(null)}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white min-h-[40px]"
        >
          <ArrowLeft size={16} />
          <span>Back to Search</span>
        </button>

        <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-end gap-5 rounded-3xl bg-gradient-to-br from-[#FF2E5B]/35 via-[#2B1F68] to-[#111328] border border-white/[0.08] p-5 sm:p-7 shadow-2xl">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#FF2E5B]/25 blur-3xl" />
          <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-full bg-[#141424] ring-2 ring-[#FF2E5B]/60 shadow-xl flex items-center justify-center">
            {selectedChannel.avatar ? (
              <ArtworkImage src={selectedChannel.avatar} alt={selectedChannel.name} iconSize={36} />
            ) : (
              <Tv2 size={36} className="text-[#FF6B8A]" />
            )}
          </div>

          <div className="relative min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#FF6B8A]">YouTube Channel</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white truncate">
              {selectedChannel.name}
            </h1>
            {selectedChannel.handle && (
              <p className="mt-0.5 text-xs text-slate-300">{selectedChannel.handle.replace(/^\//, '')}</p>
            )}
            <p className="mt-2 text-xs text-slate-300/90 tabular-nums">
              {loadingChannel ? 'Loading videos...' : `${channelTracks.length} playable songs & videos`}
            </p>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                disabled={channelTracks.length === 0}
                onClick={() => channelTracks[0] && onPlayTrack(channelTracks[0], channelTracks)}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-6 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40 min-h-[42px] shadow-lg shadow-[#FF2E5B]/25 transition-all"
              >
                <Play size={16} className="fill-white" />
                <span>Play All</span>
              </button>
              <button
                type="button"
                disabled={channelTracks.length === 0}
                onClick={() => {
                  const shuffled = [...channelTracks].sort(() => Math.random() - 0.5);
                  if (shuffled[0]) onPlayTrack(shuffled[0], shuffled);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/15 disabled:opacity-40 min-h-[42px] transition-colors"
              >
                <Shuffle size={15} />
                <span>Shuffle</span>
              </button>
            </div>
          </div>
        </div>

        {loadingChannel ? (
          <div className="space-y-2.5 animate-pulse">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-white/[0.05]" />
            ))}
          </div>
        ) : channelTracks.length === 0 ? (
          <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
            <p className="text-sm font-medium text-white">No playable songs found for this channel</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#141424]/90 border border-white/[0.06] p-2 divide-y divide-white/[0.04]">
            {channelTracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}-${idx}`}
                track={track}
                index={idx}
                isCurrent={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                isLiked={isLiked(track.id)}
                onPlay={() => onPlayTrack(track, channelTracks)}
                onToggleLike={() => onToggleLike(track)}
                onAddToPlaylist={() => onAddToPlaylist(track)}
                onAddToQueue={() => onAddToQueue(track)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Search Songs, Channels &amp; Podcasts
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Original songs &amp; million-subscriber YouTube music, channels &amp; podcasts prioritized first
        </p>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="search"
            value={query}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder={
              filter === 'channels'
                ? 'Search YouTube channel (e.g. 7clouds, T-Series)...'
                : filter === 'podcast'
                  ? 'Search any YouTube podcast or episode...'
                  : 'Search original song, singer, YouTube channel, or podcast...'
            }
            className="w-full h-12 rounded-2xl bg-[#141424] border border-white/10 pl-11 pr-11 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF2E5B] transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
              }}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
            >
              <X size={16} />
            </button>
          )}

          {/* Strictly Original Song Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-[54px] z-30 rounded-2xl bg-[#16162A] border border-white/10 shadow-2xl overflow-hidden backdrop-blur-xl">
              <div className="px-3.5 py-2 text-[11px] font-semibold text-[#FF6B8A] border-b border-white/[0.06]">
                Original Song Suggestions
              </div>
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setShowSuggestions(false);
                    onPlayTrack(s.track, suggestions.map((item) => item.track));
                  }}
                  className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.07] transition-colors"
                >
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#0E0E1A]">
                    <ArtworkImage src={s.artwork} alt={s.title} iconSize={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">{s.title}</div>
                    <div className="truncate text-xs text-slate-400">{s.artist}</div>
                  </div>
                  <Play size={14} className="text-[#FF2E5B] shrink-0 fill-[#FF2E5B]" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'audio', label: 'Songs'},
              {id: 'youtube', label: 'YouTube'},
              {id: 'channels', label: 'Channels'},
              {id: 'podcast', label: 'Podcasts'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[38px] ${
                filter === tab.id
                  ? 'bg-[#FF2E5B] text-white font-semibold shadow-md shadow-[#FF2E5B]/25'
                  : 'bg-[#141424] border border-white/[0.07] text-slate-300 hover:bg-[#1D1D33] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2.5 animate-pulse">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-white/[0.04]" />
          ))}
        </div>
      ) : searched ? (
        <div className="space-y-6">
          {searchError ? (
            <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center space-y-3">
              <p className="text-sm font-medium text-white">Search took too long or failed</p>
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="inline-flex items-center justify-center rounded-full bg-[#FF2E5B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#ff456e] min-h-[38px]"
              >
                Try Again
              </button>
            </div>
          ) : filter === 'channels' ? (
            channels.length === 0 ? (
              <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
                <p className="text-sm font-medium text-white">No matching YouTube channels found</p>
              </div>
            ) : (
              <div>
                <h2 className="font-display text-base font-semibold text-white mb-3 flex items-center gap-2">
                  <Tv2 size={17} className="text-[#FF2E5B]" />
                  <span>Top YouTube Channels</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {channels.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => openChannel(ch)}
                      className="flex items-center gap-3.5 rounded-2xl bg-[#141424] border border-white/[0.06] p-3.5 text-left hover:bg-[#1D1D33] hover:border-[#FF2E5B]/40 transition-all"
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#0E0E1A] ring-1 ring-white/10">
                        <ArtworkImage src={ch.avatar} alt={ch.name} iconSize={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate text-sm font-semibold text-white">{ch.name}</span>
                          {ch.isVerified && (
                            <BadgeCheck size={15} className="text-[#FF6B8A] shrink-0" />
                          )}
                        </div>
                        <div className="truncate text-xs text-slate-400 mt-0.5 tabular-nums">
                          {ch.subscriberText || (ch.handle ? ch.handle.replace(/^\//, '') : 'Open channel')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : results.length === 0 ? (
            <div className="rounded-2xl bg-[#141424] border border-white/[0.06] p-10 text-center">
              <p className="text-sm font-medium text-white">No matching results found</p>
              <p className="mt-1 text-xs text-slate-400">
                Try another title or switch filter to Songs, YouTube, Channels, or Podcasts.
              </p>
            </div>
          ) : (
            <div>
              <h2 className="font-display text-base font-semibold text-white mb-3 flex items-center gap-2">
                {filter === 'podcast' ? (
                  <Headphones size={17} className="text-[#FF2E5B]" />
                ) : filter === 'youtube' ? (
                  <Tv2 size={17} className="text-[#FF2E5B]" />
                ) : (
                  <Radio size={17} className="text-[#FF2E5B]" />
                )}
                <span>
                  {filter === 'podcast'
                    ? 'Top Podcasts'
                    : filter === 'youtube'
                      ? 'YouTube Songs & Podcasts'
                      : 'Original Songs'}
                </span>
              </h2>
              <div className="rounded-2xl bg-[#141424]/90 border border-white/[0.06] p-2 divide-y divide-white/[0.04]">
                {results.map((track, idx) => (
                  <TrackRow
                    key={`${track.id}-${idx}`}
                    track={track}
                    index={idx}
                    isCurrent={currentTrack?.id === track.id}
                    isPlaying={isPlaying}
                    isLiked={isLiked(track.id)}
                    onPlay={() => onPlayTrack(track, results)}
                    onToggleLike={() => onToggleLike(track)}
                    onAddToPlaylist={() => onAddToPlaylist(track)}
                    onAddToQueue={() => onAddToQueue(track)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-7">
          {/* Popular YouTube Channels */}
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <Tv2 size={18} className="text-[#FF2E5B]" />
              <span>YouTube Music Channels</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {FEATURED_CHANNELS.map((ch) => (
                <button
                  key={ch.handle}
                  type="button"
                  onClick={() => openChannel({id: '', name: ch.name, handle: ch.handle})}
                  className={`rounded-2xl bg-gradient-to-br ${ch.grad} border border-white/[0.08] p-4 text-left hover:brightness-115 hover:border-[#FF2E5B]/50 transition-all min-h-[76px]`}
                >
                  <div className="font-display text-sm font-semibold text-white truncate">
                    {ch.name}
                  </div>
                  <div className="mt-1 text-xs text-[#FF6B8A] truncate">{ch.tag}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Podcasts Shortcuts */}
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <Headphones size={18} className="text-[#FF2E5B]" />
              <span>YouTube Podcasts</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PODCAST_SHORTCUTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setFilter('podcast');
                    setQuery(p.query);
                  }}
                  className={`rounded-2xl bg-gradient-to-br ${p.grad} border border-white/[0.08] p-4 text-left hover:brightness-115 transition-all min-h-[72px]`}
                >
                  <div className="font-display text-sm font-semibold text-white truncate">
                    {p.label}
                  </div>
                  <div className="mt-1 text-xs text-slate-300/80">Play Episodes</div>
                </button>
              ))}
            </div>
          </div>

          {/* Language Shortcuts */}
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-3">
              Search YouTube Songs by Language
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {LANGUAGE_SHORTCUTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setFilter('youtube');
                    setQuery(item.query);
                  }}
                  className={`rounded-2xl bg-gradient-to-br ${item.grad} p-4 text-left hover:brightness-110 transition-all min-h-[78px] flex flex-col justify-between shadow-lg shadow-black/25`}
                >
                  <div className="font-display text-[15px] font-bold text-white leading-snug">
                    {item.label}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-white/80">YouTube Full</div>
                </button>
              ))}
            </div>
          </div>

          {/* Popular Mixes */}
          <div>
            <h2 className="font-display text-lg font-semibold text-white mb-3">
              Popular Mixes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {label: '60s Evergreen Classics', slug: '60s-classics'},
                {label: '90s Bollywood Hits', slug: '90s-evergreen'},
                {label: 'Bollywood Latest', slug: 'bollywood-latest'},
                {label: 'Punjabi Fire', slug: 'punjabi-hits'},
                {label: 'India Top Charts', slug: 'india-top'},
              ].map((mix) => (
                <button
                  key={mix.slug}
                  type="button"
                  onClick={() => onOpenPlaylist(mix.slug)}
                  className="flex items-center justify-between rounded-2xl bg-[#141424] border border-white/[0.06] p-4 text-left hover:bg-[#1D1D33] hover:border-[#FF2E5B]/35 transition-all min-h-[56px]"
                >
                  <span className="font-display text-sm font-semibold text-white">
                    {mix.label}
                  </span>
                  <span className="text-xs font-medium text-[#FF6B8A]">Open</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
