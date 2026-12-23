import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface NormalizedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  streamUrl: string;
  youtubeId?: string;
  durationSec: number;
  isFullLength: boolean;
  source: 'saavn' | 'youtube';
  genre: string;
  releaseYear?: string;
  playCount?: number;
  viewCount?: number;
  isVerified?: boolean;
}

interface SingerProfile {
  slug: string;
  name: string;
  language: string;
  image: string;
  tagline: string;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttl = CACHE_TTL_MS): T {
  cache.set(key, {data, expiresAt: Date.now() + ttl});
  return data;
}

function decodeHtml(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const NON_ORIGINAL_PATTERN =
  /\b(ai\s*cover|ai\s*version|ai\s*generated|ai\s*song|ai\s*voice|ai\s*mashup|suno|udio|8d\s*audio|16d\s*audio|3d\s*audio|slowed|reverb|nightcore|lofi|lo-fi|flip|sped\s*up|bass\s*boosted|jukebox|nonstop|mega\s*mix|mashup|medley|remix|remixes|dance\s*mix|club\s*mix|dj|instrumental|karaoke|ringtone|bgm|background\s*score|piano\s*version|guitar\s*version|flute\s*version|violin\s*version|reimagined|recreated|jhankar|reprise|unplugged|acoustic|film\s*version|cover\s*version|cover\s*song|cover\s*band|covers|tribute|rendition|parody|fan\s*-?\s*made|sing\s*along|teaser|trailer|promo|whatsapp\s*status|status\s*video|sad\s*version|female\s*version|male\s*version|slow\s*version|soulful\s*version|extended\s*version|live\s*version|live\s*performance|live\s*session|live\s*concert|live\s*in\s*concert|live\s*sang|indian\s*idol|sa\s*re\s*ga\s*ma\s*pa|superstar\s*singer)\b/i;

// Catches standalone cover labels ("Song - Cover", "Song Cover - Artist", "Song (Cover by X)", "Acoustic Cover", "Song Cover", "#cover", Hindi "कवर")
// without falsely rejecting legitimate originals like "Cover Me In Sunshine", "Cover Girl", or "Take Cover".
const COVER_TITLE_PATTERN =
  /(?:[([{|:\-–—]\s*[^)\]}|\-–—]*\bcover\b|\bcover\s*[-–—|:(]|#\s*cover\b|\bcover\s+(?:by|song|version|track|video|audio|session|mashup|medley|feat\.?|ft\.?|of|artist|music|band|singer|mix|edit)\b|\b(?:acoustic|piano|guitar|flute|violin|ukulele|drum|bass|cello|harp|sax|saxophone|tabla|sitar|harmonium|bansuri|vocal|voice|singing|singer|song|music|male|female|hindi|english|punjabi|soft|slow|sad|rock|metal|jazz|pop|lofi|lo-fi|live|unplugged|karaoke|instrumental|reimagined|studio|bedroom|home|solo|duet|indian|bhojpuri|tamil|telugu|marathi|bengali|viral|trending|romantic|new|official|best|full|short|easy|simple|beautiful|soulful|chill|rap|hip\s*hop|reggae|country|folk|indie|edm|trap|house|deep|dark|epic|orchestral|symphonic|choir|acapella|a\s*cappella|fan|my|our|his|her|this|their)\s+cover\b|(?<!\b(?:take|under|for|deep)\s)\bcover\s*$|(?:कवर|ट्रिब्यूट|पैरोडी|कैराओके))/i;

const COVER_ARTIST_PATTERN =
  /\b(covers?|tribute|karaoke|sing\s*along|rendition|parody|fan\s*-?\s*made|cover\s*band|piano)\b/i;

const COVER_ALBUM_PATTERN =
  /\b(covers|cover\s+(?:song|songs|version|versions|album|hits|collection|sessions?|track|tracks|ep|mix|tape)|tribute|karaoke|sing\s*along|rendition|parody|fan\s*-?\s*made|cover\s*band|remixes|remix|lofi|lo-fi|instrumental|jhankar|chill\s*mix|slowed|reverb|nightcore|sped\s*up)\b/i;

const COMPILATION_ALBUM_PATTERN =
  /\b(best of|hits of|top\s*\d+|collection|legendary hits|evergreen|superhits|bollywood queens|bollywood babes|world music day|monsoon|tour hits|love songs|romantic soft|party hits|playlist|essentials|rewind|throwback|jukebox|mashup|remix|instrumental|lofi|lo-fi|dj\s|special|vol\.|volume|greatest hits|all time hits|gold hits|nonstop)\b/i;

const NOISE_TITLE_PHRASES =
  /\b(full\s*song|full\s*video|official\s*video|official\s*audio|official\s*music\s*video|official\s*lyric|official\s*lyrical|lyric\s*video|lyrics\s*video|lyrical\s*video|lyrical|lyrics|video\s*song|audio\s*song|film\s*version|original\s*version|remastered|remaster|4k\s*video|8k\s*video|hd\s*video|full\s*hd|4k|8k|hd|uhd|hq|mp3|official|video|audio|song|version)\b/gi;

function isOriginalTrack(title: string, artist: string, durationSec: number, album = '', genre = ''): boolean {
  if (genre && /^instrumental$/i.test(genre.trim())) {
    return false;
  }
  if (NON_ORIGINAL_PATTERN.test(title) || NON_ORIGINAL_PATTERN.test(artist)) {
    return false;
  }
  if (
    COVER_TITLE_PATTERN.test(title) ||
    COVER_ARTIST_PATTERN.test(artist) ||
    (album && COVER_ALBUM_PATTERN.test(album))
  ) {
    return false;
  }
  // Reject "Song 2.0" remakes
  if (/\b2\.0\b/.test(title)) {
    return false;
  }
  // Reject ultra-short clips (<60s) and long fan compilations (>10 min)
  if (durationSec < 60 || durationSec > 600) {
    return false;
  }
  return true;
}

function normalizePlain(text: string): string {
  return decodeHtml(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCanonicalTitle(title: string): string {
  let clean = decodeHtml(title)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/["'“”‘’]/g, ' ');

  // YouTube titles often append metadata after |, —, –, or " - "
  clean = clean.split('|')[0].split('—')[0].split('–')[0];
  if (clean.includes(' - ')) {
    clean = clean.split(' - ')[0];
  }
  // Drop movie prefix like "Aashiqui 2: Tum Hi Ho" -> "Tum Hi Ho"
  if (clean.includes(': ')) {
    const parts = clean.split(': ');
    if (parts.length >= 2 && parts[1].trim().length >= 3) {
      clean = parts[1];
    }
  }

  clean = clean.replace(NOISE_TITLE_PHRASES, ' ');
  return normalizePlain(clean);
}

function getArtistTokens(artist: string): Set<string> {
  const stop = new Set(['and', 'feat', 'ft', 'official', 'music', 'india', 'vevo', 'records', 'channel', 'the']);
  const tokens = normalizePlain(artist)
    .split(' ')
    .filter((tok) => tok.length >= 3 && !stop.has(tok));
  return new Set(tokens);
}

function sharesArtist(a: NormalizedTrack, b: NormalizedTrack): boolean {
  const ta = getArtistTokens(a.artist);
  const tb = getArtistTokens(b.artist);
  for (const tok of ta) {
    if (tb.has(tok)) return true;
  }
  const ytTitleNorm = normalizePlain(b.title);
  for (const tok of ta) {
    if (tok.length >= 4 && ytTitleNorm.includes(tok)) return true;
  }
  return false;
}

function scoreOriginality(track: NormalizedTrack): number {
  let score = 0;
  if (track.source === 'saavn') score += 100;
  const rawTitle = decodeHtml(track.title);
  if (!/[()[\]{}|]/.test(rawTitle)) score += 25;
  if (!/\bfrom\b/i.test(rawTitle)) score += 15;
  if (/\boriginal motion picture soundtrack\b/i.test(track.album)) score += 18;
  if (!COMPILATION_ALBUM_PATTERN.test(track.album)) score += 22;
  else score -= 25;
  if (/\b(lyrics?|4k|8k|hd|video|official|status|rewind)\b/i.test(rawTitle)) score -= 20;
  return score;
}

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function deduplicateTracks(tracks: NormalizedTrack[], searchQuery?: string): NormalizedTrack[] {
  const kept: NormalizedTrack[] = [];
  const keptByCanon = new Map<string, number>(); // canonicalTitle -> index in kept
  const queryNorm = searchQuery ? normalizePlain(searchQuery) : '';

  // Pass 1: Keep official JioSaavn tracks first, choosing the cleanest original per canonicalTitle
  const saavnTracks = tracks.filter((t) => t.source === 'saavn');
  for (const track of saavnTracks) {
    const canon = getCanonicalTitle(track.title);
    if (!canon) continue;

    const existingIdx = keptByCanon.get(canon);
    if (existingIdx === undefined) {
      keptByCanon.set(canon, kept.length);
      kept.push(track);
      continue;
    }

    const existing = kept[existingIdx];
    const sameSong = sharesArtist(existing, track);
    if (sameSong) {
      const existingScore = scoreOriginality(existing);
      const newScore = scoreOriginality(track);
      const existingYear = Number(existing.releaseYear) || 9999;
      const newYear = Number(track.releaseYear) || 9999;
      if (newScore > existingScore || (newScore === existingScore && newYear < existingYear)) {
        kept[existingIdx] = track;
      }
    }
    // If different artist with the exact same song name, keep the higher-ranked (first) original hit
  }

  // Pass 2: Add YouTube tracks ONLY if they are genuinely distinct songs not already covered by Saavn
  const ytTracks = tracks.filter((t) => t.source === 'youtube');
  for (const yt of ytTracks) {
    const canon = getCanonicalTitle(yt.title);
    if (!canon) continue;

    if (keptByCanon.has(canon)) continue;

    const ytTitleNorm = normalizePlain(yt.title);
    const ytTitleCompact = ytTitleNorm.replace(/\s+/g, '');

    // Drop YouTube re-uploads / underscore-joined / space-merged / Hindi-script copies of already kept songs
    const isDuplicateOfKept = kept.some((existing) => {
      const existingCanon = getCanonicalTitle(existing.title);
      if (!existingCanon || existingCanon.length < 4) return false;
      const existingCompact = existingCanon.replace(/\s+/g, '');
      // Exact or space-collapsed title match (catches "churake dil mera" vs "chura ke dil mera" & "_Tum_Hi_Ho_")
      if (existing.source === 'saavn' && existingCompact.length >= 6 && ytTitleCompact.includes(existingCompact)) {
        return true;
      }
      if (ytTitleNorm.includes(existingCanon) && (sharesArtist(existing, yt) || yt.title.includes('|') || /\b(lyrics?|full\s*song|4k|8k|hd|ultra\s*hd|video\s*song)\b/i.test(yt.title))) {
        return true;
      }
      // If searchQuery matches an existing kept Saavn song and YouTube title is Devanagari copy
      if (
        existing.source === 'saavn' &&
        queryNorm.length >= 4 &&
        existingCanon.includes(queryNorm) &&
        hasDevanagari(yt.title)
      ) {
        return true;
      }
      if (
        existing.source === 'saavn' &&
        existing.album.length >= 5 &&
        !COMPILATION_ALBUM_PATTERN.test(existing.album)
      ) {
        const albumNorm = normalizePlain(existing.album);
        if (albumNorm.length >= 5 && ytTitleNorm.includes(albumNorm) && sharesArtist(existing, yt)) {
          return true;
        }
      }
      return false;
    });

    if (isDuplicateOfKept) continue;

    keptByCanon.set(canon, kept.length);
    kept.push(yt);
  }

  return kept;
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RhythmMusicApp/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- JioSaavn (Licensed Official Full Songs + Artist Photos) ---------------- */

interface SaavnRawSong {
  id?: string;
  song?: string;
  title?: string;
  singers?: string;
  primary_artists?: string;
  subtitle?: string;
  album?: string;
  image?: string;
  duration?: string | number;
  language?: string;
  year?: string;
  play_count?: string | number;
  encrypted_media_url?: string;
  more_info?: {
    encrypted_media_url?: string;
    duration?: string | number;
    album?: string;
    singers?: string;
    artistMap?: {
      primary_artists?: Array<{name?: string}>;
    };
  };
}

function mapSaavnSong(item: SaavnRawSong): NormalizedTrack | null {
  const enc = item?.encrypted_media_url || item?.more_info?.encrypted_media_url;
  const rawTitle = item?.song || item?.title;
  if (!item?.id || !rawTitle || !enc) return null;

  const rawArtist =
    item.primary_artists ||
    item.singers ||
    item.more_info?.singers ||
    item.more_info?.artistMap?.primary_artists
      ?.map((a) => a.name)
      .filter(Boolean)
      .join(', ') ||
    item.subtitle?.split(' - ')?.[0] ||
    'Artist';

  const title = decodeHtml(rawTitle).trim();
  const artist = decodeHtml(rawArtist).trim();
  const rawAlbum = item.album || item.more_info?.album || 'Single';
  const album = decodeHtml(rawAlbum).trim();
  const durationNum = Number(item.duration || item.more_info?.duration || 210);
  const durationSec = Number.isFinite(durationNum) && durationNum > 0 ? Math.round(durationNum) : 210;

  const genre = item.language
    ? item.language.charAt(0).toUpperCase() + item.language.slice(1)
    : 'Hindi';

  if (!isOriginalTrack(title, artist, durationSec, album, genre)) return null;

  const artwork = (item.image || '')
    .replace('150x150', '500x500')
    .replace('50x50', '500x500')
    .replace('http://', 'https://');

  const rawPlayCount = Number(item.play_count || 0);
  const playCount = Number.isFinite(rawPlayCount) && rawPlayCount > 0 ? rawPlayCount : undefined;

  return {
    id: `saavn-${item.id}`,
    title,
    artist,
    album,
    artwork,
    streamUrl: `/api/music/saavn-stream?enc=${encodeURIComponent(enc)}`,
    durationSec,
    isFullLength: true,
    source: 'saavn',
    genre,
    releaseYear: item.year || undefined,
    playCount,
  };
}

async function fetchSaavnPlaylist(listId: string, limit = 30): Promise<NormalizedTrack[]> {
  const cacheKey = `saavn-pl-v2-${listId}-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const data = await fetchJson<{songs?: SaavnRawSong[]}>(
    `https://www.jiosaavn.com/api.php?__call=playlist.getDetails&listid=${encodeURIComponent(listId)}&_format=json&_marker=0`,
  );
  const rawTracks = (data?.songs || [])
    .slice(0, limit)
    .map(mapSaavnSong)
    .filter((t): t is NormalizedTrack => t !== null);
  const tracks = deduplicateTracks(rawTracks);
  return tracks.length > 0 ? setCached(cacheKey, tracks) : tracks;
}

async function searchSaavn(query: string, limit = 24): Promise<NormalizedTrack[]> {
  const cacheKey = `saavn-search-v2-${query.toLowerCase()}-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const data = await fetchJson<{results?: SaavnRawSong[]}>(
    `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&q=${encodeURIComponent(query)}&n=${limit}`,
  );
  const rawTracks = (data?.results || [])
    .map(mapSaavnSong)
    .filter((t): t is NormalizedTrack => t !== null);
  const tracks = deduplicateTracks(rawTracks, query);
  return tracks.length > 0 ? setCached(cacheKey, tracks) : tracks;
}

async function fetchArtistPortrait(artistName: string): Promise<string> {
  const cacheKey = `artist-img-${artistName.toLowerCase()}`;
  const cached = getCached<string>(cacheKey);
  if (cached !== null) return cached;

  const data = await fetchJson<{results?: Array<{name?: string; image?: string}>}>(
    `https://www.jiosaavn.com/api.php?__call=search.getArtistResults&_format=json&_marker=0&q=${encodeURIComponent(artistName)}&n=1`,
  );
  const raw = data?.results?.[0]?.image || '';
  const image = raw
    .replace('50x50', '500x500')
    .replace('150x150', '500x500')
    .replace('http://', 'https://');
  return setCached(cacheKey, image, 6 * 60 * 60 * 1000);
}

async function resolveSaavnStreamUrl(enc: string): Promise<string | null> {
  const cacheKey = `saavn-stream-${enc}`;
  const cached = getCached<string>(cacheKey);
  if (cached) return cached;

  const authData = await fetchJson<{auth_url?: string}>(
    `https://www.jiosaavn.com/api.php?__call=song.generateAuthToken&url=${encodeURIComponent(enc)}&bitrate=320&api_version=4&_format=json&ctx=web6dot0&_marker=0`,
  );
  if (!authData?.auth_url) return null;

  const base = authData.auth_url.split('?')[0].replace('web.saavncdn.com', 'aac.saavncdn.com');
  const candidates = [
    base,
    base.replace('_320.mp4', '_160.mp4'),
    base.replace('_320.mp4', '_96.mp4'),
  ];

  for (const candidate of candidates) {
    try {
      const check = await fetch(candidate, {headers: {Range: 'bytes=0-64'}});
      if (check.ok || check.status === 206) {
        return setCached(cacheKey, candidate, 2 * 60 * 60 * 1000);
      }
    } catch {
      // try next bitrate
    }
  }

  return setCached(cacheKey, candidates[1], 30 * 60 * 1000);
}

/* ---------------- YouTube Search (Official Original Songs Only, Zero AI/Covers) ---------------- */

function parseDurationText(text?: string): number {
  if (!text) return 240;
  const parts = text.split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 240;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 240;
}

/* ---------------- Popularity & Strict Music/Podcast Classification ---------------- */

function parseCompactCount(text?: string): number {
  if (!text) return 0;
  const cleaned = text.replace(/,/g, '').trim();
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*([KMB])?/i);
  if (!match) return 0;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return 0;
  const unit = (match[2] || '').toUpperCase();
  if (unit === 'B') return Math.round(num * 1_000_000_000);
  if (unit === 'M') return Math.round(num * 1_000_000);
  if (unit === 'K') return Math.round(num * 1_000);
  return Math.round(num);
}

const MILLION_PRIORITY_CHANNELS =
  /\b(t-series|tseries|sony\s*music|zee\s*music|yrf|yash\s*raj|saregama|tips\s*official|tips\s*music|speed\s*records|7clouds|coke\s*studio|desi\s*melodies|white\s*hill|geet\s*mp3|vevo|vyrl|dharma|junglee\s*music|panorama\s*music|times\s*music|ishtar|universal\s*music|warner\s*music|atlantic\s*records|republic\s*records|columbia\s*records|interscope|think\s*music|aditya\s*music|lahari\s*music|wave\s*music|drj\s*records|svf|eros\s*now|shemaroo|ultra\s*bollywood|gaane\s*sune|b4u\s*music|rajshri|venus|hitz\s*music|kalamkaar|gully\s*gang|mass\s*appeal|hybe\s*labels|jyp|smtown|blackpink|bts|arijit\s*singh|diljit\s*dosanjh|karan\s*aujla|ap\s*dhillon|badshah|honey\s*singh|neha\s*kakkar|shreya\s*ghoshal|jubin\s*nautiyal|atif\s*aslam|alan\s*walker|the\s*weeknd|justin\s*bieber|taylor\s*swift|ed\s*sheeran|billie\s*eilish|drake|eminem|bruno\s*mars|dua\s*lipa|ranveer\s*allahbadia|beerbiceps|raj\s*shamani|nikhil\s*kamath|sandeep\s*maheshwari|jay\s*shetty|joe\s*rogan|lex\s*fridman|andrew\s*huberman|huberman\s*lab|diary\s*of\s*a\s*ceo|steven\s*bartlett|dostcast|realhit|curly\s*tales|humans\s*of\s*bombay|ankur\s*warikoo|think\s*school|prakhar|lallantop|neelesh\s*misra|khooni\s*monday|fever\s*fm|red\s*fm|mirchi)\b/i;

const MUSIC_CHANNEL_HINT =
  /\b(music|records|vevo|audio|songs?|melodies|studio|t-series|sony|zee|yrf|saregama|tips|7clouds|labels?|sound|beats|lyrics?|bhakti|ghazal|rap|hip\s*hop|pop|rock|indie|official\s*artist)\b/i;

const PODCAST_CHANNEL_HINT =
  /\b(podcast|trs|ranveer|beerbiceps|shamani|figuring\s*out|nikhil\s*kamath|dostcast|realhit|interview|talks?|stories|story|kahani|huberman|rogan|lex\s*fridman|diary\s*of\s*a\s*ceo|jay\s*shetty|curly\s*tales|humans\s*of\s*bombay|unfiltered|warikoo|think\s*school|sandeep\s*maheshwari|prakhar|neelesh\s*misra|radio|fm|horror)\b/i;

const NON_MUSIC_PODCAST_NOISE =
  /\b(gameplay|walkthrough|minecraft|bgmi|pubg|free\s*fire|gta\s*5|valorant|fortnite|roblox|unboxing|tech\s*review|product\s*review|tutorial|coding\s*course|python\s*course|recipe|cooking\s*video|makeup\s*tutorial|skincare\s*routine|daily\s*vlog|mini\s*vlog|travel\s*vlog|prank|roast\s*video|breaking\s*news|news\s*debate|live\s*news|cricket\s*highlights|ipl\s*highlights|football\s*highlights|stock\s*market\s*tips|trading\s*strategy|crypto\s*signals|exam\s*preparation|class\s*10|class\s*12|upsc\s*strategy|jee\s*mains|neet\s*20|movie\s*explained|full\s*movie|official\s*trailer|official\s*teaser|comedy\s*scene|best\s*scenes|#shorts|youtube\s*shorts|whatsapp\s*status|status\s*video|meme\s*template|reaction\s*video|capcut\s*edit|transition\s*edit|ringtone)\b/i;

const MUSIC_TITLE_HINT =
  /\b(song|songs|official\s*video|official\s*audio|official\s*music|music\s*video|lyrics?|lyrical|audio|ft\.?|feat\.?|ost|single|album|mv|anthem|track|title\s*track|duet|ballad|melody|gaana|geet)\b/i;

const PODCAST_TITLE_HINT =
  /\b(podcast|episode|ep\.?\s*\d+|full\s*episode|talk\s*show|interview|conversation|with\s+.*\|\s*trs|figuring\s*out|beerbiceps|raj\s*shamani|ranveer\s*allahbadia|wtf\s*is|nikhil\s*kamath|dostcast|realhit|unfiltered|huberman|lex\s*fridman|joe\s*rogan|diary\s*of\s*a\s*ceo|jay\s*shetty|kahani|horror\s*stor|ghost\s*stor|audio\s*stor|show\s*#?\d+)\b/i;

function isLikelyYouTubeSong(title: string, artist: string, durSec: number, isVerified: boolean): boolean {
  if (NON_MUSIC_PODCAST_NOISE.test(title)) return false;
  if (!isOriginalTrack(title, artist, durSec)) return false;
  if (
    MUSIC_TITLE_HINT.test(title) ||
    MUSIC_CHANNEL_HINT.test(artist) ||
    MILLION_PRIORITY_CHANNELS.test(artist) ||
    (isVerified && durSec >= 90 && durSec <= 450)
  ) {
    return true;
  }
  return false;
}

function isLikelyYouTubePodcast(title: string, artist: string, durSec: number): boolean {
  if (durSec < 300 || durSec > 18000) return false;
  if (NON_MUSIC_PODCAST_NOISE.test(title) && !/\b(podcast|episode|trs|figuring\s*out|interview)\b/i.test(title)) {
    return false;
  }
  return (
    PODCAST_TITLE_HINT.test(title) ||
    PODCAST_CHANNEL_HINT.test(artist) ||
    /\b(podcast|episode|ep\.?\s*\d+|interview)\b/i.test(title)
  );
}

function computeRelevanceScore(title: string, artist: string, query: string): number {
  const qNorm = normalizePlain(query);
  if (!qNorm) return 0;
  const tNorm = normalizePlain(title);
  const aNorm = normalizePlain(artist);
  let score = 0;
  if (tNorm === qNorm || aNorm === qNorm) score += 260;
  else if (tNorm.startsWith(qNorm) || aNorm.startsWith(qNorm)) score += 190;
  else if (tNorm.includes(qNorm) || aNorm.includes(qNorm)) score += 140;

  const qTokens = qNorm.split(' ').filter((w) => w.length >= 2);
  if (qTokens.length > 0) {
    let matched = 0;
    for (const tok of qTokens) {
      if (tNorm.includes(tok) || aNorm.includes(tok)) matched++;
    }
    score += Math.round((matched / qTokens.length) * 160);
    if (matched === 0) score -= 220;
  }
  return score;
}

function rankTracksByPopularityAndRelevance(
  tracks: NormalizedTrack[],
  query: string,
): NormalizedTrack[] {
  return [...tracks].sort((a, b) => {
    const scoreOf = (t: NormalizedTrack): number => {
      let s = computeRelevanceScore(t.title, t.artist, query);
      if (t.isVerified) s += 260;
      if (MILLION_PRIORITY_CHANNELS.test(t.artist)) s += 320;
      if (t.playCount && t.playCount >= 1_000_000) {
        s += 250 + Math.min(350, Math.log10(t.playCount) * 40);
      } else if (t.playCount) {
        s += Math.min(180, Math.log10(Math.max(10, t.playCount)) * 25);
      }
      if (t.viewCount && t.viewCount >= 1_000_000) {
        s += 260 + Math.min(360, Math.log10(t.viewCount) * 42);
      } else if (t.viewCount) {
        s += Math.min(180, Math.log10(Math.max(10, t.viewCount)) * 25);
      }
      // Slight preference for direct full-length studio streams when tied
      if (t.source === 'saavn') s += 40;
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });
}

async function searchYouTube(
  query: string,
  limit = 16,
  genreLabel = 'YouTube',
  strictMusicOnly = true,
): Promise<NormalizedTrack[]> {
  const cacheKey = `yt-orig-v3-${query.toLowerCase()}-${limit}-${genreLabel}-${strictMusicOnly}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
    );
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    videoRenderer?: {
                      videoId?: string;
                      title?: {runs?: Array<{text?: string}>};
                      ownerText?: {runs?: Array<{text?: string}>};
                      ownerBadges?: Array<{metadataBadgeRenderer?: {style?: string}}>;
                      viewCountText?: {simpleText?: string};
                      shortViewCountText?: {simpleText?: string};
                      lengthText?: {simpleText?: string};
                      thumbnail?: {thumbnails?: Array<{url?: string}>};
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];

    const tracks: NormalizedTrack[] = [];
    const seen = new Set<string>();
    for (const sec of sections) {
      const items = sec.itemSectionRenderer?.contents || [];
      for (const item of items) {
        const v = item.videoRenderer;
        if (!v?.videoId || !v.lengthText?.simpleText || seen.has(v.videoId)) continue;
        seen.add(v.videoId);
        const durSec = parseDurationText(v.lengthText.simpleText);
        const title = v.title?.runs?.[0]?.text?.trim();
        if (!title) continue;
        const artist = v.ownerText?.runs?.[0]?.text?.trim() || 'Official Channel';
        const badges = v.ownerBadges?.map((b) => b.metadataBadgeRenderer?.style || '') || [];
        const isVerified =
          badges.some((s) => s.includes('VERIFIED')) || MILLION_PRIORITY_CHANNELS.test(artist);
        const viewCount =
          parseCompactCount(v.viewCountText?.simpleText) ||
          parseCompactCount(v.shortViewCountText?.simpleText) ||
          undefined;

        if (strictMusicOnly) {
          if (!isLikelyYouTubeSong(title, artist, durSec, isVerified)) continue;
        } else {
          if (!isOriginalTrack(title, artist, durSec)) continue;
        }

        const thumbs = v.thumbnail?.thumbnails || [];
        const artwork =
          normalizeYtThumb(thumbs[thumbs.length - 1]?.url) ||
          `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;

        tracks.push({
          id: `yt-${v.videoId}`,
          title,
          artist,
          album: `YouTube · ${genreLabel}`,
          artwork,
          streamUrl: `youtube:${v.videoId}`,
          youtubeId: v.videoId,
          durationSec: durSec,
          isFullLength: true,
          source: 'youtube',
          genre: genreLabel,
          viewCount,
          isVerified,
        });
      }
    }

    const deduped = rankTracksByPopularityAndRelevance(deduplicateTracks(tracks, query), query).slice(
      0,
      limit,
    );
    return deduped.length > 0 ? setCached(cacheKey, deduped) : deduped;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

interface YouTubeChannelSummary {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  subscriberText?: string;
  subscriberCount?: number;
  isVerified?: boolean;
}

function normalizeYtThumb(url?: string): string {
  if (!url) return '';
  if (url.startsWith('//')) return `https:${url}`;
  return url;
}

async function searchYouTubeChannels(query: string, limit = 15): Promise<YouTubeChannelSummary[]> {
  const cacheKey = `yt-ch-search-v3-${query.toLowerCase()}-${limit}`;
  const cached = getCached<YouTubeChannelSummary[]>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAg%3D%3D`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
    );
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    channelRenderer?: {
                      channelId?: string;
                      title?: {simpleText?: string};
                      subscriberCountText?: {simpleText?: string};
                      videoCountText?: {simpleText?: string};
                      ownerBadges?: Array<{metadataBadgeRenderer?: {style?: string}}>;
                      thumbnail?: {thumbnails?: Array<{url?: string}>};
                      navigationEndpoint?: {browseEndpoint?: {canonicalBaseUrl?: string}};
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];
    const channels: YouTubeChannelSummary[] = [];
    for (const sec of sections) {
      for (const item of sec.itemSectionRenderer?.contents || []) {
        const c = item.channelRenderer;
        if (!c?.channelId || !c.title?.simpleText) continue;
        const name = c.title.simpleText.trim();
        const handle = c.navigationEndpoint?.browseEndpoint?.canonicalBaseUrl || '';
        const thumbs = c.thumbnail?.thumbnails || [];
        const avatar = normalizeYtThumb(thumbs[thumbs.length - 1]?.url);

        // YouTube often puts "@handle" in subscriberCountText and "34.3M subscribers" in videoCountText
        const rawSubA = c.videoCountText?.simpleText || '';
        const rawSubB = c.subscriberCountText?.simpleText || '';
        const subText = /subscriber/i.test(rawSubA)
          ? rawSubA
          : /subscriber/i.test(rawSubB)
            ? rawSubB
            : rawSubA || rawSubB;
        const subscriberCount = /subscriber/i.test(subText) ? parseCompactCount(subText) : 0;
        const badges = c.ownerBadges?.map((b) => b.metadataBadgeRenderer?.style || '') || [];
        const isVerified =
          badges.some((s) => s.includes('VERIFIED')) || MILLION_PRIORITY_CHANNELS.test(name);

        channels.push({
          id: c.channelId,
          name,
          handle: handle.startsWith('/') ? handle : handle ? `/${handle}` : '',
          avatar,
          subscriberText: /subscriber/i.test(subText) ? subText : undefined,
          subscriberCount,
          isVerified,
        });
      }
    }

    // Prioritize million-subscriber + verified + music/podcast channels first
    const sorted = [...channels].sort((a, b) => {
      const aScore =
        ((a.subscriberCount || 0) >= 1_000_000 ? 1000 : 0) +
        (a.isVerified ? 400 : 0) +
        (MUSIC_CHANNEL_HINT.test(a.name) || PODCAST_CHANNEL_HINT.test(a.name) ? 250 : 0) +
        (MILLION_PRIORITY_CHANNELS.test(a.name) ? 350 : 0) +
        computeRelevanceScore(a.name, a.handle, query) +
        Math.min(450, Math.log10(Math.max(1, a.subscriberCount || 1)) * 50);
      const bScore =
        ((b.subscriberCount || 0) >= 1_000_000 ? 1000 : 0) +
        (b.isVerified ? 400 : 0) +
        (MUSIC_CHANNEL_HINT.test(b.name) || PODCAST_CHANNEL_HINT.test(b.name) ? 250 : 0) +
        (MILLION_PRIORITY_CHANNELS.test(b.name) ? 350 : 0) +
        computeRelevanceScore(b.name, b.handle, query) +
        Math.min(450, Math.log10(Math.max(1, b.subscriberCount || 1)) * 50);
      return bScore - aScore;
    });

    // If there are established channels (100K+ or verified), drop tiny random channels
    const bigOnes = sorted.filter((c) => (c.subscriberCount || 0) >= 100_000 || c.isVerified);
    const finalChannels = (bigOnes.length >= 2 ? bigOnes : sorted).slice(0, limit);

    return finalChannels.length > 0
      ? setCached(cacheKey, finalChannels, 30 * 60 * 1000)
      : finalChannels;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYouTubeChannelVideos(
  channelId: string,
  handle: string,
  channelName: string,
  limit = 30,
): Promise<NormalizedTrack[]> {
  // Strictly validate handle & channelId so only youtube.com channel paths can be fetched
  const safeHandle = /^\/?@[A-Za-z0-9._-]+$/.test(handle)
    ? handle.startsWith('/')
      ? handle
      : `/${handle}`
    : '';
  const safeChannelId = /^UC[A-Za-z0-9_-]{8,40}$/.test(channelId) ? channelId : '';
  const pathPart = safeHandle || (safeChannelId ? `/channel/${safeChannelId}` : '');
  if (!pathPart) {
    return searchYouTube(`${channelName} official`, limit, channelName || 'YouTube');
  }

  const cacheKey = `yt-ch-vids-${pathPart.toLowerCase()}-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`https://www.youtube.com${pathPart}/videos`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as {
      metadata?: {channelMetadataRenderer?: {title?: string}};
      contents?: {
        twoColumnBrowseResultsRenderer?: {
          tabs?: Array<{
            tabRenderer?: {
              content?: {
                richGridRenderer?: {
                  contents?: Array<{
                    richItemRenderer?: {
                      content?: {
                        videoRenderer?: {
                          videoId?: string;
                          title?: {runs?: Array<{text?: string}>};
                          lengthText?: {simpleText?: string};
                          thumbnail?: {thumbnails?: Array<{url?: string}>};
                        };
                        lockupViewModel?: {
                          contentId?: string;
                          metadata?: {lockupMetadataViewModel?: {title?: {content?: string}}};
                          contentImage?: {
                            thumbnailViewModel?: {
                              image?: {sources?: Array<{url?: string}>};
                              overlays?: Array<{
                                thumbnailBottomOverlayViewModel?: {
                                  badges?: Array<{
                                    thumbnailBadgeViewModel?: {text?: string};
                                  }>;
                                };
                              }>;
                            };
                          };
                        };
                      };
                    };
                  }>;
                };
              };
            };
          }>;
        };
      };
    };

    const resolvedName =
      channelName || data.metadata?.channelMetadataRenderer?.title?.trim() || 'YouTube Channel';
    const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
    const videosTab = tabs.find((t) => t.tabRenderer?.content?.richGridRenderer);
    const items = videosTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

    const tracks: NormalizedTrack[] = [];
    const seen = new Set<string>();
    for (const item of items) {
      const content = item.richItemRenderer?.content;
      if (!content) continue;

      let videoId = '';
      let title = '';
      let lenText = '';
      let artwork = '';

      if (content.lockupViewModel?.contentId) {
        const lvm = content.lockupViewModel;
        videoId = lvm.contentId || '';
        title = lvm.metadata?.lockupMetadataViewModel?.title?.content?.trim() || '';
        lenText =
          lvm.contentImage?.thumbnailViewModel?.overlays?.[0]?.thumbnailBottomOverlayViewModel
            ?.badges?.[0]?.thumbnailBadgeViewModel?.text || '';
        const sources = lvm.contentImage?.thumbnailViewModel?.image?.sources || [];
        artwork = normalizeYtThumb(sources[sources.length - 1]?.url);
      } else if (content.videoRenderer?.videoId) {
        const v = content.videoRenderer;
        videoId = v.videoId || '';
        title = v.title?.runs?.[0]?.text?.trim() || '';
        lenText = v.lengthText?.simpleText || '';
        const thumbs = v.thumbnail?.thumbnails || [];
        artwork = normalizeYtThumb(thumbs[thumbs.length - 1]?.url);
      }

      if (!videoId || !title || seen.has(videoId)) continue;
      seen.add(videoId);
      const durSec = lenText ? parseDurationText(lenText) : 210;
      // Skip ultra-short YouTube Shorts (<45s) while allowing songs & podcasts from the channel
      if (durSec < 45 || durSec > 18000) continue;

      tracks.push({
        id: `yt-${videoId}`,
        title,
        artist: resolvedName,
        album: resolvedName,
        artwork: artwork || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        streamUrl: `youtube:${videoId}`,
        youtubeId: videoId,
        durationSec: durSec,
        isFullLength: true,
        source: 'youtube',
        genre: durSec > 900 ? 'Podcast' : 'YouTube',
      });

      if (tracks.length >= limit) break;
    }

    return tracks.length > 0 ? setCached(cacheKey, tracks, 20 * 60 * 1000) : tracks;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchYouTubePodcasts(query: string, limit = 24): Promise<NormalizedTrack[]> {
  const cleanQ = query.trim();
  const ytQuery = /\b(podcast|episode|interview|talk\s*show|trs|figuring\s*out|beerbiceps)\b/i.test(cleanQ)
    ? cleanQ
    : `${cleanQ} hindi podcast`;
  const cacheKey = `yt-pod-v3-${ytQuery.toLowerCase()}-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
    );
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    videoRenderer?: {
                      videoId?: string;
                      title?: {runs?: Array<{text?: string}>};
                      ownerText?: {runs?: Array<{text?: string}>};
                      ownerBadges?: Array<{metadataBadgeRenderer?: {style?: string}}>;
                      viewCountText?: {simpleText?: string};
                      shortViewCountText?: {simpleText?: string};
                      lengthText?: {simpleText?: string};
                      thumbnail?: {thumbnails?: Array<{url?: string}>};
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];
    const tracks: NormalizedTrack[] = [];
    const seen = new Set<string>();
    for (const sec of sections) {
      for (const item of sec.itemSectionRenderer?.contents || []) {
        const v = item.videoRenderer;
        if (!v?.videoId || !v.lengthText?.simpleText) continue;
        if (seen.has(v.videoId)) continue;
        seen.add(v.videoId);
        const durSec = parseDurationText(v.lengthText.simpleText);
        const title = v.title?.runs?.[0]?.text?.trim();
        if (!title) continue;
        const artist = v.ownerText?.runs?.[0]?.text?.trim() || 'YouTube Podcast';
        if (!isLikelyYouTubePodcast(title, artist, durSec)) continue;

        const badges = v.ownerBadges?.map((b) => b.metadataBadgeRenderer?.style || '') || [];
        const isVerified =
          badges.some((s) => s.includes('VERIFIED')) || MILLION_PRIORITY_CHANNELS.test(artist);
        const viewCount =
          parseCompactCount(v.viewCountText?.simpleText) ||
          parseCompactCount(v.shortViewCountText?.simpleText) ||
          undefined;

        const thumbs = v.thumbnail?.thumbnails || [];
        const artwork =
          normalizeYtThumb(thumbs[thumbs.length - 1]?.url) ||
          `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;

        tracks.push({
          id: `yt-${v.videoId}`,
          title,
          artist,
          album: 'YouTube Podcast',
          artwork,
          streamUrl: `youtube:${v.videoId}`,
          youtubeId: v.videoId,
          durationSec: durSec,
          isFullLength: true,
          source: 'youtube',
          genre: 'Podcast',
          viewCount,
          isVerified,
        });
      }
    }

    const ranked = rankTracksByPopularityAndRelevance(tracks, cleanQ).slice(0, limit);
    return ranked.length > 0 ? setCached(cacheKey, ranked, 15 * 60 * 1000) : ranked;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

interface LyricLine {
  time: number;
  text: string;
}

function parseLrcLyrics(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const rawLines = lrc.split(/\r?\n/);
  for (const raw of rawLines) {
    const match = raw.match(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/);
    if (!match) continue;
    const min = Number(match[1]);
    const sec = Number(match[2]);
    const msStr = match[3] || '0';
    const ms = Number(msStr.padEnd(3, '0').slice(0, 3));
    const time = min * 60 + sec + ms / 1000;
    const text = match[4].trim();
    if (text) {
      lines.push({time, text});
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackTitleForLyrics(title: string): string {
  return decodeHtml(title)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .split('|')[0]
    .split('—')[0]
    .split('–')[0]
    .replace(NOISE_TITLE_PHRASES, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ---------------- 60s Classics & 90s Evergreen Original Songs ---------------- */

const SIXTIES_CLASSICS_QUERIES = [
  'Lag Ja Gale Se Phir Lata Mangeshkar',
  'Abhi Na Jao Chhod Kar Mohammed Rafi',
  'Mere Sapno Ki Rani Kishore Kumar',
  'Baharo Phool Barsao Mohammed Rafi',
  'Ajeeb Dastan Hai Yeh Lata Mangeshkar',
  'Chaudhvin Ka Chand Ho Mohammed Rafi',
  'Likhe Jo Khat Tujhe Mohammed Rafi',
  'Roop Tera Mastana Kishore Kumar',
  'Khoya Khoya Chand Mohammed Rafi',
  'Kahin Door Jab Din Dhal Jaye Mukesh',
];

async function fetchSixtiesClassics(limit = 20): Promise<NormalizedTrack[]> {
  const cacheKey = `sixties-orig-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const [saavnBatches, yt60] = await Promise.all([
    Promise.all(SIXTIES_CLASSICS_QUERIES.map((q) => searchSaavn(q, 2))),
    searchYouTube('60s evergreen hindi original song saregama rafi lata kishore', 10, '60s Classic'),
  ]);

  const saavnFirsts = saavnBatches
    .map((arr) => arr[0])
    .filter((t): t is NormalizedTrack => Boolean(t));

  const combined = deduplicateTracks([...saavnFirsts, ...yt60]).slice(0, limit);
  return setCached(cacheKey, combined);
}

async function fetchNinetiesEvergreen(limit = 24): Promise<NormalizedTrack[]> {
  const cacheKey = `nineties-orig-${limit}`;
  const cached = getCached<NormalizedTrack[]>(cacheKey);
  if (cached) return cached;

  const [saavn90s, yt90s] = await Promise.all([
    fetchSaavnPlaylist('1167751266', limit),
    searchYouTube('90s bollywood original song official video t-series tips', 8, '90s Hit'),
  ]);

  const combined = deduplicateTracks([...saavn90s, ...yt90s]).slice(0, limit);
  return combined.length > 0 ? setCached(cacheKey, combined) : combined;
}

const LANGUAGES = [
  {code: 'hindi', label: 'Hindi'},
  {code: 'punjabi', label: 'Punjabi'},
  {code: 'english', label: 'English'},
  {code: 'tamil', label: 'Tamil'},
  {code: 'telugu', label: 'Telugu'},
  {code: 'bhojpuri', label: 'Bhojpuri'},
  {code: 'haryanvi', label: 'Haryanvi'},
  {code: 'marathi', label: 'Marathi'},
  {code: 'bengali', label: 'Bengali'},
  {code: 'kpop', label: 'K-Pop'},
];

const LANGUAGE_QUERIES: Record<string, {label: string; ytQuery: string; saavnQuery: string}> = {
  hindi: {
    label: 'Hindi',
    ytQuery: 'latest hindi bollywood official song audio t-series sony music 2026',
    saavnQuery: 'Hindi Latest Bollywood Hits',
  },
  punjabi: {
    label: 'Punjabi',
    ytQuery: 'latest punjabi official song audio speed records 2026',
    saavnQuery: 'Punjabi Latest Hits Diljit Karan Aujla',
  },
  english: {
    label: 'English',
    ytQuery: 'latest english pop official audio vevo 2026',
    saavnQuery: 'English Top Pop Hits',
  },
  tamil: {
    label: 'Tamil',
    ytQuery: 'latest tamil official song audio think music sony music south 2026',
    saavnQuery: 'Tamil Latest Hit Songs Anirudh',
  },
  telugu: {
    label: 'Telugu',
    ytQuery: 'latest telugu official song lyrical aditya music t-series telugu 2026',
    saavnQuery: 'Telugu Latest Hit Songs',
  },
  bhojpuri: {
    label: 'Bhojpuri',
    ytQuery: 'latest bhojpuri official song pawan singh khesari lal 2026',
    saavnQuery: 'Bhojpuri Hit Songs Pawan Singh',
  },
  haryanvi: {
    label: 'Haryanvi',
    ytQuery: 'latest haryanvi official song audio 2026',
    saavnQuery: 'Haryanvi Top Hits',
  },
  marathi: {
    label: 'Marathi',
    ytQuery: 'latest marathi official song video everest marathi 2026',
    saavnQuery: 'Marathi Latest Hit Songs',
  },
  bengali: {
    label: 'Bengali',
    ytQuery: 'latest bengali official song svf music 2026',
    saavnQuery: 'Bengali Latest Hit Songs',
  },
  kpop: {
    label: 'K-Pop',
    ytQuery: 'latest kpop official mv bts blackpink hybe 2026',
    saavnQuery: 'BTS Jungkook Blackpink K-Pop',
  },
};

const CURATED_SINGERS: Array<{slug: string; name: string; language: string; tagline: string}> = [
  {slug: 'arijit-singh', name: 'Arijit Singh', language: 'Hindi', tagline: 'Soulful Bollywood & Romantic Hits'},
  {slug: 'kishore-kumar', name: 'Kishore Kumar', language: 'Hindi', tagline: '60s & 70s Golden Era Legend'},
  {slug: 'lata-mangeshkar', name: 'Lata Mangeshkar', language: 'Hindi', tagline: 'Evergreen Melody Queen'},
  {slug: 'mohammed-rafi', name: 'Mohammed Rafi', language: 'Hindi', tagline: 'Timeless 60s Classics'},
  {slug: 'kumar-sanu', name: 'Kumar Sanu', language: 'Hindi', tagline: '90s Bollywood Romance King'},
  {slug: 'alka-yagnik', name: 'Alka Yagnik', language: 'Hindi', tagline: '90s Evergreen Superhits'},
  {slug: 'diljit-dosanjh', name: 'Diljit Dosanjh', language: 'Punjabi', tagline: 'Global Punjabi Superstar'},
  {slug: 'shreya-ghoshal', name: 'Shreya Ghoshal', language: 'Hindi', tagline: 'Melodies Across Hindi, Bengali & South'},
  {slug: 'karan-aujla', name: 'Karan Aujla', language: 'Punjabi', tagline: 'Chart-Topping Punjabi Anthems'},
  {slug: 'anirudh-ravichander', name: 'Anirudh Ravichander', language: 'Tamil', tagline: 'Tamil, Telugu & Pan-India Bangers'},
  {slug: 'pawan-singh', name: 'Pawan Singh', language: 'Bhojpuri', tagline: 'Bhojpuri Powerstar Essentials'},
  {slug: 'sid-sriram', name: 'Sid Sriram', language: 'Telugu', tagline: 'South Indian Soul & Carnatic Pop'},
  {slug: 'jubin-nautiyal', name: 'Jubin Nautiyal', language: 'Hindi', tagline: 'Acoustic & Heartfelt Ballads'},
  {slug: 'the-weeknd', name: 'The Weeknd', language: 'English', tagline: 'Global Synth-Pop & R&B Icons'},
  {slug: 'bts', name: 'BTS', language: 'K-Pop', tagline: 'Worldwide K-Pop Chart Leaders'},
];

async function getSingersWithImages(): Promise<SingerProfile[]> {
  const cacheKey = 'singers-list-v2';
  const cached = getCached<SingerProfile[]>(cacheKey);
  if (cached) return cached;

  const profiles = await Promise.all(
    CURATED_SINGERS.map(async (s) => {
      const image = await fetchArtistPortrait(s.name);
      return {...s, image};
    }),
  );
  return setCached(cacheKey, profiles, 6 * 60 * 60 * 1000);
}

const FEATURED_PLAYLISTS = [
  {
    slug: '60s-classics',
    title: '60s Evergreen Classics',
    subtitle: 'Rafi, Lata, Kishore Kumar & Mukesh original gems',
    coverImage: '/src/assets/images/playlist_analog_lofi_1797509517868.jpg',
    accentLabel: '1960s',
  },
  {
    slug: '90s-evergreen',
    title: '90s Bollywood Superhits',
    subtitle: 'Kumar Sanu, Udit Narayan & Alka Yagnik classics',
    coverImage: '/src/assets/images/playlist_midnight_drives_1797509518217.jpg',
    accentLabel: '1990s',
  },
  {
    slug: 'india-top',
    title: 'Hindi Superhits Top 50',
    subtitle: 'Original trending Bollywood & Hindi chartbusters',
    coverImage: '/src/assets/images/hero_sound_studio_1797509518293.jpg',
    accentLabel: 'Latest',
  },
  {
    slug: 'punjabi-hits',
    title: 'Punjabi Fire',
    subtitle: 'Diljit, Karan Aujla & AP Dhillon original tracks',
    coverImage: '/src/assets/images/playlist_tempo_run_1797509518278.jpg',
    accentLabel: 'Punjabi',
  },
];

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok'});
  });

  const isSafeSaavnCdnUrl = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      return (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'aac.saavncdn.com' || parsed.hostname.endsWith('.saavncdn.com'))
      );
    } catch {
      return false;
    }
  };

  const sanitizeFilename = (raw: string): string => {
    const cleaned = raw
      .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 96);
    return cleaned || 'rhythm-track';
  };

  // Proxy stream with CORS + HTTP Range support so Web Audio API Equalizer works cleanly
  app.get('/api/music/saavn-stream', async (req, res) => {
    const enc = String(req.query.enc || '').trim();
    if (!enc) {
      res.status(400).json({error: 'Missing enc parameter'});
      return;
    }
    const streamUrl = await resolveSaavnStreamUrl(enc);
    if (!streamUrl || !isSafeSaavnCdnUrl(streamUrl)) {
      res.status(404).json({error: 'Stream not available'});
      return;
    }

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': 'RhythmMusicApp/1.0',
      };
      if (req.headers.range) {
        upstreamHeaders.Range = String(req.headers.range);
      }

      const upstream = await fetch(streamUrl, {headers: upstreamHeaders});
      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      res.status(upstream.status);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mp4');
      res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.setHeader('Content-Length', contentLen);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (!upstream.body) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
      req.on('close', () => nodeStream.destroy());
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch {
      res.status(502).json({error: 'Audio proxy failed'});
    }
  });

  // One-click direct file download for full-length official tracks
  app.get('/api/music/saavn-download', async (req, res) => {
    const enc = String(req.query.enc || '').trim();
    const title = String(req.query.title || 'song').trim();
    const artist = String(req.query.artist || '').trim();
    if (!enc) {
      res.status(400).json({error: 'Missing enc parameter'});
      return;
    }

    const streamUrl = await resolveSaavnStreamUrl(enc);
    if (!streamUrl || !isSafeSaavnCdnUrl(streamUrl)) {
      res.status(404).json({error: 'Download not available for this track'});
      return;
    }

    const baseName = artist ? `${artist} - ${title}` : title;
    const fileName = `${sanitizeFilename(baseName)}.m4a`;

    try {
      const upstream = await fetch(streamUrl, {
        headers: {'User-Agent': 'RhythmMusicApp/1.0'},
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({error: 'Could not download audio file'});
        return;
      }

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mp4');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      );
      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.setHeader('Content-Length', contentLen);

      if (!upstream.body) {
        res.end();
        return;
      }
      const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
      req.on('close', () => nodeStream.destroy());
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch {
      res.status(502).json({error: 'Download failed'});
    }
  });

  // Helper to fetch JioSaavn's real song-similarity recommendations (returns { [pid]: SaavnRawSong[] })
  async function fetchSaavnReco(pid: string): Promise<NormalizedTrack[]> {
    if (!pid) return [];
    const cacheKey = `saavn-reco-${pid}`;
    const cached = getCached<NormalizedTrack[]>(cacheKey);
    if (cached) return cached;

    const payload = await fetchJson<SaavnRawSong[] | Record<string, SaavnRawSong[]>>(
      `https://www.jiosaavn.com/api.php?__call=reco.getreco&pid=${encodeURIComponent(pid)}&_format=json&_marker=0`,
      6500,
    );
    let rawList: SaavnRawSong[] = [];
    if (Array.isArray(payload)) {
      rawList = payload;
    } else if (payload && typeof payload === 'object') {
      const keyed = payload[pid];
      if (Array.isArray(keyed)) {
        rawList = keyed;
      } else {
        for (const val of Object.values(payload)) {
          if (Array.isArray(val)) {
            rawList = val;
            break;
          }
        }
      }
    }
    const mapped = rawList.map(mapSaavnSong).filter((t): t is NormalizedTrack => t !== null);
    return mapped.length > 0 ? setCached(cacheKey, mapped, 15 * 60 * 1000) : mapped;
  }

  // Extract a clean song title & artist from YouTube video titles like "Lady Gaga, Bruno Mars - Die With A Smile (Official Video)"
  function parseYouTubeTitleMeta(rawTitle: string, rawArtist: string): {songTitle: string; songArtist: string} {
    const cleaned = decodeHtml(rawTitle)
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .split('|')[0]
      .trim();
    const parts = cleaned.split(/\s[-–—]\s/);
    if (parts.length >= 2) {
      const left = parts[0].trim();
      const right = parts[1].replace(NOISE_TITLE_PHRASES, ' ').replace(/\s+/g, ' ').trim();
      const leftArtistTokens = getArtistTokens(rawArtist);
      const leftTokens = getArtistTokens(left);
      const leftMatchesChannel = [...leftTokens].some((t) => leftArtistTokens.has(t));
      if (leftMatchesChannel && right.length >= 2) {
        return {songTitle: right, songArtist: left};
      }
      if (right.length >= 2 && left.length >= 2) {
        return {songTitle: left.replace(NOISE_TITLE_PHRASES, ' ').trim(), songArtist: rawArtist};
      }
    }
    return {
      songTitle: cleaned.replace(NOISE_TITLE_PHRASES, ' ').replace(/\s+/g, ' ').trim(),
      songArtist: rawArtist,
    };
  }

  // Resolve a YouTube song to its exact matching native studio audio stream (for uninterrupted screen-off playback)
  app.get('/api/music/resolve-audio', async (req, res) => {
    const rawTitle = String(req.query.title || '').trim();
    const rawArtist = String(req.query.artist || '').trim();
    const targetDur = Number(req.query.duration || 0) || 0;
    if (!rawTitle || targetDur > 600) {
      res.json({track: null});
      return;
    }

    const {songTitle, songArtist} = parseYouTubeTitleMeta(rawTitle, rawArtist);
    const primaryArtist = songArtist.split(',')[0]?.trim() || '';
    const searchQ = [songTitle, primaryArtist].filter(Boolean).join(' ').trim();
    if (searchQ.length < 3) {
      res.json({track: null});
      return;
    }

    try {
      const candidates = await searchSaavn(searchQ, 6);
      const targetCanon = getCanonicalTitle(songTitle);
      const targetArtistTokens = getArtistTokens(songArtist);
      const match = candidates.find((c) => {
        const cCanon = getCanonicalTitle(c.title);
        if (!targetCanon || !cCanon) return false;
        const titleOk =
          cCanon === targetCanon ||
          (targetCanon.length >= 5 && cCanon.includes(targetCanon)) ||
          (cCanon.length >= 5 && targetCanon.includes(cCanon));
        if (!titleOk) return false;
        const cArtistTokens = getArtistTokens(c.artist);
        const artistOk =
          targetArtistTokens.size === 0 ||
          [...targetArtistTokens].some((tok) => cArtistTokens.has(tok));
        if (!artistOk) return false;
        if (targetDur > 0 && Math.abs(c.durationSec - targetDur) > 45) return false;
        return true;
      });
      res.json({track: match || null});
    } catch {
      res.json({track: null});
    }
  });

  // Mood- & similarity-matched Song Radio mix (uses real JioSaavn reco.getreco graph + 2nd-hop expansion)
  app.get('/api/music/radio', async (req, res) => {
    const rawId = String(req.query.id || '').trim();
    const artist = String(req.query.artist || '').trim();
    const title = String(req.query.title || '').trim();
    const album = String(req.query.album || '').trim();
    const genre = String(req.query.genre || '').trim();
    const releaseYear = Number(req.query.releaseYear || 0) || 0;
    const excludeRaw = String(req.query.exclude || '').trim();
    const excludeSet = new Set(
      excludeRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    );
    if (rawId) excludeSet.add(rawId);

    const parsedYt = rawId.startsWith('yt-') ? parseYouTubeTitleMeta(title, artist) : null;
    const effectiveTitle = parsedYt?.songTitle || title;
    const effectiveArtist = parsedYt?.songArtist || artist;
    const primaryArtist = effectiveArtist.split(',')[0]?.trim() || '';

    const langLower = genre.toLowerCase();
    const knownLang =
      langLower.includes('punjabi')
        ? 'Punjabi'
        : langLower.includes('tamil')
          ? 'Tamil'
          : langLower.includes('telugu')
            ? 'Telugu'
            : langLower.includes('bhojpuri')
              ? 'Bhojpuri'
              : langLower.includes('haryanvi')
                ? 'Haryanvi'
                : langLower.includes('marathi')
                  ? 'Marathi'
                  : langLower.includes('bengali')
                    ? 'Bengali'
                    : langLower.includes('english')
                      ? 'English'
                      : langLower.includes('hindi') || langLower.includes('bollywood')
                        ? 'Hindi'
                        : langLower.includes('k-pop') || langLower.includes('kpop') || langLower.includes('korean')
                          ? 'K-Pop'
                          : '';

    const haystack = `${effectiveTitle} ${album} ${effectiveArtist}`.toLowerCase();

    const MOOD_RULES: Array<{
      id: string;
      label: string;
      keywords: string[];
      querySuffix: string;
      extraQuery: (lang: string) => string;
    }> = [
      {
        id: 'sad',
        label: 'Sad & Emotional',
        keywords: [
          'sad',
          'bewafa',
          'dard',
          'dard-e-dil',
          'haar e dil',
          'haar-e-dil',
          'kya hua tera wada',
          'lag ja gale',
          'kahin door',
          'judai',
          'judaai',
          'juda ',
          'tanhai',
          'tanhaiya',
          'tanhaiyan',
          'tanha',
          'rona',
          'roya',
          'aansu',
          'ansu',
          'yaad',
          'toota',
          'toote',
          'tute',
          'toot ',
          'zakhm',
          'gham',
          'afsos',
          'bichad',
          'bichhad',
          'chhod',
          'alvida',
          'khamosh',
          'khamoshiya',
          'adhuri',
          'agar tum saath ho',
          'channa mereya',
          'sanam teri kasam',
          'tujhe kitna chahne',
          'hamari adhuri',
          'phir bhi tumko',
          'aashiqui',
          'bekhayali',
          'ae dil hai mushkil',
          'tum hi ho',
          'kalank',
          'kabira',
          'raanjhanaa',
          'qismat',
          'pachtaoge',
          'tera yaar hoon',
          'shayad',
          'hawayein',
          'tujhe bhula',
          'bhula dena',
          'humsafar',
          'dhadak',
          'bematlab',
          'bewajah',
          'tera chehra',
          'broken',
          'heartbreak',
          'breakup',
          'cry',
          'tears',
          'alone',
          'lonely',
          'pain',
          'miss you',
          'goodbye',
          'hurt',
          'sorry',
          'memories',
          'losing',
          'empty',
        ],
        querySuffix: 'sad emotional heartbreak songs',
        extraQuery: (lang) =>
          lang === 'Hindi'
            ? 'Bollywood Heartbreak Sad Songs'
            : lang
              ? `${lang} Sad Heartbreak Songs`
              : 'sad emotional heartbreak songs',
      },
      {
        id: 'devotional',
        label: 'Devotional & Sufi',
        keywords: [
          'bhajan',
          'aarti',
          'chalisa',
          'mantra',
          'hanuman',
          'mahadev',
          'shiva',
          'shiv',
          'krishna',
          'radhe',
          'ram ',
          'sai ',
          'ganesh',
          'mata ',
          'bhakti',
          'devotional',
          'sufi',
          'qawwali',
          'allah',
          'maula',
          'khuda',
          'rabba',
          'kun faya',
          'arziyan',
          'bhar do jholi',
        ],
        querySuffix: 'devotional sufi songs',
        extraQuery: (lang) => `${lang || 'Hindi'} Sufi Devotional Songs`,
      },
      {
        id: 'party',
        label: 'Party & Dance',
        keywords: [
          'party',
          'dance',
          'nach',
          'naach',
          'bhangra',
          'club',
          'beat',
          'garmi',
          'kala chashma',
          'kar gayi chull',
          'london thumakda',
          'badtameez',
          'bom diggy',
          'patola',
          'bijlee',
          'tauba tauba',
          'laila',
          'munni',
          'sheila',
          'dhoom',
          'gym',
          'workout',
          'energy',
          'hype',
          'brown munde',
          'excuses',
          'softly',
        ],
        querySuffix: 'party dance hit songs',
        extraQuery: (lang) => `${lang || 'Bollywood'} Party Dance Hits`,
      },
      {
        id: 'romantic',
        label: 'Romantic',
        keywords: [
          'love',
          'pyar',
          'pyaar',
          'ishq',
          'mohabbat',
          'sanam',
          'jaan',
          'kesariya',
          'raataan lambiyan',
          'apna bana le',
          'heeriye',
          'chaleya',
          'satranga',
          'gerua',
          'zaalima',
          've kamleya',
          'janam janam',
          'tum se hi',
          'tera ban jaunga',
          'raabta',
          'perfect',
          'lover',
          'romantic',
          'crush',
          'sweetheart',
          'khwahish',
          'dhadkan',
          'mohabbatein',
          'dil se',
          'dil diya',
          'dil mera',
          'mere dil',
          'dil ki',
        ],
        querySuffix: 'romantic love songs',
        extraQuery: (lang) =>
          lang === 'Hindi'
            ? 'Bollywood Romantic Love Hits'
            : lang
              ? `${lang} Romantic Love Songs`
              : 'romantic love songs',
      },
      {
        id: 'chill',
        label: 'Chill & Soft',
        keywords: [
          'chill',
          'shaam',
          'baarish',
          'barish',
          'rain',
          'breeze',
          'raat',
          'chaand',
          'chand',
          'khwab',
          'safar',
          'ilahi',
          'phir se ud chala',
          'ik vaari aa',
          'calm',
          'peace',
          'midnight',
          'sunset',
        ],
        querySuffix: 'soft chill soothing songs',
        extraQuery: (lang) => `${lang || ''} Soft Chill Melodies`.trim(),
      },
    ];

    let detectedMood: {id: string; label: string; querySuffix: string; extra: string} = {
      id: 'similar',
      label: primaryArtist ? `${primaryArtist} Radio` : 'Similar Songs',
      querySuffix: 'official songs',
      extra: primaryArtist || knownLang || effectiveTitle,
    };

    let bestScore = 0;
    for (const rule of MOOD_RULES) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (haystack.includes(kw)) {
          score += kw.includes(' ') ? 3 : 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        detectedMood = {
          id: rule.id,
          label: rule.label,
          querySuffix: rule.querySuffix,
          extra: rule.extraQuery(knownLang),
        };
      }
    }

    if (releaseYear > 1940 && releaseYear < 2000 && bestScore < 3) {
      const decade = releaseYear < 1970 ? '60s' : releaseYear < 1980 ? '70s' : releaseYear < 1990 ? '80s' : '90s';
      detectedMood = {
        id: `retro-${decade}`,
        label: `${decade} Evergreen`,
        querySuffix: `${decade} classic songs`,
        extra: `${decade} ${knownLang || 'Hindi'} Classic Songs`,
      };
    }

    const HINDI_MOOD_SEEDS: Record<string, string[]> = {
      sad: [
        'Agar Tum Saath Ho Arijit Singh',
        'Channa Mereya Arijit Singh',
        'Tujhe Kitna Chahne Lage Arijit Singh',
        'Hamari Adhuri Kahani Arijit Singh',
        'Phir Bhi Tumko Chaahunga Arijit Singh',
        'Ae Dil Hai Mushkil Arijit Singh',
        'Bekhayali Sachet Tandon',
        'Tera Yaar Hoon Main Arijit Singh',
        'Khamoshiyan Arijit Singh',
        'Sanam Teri Kasam Himesh Reshammiya',
        'Pachtaoge Arijit Singh',
        'Bhula Dena Mustafa Zahid',
      ],
      romantic: [
        'Apna Bana Le Arijit Singh',
        'Raataan Lambiyan Jubin Nautiyal',
        'Tum Se Hi Mohit Chauhan',
        'Tera Ban Jaunga Akhil Sachdeva',
        'Kesariya Arijit Singh',
        'Heeriye Jasleen Royal Arijit Singh',
        'Chaleya Arijit Singh Shilpa Rao',
        'Satranga Arijit Singh',
        'Zaalima Arijit Singh Harshdeep Kaur',
        'Gerua Arijit Singh Antara Mitra',
        'Raabta Arijit Singh',
        'Ve Kamleya Arijit Singh Shreya Ghoshal',
      ],
      party: [
        'Kala Chashma Badshah Neha Kakkar',
        'Kar Gayi Chull Badshah',
        'Badtameez Dil Benny Dayal',
        'London Thumakda Labh Janjua',
        'Tauba Tauba Karan Aujla',
        'Garmi Badshah Neha Kakkar',
        'Bom Diggy Diggy Zack Knight',
        'Subah Hone Na De Mika Singh',
        'Bang Bang Benny Dayal',
        'Proper Patola Diljit Dosanjh',
      ],
      devotional: [
        'Kun Faya Kun A R Rahman',
        'Arziyan A R Rahman',
        'Bhar Do Jholi Meri Adnan Sami',
        'Teri Mitti B Praak',
        'Namo Namo Amit Trivedi',
        'Maula Mere Maula Roop Kumar Rathod',
      ],
      chill: [
        'Ilahi Arijit Singh',
        'Phir Se Ud Chala Mohit Chauhan',
        'Kabira Rekha Bhardwaj Tochi Raina',
        'Safarnama Lucky Ali',
        'Shayad Arijit Singh',
        'Hawayein Arijit Singh',
        'Ik Vaari Aa Arijit Singh',
      ],
    };

    try {
      // 1. Resolve real JioSaavn seed pid (works for both Saavn tracks and YouTube songs!)
      let saavnPid = rawId.startsWith('saavn-') ? rawId.slice(6) : '';
      let resolvedLang = knownLang;
      if (!saavnPid && effectiveTitle) {
        const seedMatches = await searchSaavn([effectiveTitle, primaryArtist].filter(Boolean).join(' '), 4);
        const seedCanon = getCanonicalTitle(effectiveTitle);
        const seedArtistTokens = getArtistTokens(effectiveArtist);
        const bestMatch = seedMatches.find((m) => {
          const mc = getCanonicalTitle(m.title);
          const titleOk =
            mc === seedCanon ||
            (seedCanon.length >= 4 && mc.includes(seedCanon)) ||
            (mc.length >= 4 && seedCanon.includes(mc));
          if (!titleOk) return false;
          if (seedArtistTokens.size === 0) return true;
          const mat = getArtistTokens(m.artist);
          return [...seedArtistTokens].some((tok) => mat.has(tok));
        });
        if (bestMatch) {
          saavnPid = bestMatch.id.slice(6);
          if (!resolvedLang) resolvedLang = bestMatch.genre;
        }
      }

      // 2. Real JioSaavn song-similarity graph (1st hop!)
      let recoTracks = saavnPid ? await fetchSaavnReco(saavnPid) : [];

      // If we are deep in an endless loop and most 1st-hop tracks are excluded, expand via 2nd-hop reco!
      const freshFirstHop = recoTracks.filter((t) => !excludeSet.has(t.id));
      if (freshFirstHop.length < 8 && recoTracks.length > 0) {
        const hopSeeds = recoTracks.slice(0, 3).map((t) => t.id.replace('saavn-', ''));
        const hopResults = await Promise.all(hopSeeds.map((pid) => fetchSaavnReco(pid)));
        recoTracks = [...recoTracks, ...hopResults.flat()];
      }

      // 3. Also fetch same-artist originals (keeps radio strongly connected to the song's singer/composer!)
      const artistQuery =
        primaryArtist && !/^(youtube|official|various|unknown|7clouds)/i.test(primaryArtist)
          ? primaryArtist
          : '';
      const langForFallback = resolvedLang || (recoTracks[0]?.genre ?? '');

      const artistSaavnPromise =
        artistQuery && recoTracks.filter((t) => !excludeSet.has(t.id)).length < 14
          ? searchSaavn(artistQuery, 12).then((list) => {
              // Strictly keep songs that actually share the artist name AND match language (stops "Lady Gaga Pali [Punjabi]")
              const targetTokens = getArtistTokens(artistQuery);
              return list.filter((t) => {
                const artistTokens = getArtistTokens(t.artist);
                const matchesArtist = [...targetTokens].some((tok) => artistTokens.has(tok));
                if (!matchesArtist) return false;
                if (langForFallback && t.genre && t.genre.toLowerCase() !== langForFallback.toLowerCase()) {
                  return false;
                }
                return true;
              });
            })
          : Promise.resolve([] as NormalizedTrack[]);

      // 4. Era / Mood fallbacks ONLY if real reco.getreco + artist tracks aren't enough
      let moodCuratedTracks: NormalizedTrack[] = [];
      const needMore = recoTracks.filter((t) => !excludeSet.has(t.id)).length < 8;
      if (needMore) {
        if (detectedMood.id === 'retro-60s') {
          moodCuratedTracks = await fetchSixtiesClassics(20);
        } else if (detectedMood.id === 'retro-70s') {
          moodCuratedTracks = await searchSaavn('Kishore Kumar Mohammed Rafi Lata Mangeshkar', 20);
        } else if (detectedMood.id === 'retro-80s') {
          moodCuratedTracks = await searchSaavn('Kishore Kumar Lata Mangeshkar Alka Yagnik 1980s', 20);
        } else if (detectedMood.id === 'retro-90s') {
          moodCuratedTracks = await fetchNinetiesEvergreen(20);
        } else if (langForFallback === 'Hindi' && HINDI_MOOD_SEEDS[detectedMood.id]) {
          const seeds = HINDI_MOOD_SEEDS[detectedMood.id];
          const results = await Promise.all(seeds.map((q) => searchSaavn(q, 2)));
          moodCuratedTracks = results
            .map((list) => list[0])
            .filter((t): t is NormalizedTrack => Boolean(t));
        }
      }

      const [artistTracks, ytFallback] = await Promise.all([
        artistSaavnPromise,
        needMore && artistQuery
          ? searchYouTube(`${artistQuery} official song audio`, 10, langForFallback || 'Radio')
          : needMore && !artistQuery
            ? searchYouTube(`${langForFallback || ''} ${detectedMood.querySuffix} official`.trim(), 10, langForFallback || 'Radio')
            : Promise.resolve([] as NormalizedTrack[]),
      ]);

      // Prioritize: Real JioSaavn recommendations FIRST -> same artist songs -> mood seeds -> YouTube official related
      const merged: NormalizedTrack[] = [...recoTracks, ...artistTracks, ...moodCuratedTracks, ...ytFallback];
      const deduped = deduplicateTracks(merged);
      const seedCanon = getCanonicalTitle(effectiveTitle);
      const filtered = deduped.filter((t) => {
        if (excludeSet.has(t.id)) return false;
        // Avoid repeating the exact same song name right after itself
        if (seedCanon && getCanonicalTitle(t.title) === seedCanon) return false;
        return true;
      });
      const finalTracks = (filtered.length >= 4 ? filtered : deduped.filter((t) => t.id !== rawId)).slice(0, 24);

      const radioTitle =
        recoTracks.length >= 4 && primaryArtist && detectedMood.id === 'similar'
          ? `${primaryArtist} Radio`
          : detectedMood.id !== 'similar'
            ? `${detectedMood.label} Radio`
            : `${primaryArtist || effectiveTitle || 'Song'} Radio`;

      res.json({
        title: radioTitle,
        mood: detectedMood.id,
        moodLabel:
          recoTracks.length >= 4 && primaryArtist
            ? `Similar to ${primaryArtist} · ${detectedMood.id === 'similar' ? 'Matched vibe' : detectedMood.label}`
            : detectedMood.label,
        tracks: finalTracks,
      });
    } catch {
      res.status(500).json({error: 'Could not start radio mix'});
    }
  });

  app.get('/api/music/home', async (_req, res) => {
    try {
      const [
        singers,
        youtubeTrending,
        sixtiesTracks,
        ninetiesTracks,
        indiaTopTracks,
        globalEnglishSaavn,
        arijit,
        diljit,
      ] = await Promise.all([
        getSingersWithImages(),
        searchYouTube('new trending bollywood official song audio t-series 2026', 12, 'YouTube Hit'),
        fetchSixtiesClassics(12),
        fetchNinetiesEvergreen(14),
        fetchSaavnPlaylist('1134543272', 16),
        searchSaavn('English Trending Pop Hits', 14),
        searchSaavn('Arijit Singh Latest', 8),
        searchSaavn('Diljit Dosanjh Karan Aujla', 8),
      ]);

      const bollywoodLatest = deduplicateTracks([...arijit, ...diljit]).slice(0, 14);
      const globalTopTracks = deduplicateTracks(globalEnglishSaavn).slice(0, 14);

      res.json({
        featuredPlaylists: FEATURED_PLAYLISTS,
        singers,
        languages: LANGUAGES,
        youtubeTrending,
        sixtiesTracks,
        ninetiesTracks,
        indiaTopTracks,
        fullLengthTracks: globalTopTracks,
        globalTopTracks,
        bollywoodLatest,
      });
    } catch (error) {
      console.error('Error fetching home music feed:', error);
      res.status(500).json({error: 'Failed to load music catalog'});
    }
  });

  app.get('/api/music/singers', async (_req, res) => {
    try {
      const singers = await getSingersWithImages();
      res.json({singers});
    } catch {
      res.status(500).json({error: 'Failed to load singers'});
    }
  });

  app.get('/api/music/singer/:slug', async (req, res) => {
    const raw = decodeURIComponent(req.params.slug || '').trim();
    if (!raw) {
      res.status(400).json({error: 'Missing singer'});
      return;
    }

    const matched = CURATED_SINGERS.find(
      (s) => s.slug === raw.toLowerCase() || s.name.toLowerCase() === raw.toLowerCase(),
    );
    const singerName = matched ? matched.name : raw.replace(/-/g, ' ');

    try {
      const [portrait, saavnTracks, ytTracks] = await Promise.all([
        fetchArtistPortrait(singerName),
        searchSaavn(singerName, 22),
        searchYouTube(`${singerName} official song audio`, 10, matched?.language || 'YouTube'),
      ]);

      const tracks = deduplicateTracks([...saavnTracks, ...ytTracks]);

      res.json({
        singer: {
          slug: matched?.slug || raw,
          name: singerName,
          language: matched?.language || 'All Languages',
          image: portrait || tracks[0]?.artwork || '',
          tagline: matched?.tagline || `Original songs by ${singerName}`,
        },
        tracks,
      });
    } catch {
      res.status(500).json({error: 'Failed to load singer playlist'});
    }
  });

  app.get('/api/music/language/:code', async (req, res) => {
    const code = String(req.params.code || 'hindi').toLowerCase();
    const config = LANGUAGE_QUERIES[code] || {
      label: code.charAt(0).toUpperCase() + code.slice(1),
      ytQuery: `latest ${code} official song audio`,
      saavnQuery: `${code} Latest Hit Songs`,
    };

    try {
      const [ytTracks, saavnTracks] = await Promise.all([
        searchYouTube(config.ytQuery, 14, config.label),
        searchSaavn(config.saavnQuery, 20),
      ]);

      const merged: NormalizedTrack[] = [];
      const maxLen = Math.max(ytTracks.length, saavnTracks.length);
      for (let i = 0; i < maxLen; i++) {
        if (saavnTracks[i]) merged.push(saavnTracks[i]);
        if (ytTracks[i]) merged.push(ytTracks[i]);
      }

      res.json({
        language: config.label,
        tracks: deduplicateTracks(merged),
      });
    } catch {
      res.status(500).json({error: 'Failed to load language tracks'});
    }
  });

  // Synced live lyrics (LRCLIB primary + JioSaavn lyrics fallback)
  app.get('/api/music/lyrics', async (req, res) => {
    const rawId = String(req.query.id || '').trim();
    const rawTitle = String(req.query.title || '').trim();
    const rawArtist = String(req.query.artist || '').trim();
    if (!rawTitle) {
      res.status(400).json({error: 'Missing title'});
      return;
    }

    const cleanTitle = cleanTrackTitleForLyrics(rawTitle);
    const primaryArtist = rawArtist.split(',')[0]?.trim() || '';
    const cacheKey = `lyrics-v1-${rawId}-${cleanTitle.toLowerCase()}-${primaryArtist.toLowerCase()}`;
    const cached = getCached<{syncedLines: LyricLine[]; plainLyrics: string | null; source: string | null}>(
      cacheKey,
    );
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      // 1. Try LRCLIB exact match
      const exactParams = new URLSearchParams({
        track_name: cleanTitle,
        artist_name: primaryArtist,
      });
      const exact = await fetchJson<{syncedLyrics?: string; plainLyrics?: string}>(
        `https://lrclib.net/api/get?${exactParams.toString()}`,
        6500,
      );
      if (exact?.syncedLyrics || exact?.plainLyrics) {
        const result = {
          syncedLines: exact.syncedLyrics ? parseLrcLyrics(exact.syncedLyrics) : [],
          plainLyrics: exact.plainLyrics || null,
          source: 'LRCLIB',
        };
        setCached(cacheKey, result, 6 * 60 * 60 * 1000);
        res.json(result);
        return;
      }

      // 2. Try LRCLIB search fallback
      const searchQ = [cleanTitle, primaryArtist].filter(Boolean).join(' ');
      const list = await fetchJson<Array<{syncedLyrics?: string; plainLyrics?: string}>>(
        `https://lrclib.net/api/search?q=${encodeURIComponent(searchQ)}`,
        6500,
      );
      const hit = Array.isArray(list)
        ? list.find((item) => item?.syncedLyrics) || list.find((item) => item?.plainLyrics)
        : undefined;
      if (hit) {
        const result = {
          syncedLines: hit.syncedLyrics ? parseLrcLyrics(hit.syncedLyrics) : [],
          plainLyrics: hit.plainLyrics || null,
          source: 'LRCLIB',
        };
        setCached(cacheKey, result, 6 * 60 * 60 * 1000);
        res.json(result);
        return;
      }

      // 3. JioSaavn lyrics API fallback for studio tracks
      if (rawId.startsWith('saavn-')) {
        const pid = rawId.slice(6);
        const sLyrics = await fetchJson<{lyrics?: string}>(
          `https://www.jiosaavn.com/api.php?__call=lyrics.getLyrics&lyrics_id=${encodeURIComponent(pid)}&_format=json&_marker=0`,
          6000,
        );
        if (sLyrics?.lyrics) {
          const plain = decodeHtml(sLyrics.lyrics.replace(/<br\s*\/?>/gi, '\n')).trim();
          const result = {syncedLines: [], plainLyrics: plain, source: 'JioSaavn'};
          setCached(cacheKey, result, 6 * 60 * 60 * 1000);
          res.json(result);
          return;
        }
      }

      res.json({syncedLines: [], plainLyrics: null, source: null});
    } catch {
      res.json({syncedLines: [], plainLyrics: null, source: null});
    }
  });

  // YouTube channels search (e.g. "7clouds", "7clouds Hindi", "T-Series")
  app.get('/api/music/youtube-channels', async (req, res) => {
    const query = String(req.query.q || '').trim();
    if (!query) {
      res.json({channels: []});
      return;
    }
    const channels = await searchYouTubeChannels(query, 15);
    res.json({channels});
  });

  // Fetch all playable songs/videos under a YouTube channel
  app.get('/api/music/youtube-channel', async (req, res) => {
    const channelId = String(req.query.channelId || '').trim();
    const handle = String(req.query.handle || '').trim();
    const name = String(req.query.name || '').trim();
    const tracks = await fetchYouTubeChannelVideos(channelId, handle, name, 30);
    res.json({name: name || handle.replace('/', '') || 'YouTube Channel', tracks});
  });

  // Strict original-song-only live search suggestions (million-play songs prioritized)
  app.get('/api/music/suggest', async (req, res) => {
    const query = String(req.query.q || '').trim();
    if (query.length < 2) {
      res.json({suggestions: []});
      return;
    }
    const tracks = await searchSaavn(query, 18);
    const ranked = rankTracksByPopularityAndRelevance(deduplicateTracks(tracks, query), query).slice(0, 6);
    res.json({
      suggestions: ranked.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        artwork: t.artwork,
        track: t,
      })),
    });
  });

  app.get('/api/music/search', async (req, res) => {
    const query = String(req.query.q || '').trim();
    const filter = String(req.query.filter || 'all');

    if (!query) {
      res.json({tracks: [], channels: []});
      return;
    }

    try {
      // Channels tab: million-subscriber & verified channels FIRST
      if (filter === 'channels') {
        const channels = await searchYouTubeChannels(query, 18);
        res.json({tracks: [], channels});
        return;
      }

      // Podcasts tab: strictly podcast episodes, million-sub/verified creators & high views FIRST
      if (filter === 'podcast') {
        const tracks = await searchYouTubePodcasts(query, 24);
        res.json({tracks, channels: []});
        return;
      }

      // YouTube tab: ONLY YouTube song videos AND podcast videos matching the query (no other junk)
      if (filter === 'youtube') {
        const wantsPodcast = /\b(podcast|episode|interview|talk\s*show|trs|ranveer|raj\s*shamani|beerbiceps|nikhil\s*kamath|dostcast)\b/i.test(
          query,
        );
        const [ytSongs, ytPods] = await Promise.all([
          searchYouTube(`${query} official song`, wantsPodcast ? 8 : 20, 'YouTube', true),
          searchYouTubePodcasts(query, wantsPodcast ? 20 : 8),
        ]);
        const combined = wantsPodcast
          ? [...ytPods, ...deduplicateTracks(ytSongs, query)]
          : [...deduplicateTracks(ytSongs, query), ...ytPods];
        const seenIds = new Set<string>();
        const unique = combined.filter((t) => {
          if (seenIds.has(t.id)) return false;
          seenIds.add(t.id);
          return true;
        });
        res.json({
          tracks: rankTracksByPopularityAndRelevance(unique, query),
          channels: [],
        });
        return;
      }

      // Original Songs tab: strictly licensed full-length studio songs, million-play songs FIRST
      if (filter === 'audio' || filter === 'full') {
        const saavn = await searchSaavn(query, 30);
        res.json({
          tracks: rankTracksByPopularityAndRelevance(deduplicateTracks(saavn, query), query),
          channels: [],
        });
        return;
      }

      // Default 'all' tab: ONLY original songs related to the query (no channels clutter),
      // prioritizing million-play & verified million-subscriber official releases first.
      const [saavn, ytSongs] = await Promise.all([
        searchSaavn(query, 24),
        searchYouTube(`${query} official song`, 12, 'YouTube', true),
      ]);

      res.json({
        tracks: rankTracksByPopularityAndRelevance(
          deduplicateTracks([...saavn, ...ytSongs], query),
          query,
        ),
        channels: [],
      });
    } catch (error) {
      console.error('Search error:', error);
      res.status(500).json({error: 'Search failed'});
    }
  });

  app.get('/api/music/playlist/:slug', async (req, res) => {
    const slug = req.params.slug;
    try {
      let meta = FEATURED_PLAYLISTS.find((p) => p.slug === slug);
      let tracks: NormalizedTrack[] = [];

      if (slug === '60s-classics') {
        tracks = await fetchSixtiesClassics(24);
      } else if (slug === '90s-evergreen') {
        tracks = await fetchNinetiesEvergreen(35);
      } else if (slug === 'india-top') {
        tracks = await fetchSaavnPlaylist('1134543272', 40);
      } else if (slug === 'lofi-chill') {
        meta = {
          slug,
          title: 'Acoustic & Chill',
          subtitle: 'Original unplugged & soothing Hindi melodies',
          coverImage: '/src/assets/images/playlist_analog_lofi_1797509517868.jpg',
          accentLabel: 'Chill',
        };
        tracks = await searchSaavn('Hindi Unplugged Acoustic', 22);
      } else if (slug === 'workout-tempo') {
        meta = {
          slug,
          title: 'Tempo Run & Gym',
          subtitle: 'High-energy original Hindi & Punjabi workout hits',
          coverImage: '/src/assets/images/playlist_tempo_run_1797509518278.jpg',
          accentLabel: 'Workout',
        };
        tracks = await searchSaavn('Bollywood Workout Gym Punjabi', 22);
      } else if (slug === 'bollywood-latest') {
        meta = {
          slug,
          title: 'Bollywood Latest',
          subtitle: 'Original Hindi film tracks & official releases',
          coverImage: '/src/assets/images/playlist_midnight_drives_1797509518217.jpg',
          accentLabel: 'Hindi',
        };
        const [mostSearched, arijit, ytBolly] = await Promise.all([
          fetchSaavnPlaylist('946682072', 18),
          searchSaavn('Arijit Singh 2026', 10),
          searchYouTube('latest bollywood official song t-series 2026', 10, 'Bollywood'),
        ]);
        tracks = deduplicateTracks([...mostSearched, ...arijit, ...ytBolly]);
      } else if (slug === 'punjabi-hits') {
        const [diljit, aujla, ytPunjabi] = await Promise.all([
          searchSaavn('Diljit Dosanjh', 12),
          searchSaavn('Karan Aujla', 12),
          searchYouTube('latest punjabi official song 2026', 10, 'Punjabi'),
        ]);
        tracks = deduplicateTracks([...diljit, ...aujla, ...ytPunjabi]);
      } else if (slug === 'global-charts') {
        meta = {
          slug,
          title: 'Global Pop & Hits',
          subtitle: 'Original international hits & chart-toppers',
          coverImage: '/src/assets/images/hero_sound_studio_1797509518293.jpg',
          accentLabel: 'Global',
        };
        const [english, ytPop] = await Promise.all([
          searchSaavn('English Top Hits Pop', 18),
          searchYouTube('top english pop official audio 2026', 10, 'English'),
        ]);
        tracks = deduplicateTracks([...english, ...ytPop]);
      } else {
        meta = {
          slug,
          title: 'Most Streamed Hindi Love',
          subtitle: 'Original romantic Hindi & acoustic songs',
          coverImage: '/src/assets/images/playlist_analog_lofi_1797509517868.jpg',
          accentLabel: 'Romantic',
        };
        tracks = await fetchSaavnPlaylist('1139074020', 30);
      }

      res.json({
        playlist: meta || {
          slug,
          title: 'Curated Mix',
          subtitle: 'Original released songs',
          coverImage: '/src/assets/images/hero_sound_studio_1797509518293.jpg',
          accentLabel: 'Mix',
        },
        tracks,
      });
    } catch (error) {
      console.error('Playlist error:', error);
      res.status(500).json({error: 'Failed to load playlist'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: false, ws: false},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rhythm server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
