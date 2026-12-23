export type AudioSource = 'saavn' | 'youtube';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  streamUrl: string;
  youtubeId?: string;
  durationSec: number;
  isFullLength: boolean;
  source: AudioSource;
  genre: string;
  releaseYear?: string;
  playCount?: number;
  viewCount?: number;
  isVerified?: boolean;
}

export interface CuratedPlaylist {
  slug: string;
  title: string;
  subtitle: string;
  coverImage: string;
  accentLabel: string;
  trackCount?: number;
}

export interface SingerProfile {
  slug: string;
  name: string;
  language: string;
  image: string;
  tagline: string;
}

export interface LanguageOption {
  code: string;
  label: string;
}

export interface HomeFeedResponse {
  featuredPlaylists: CuratedPlaylist[];
  singers: SingerProfile[];
  languages: LanguageOption[];
  youtubeTrending: Track[];
  sixtiesTracks: Track[];
  ninetiesTracks: Track[];
  indiaTopTracks: Track[];
  fullLengthTracks: Track[];
  globalTopTracks: Track[];
  bollywoodLatest: Track[];
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  tracks: Track[];
}

export type ViewTab = 'home' | 'search' | 'singers' | 'library' | 'playlist' | 'singer';
export type RepeatMode = 'off' | 'all' | 'one';

export type EqPresetId =
  | 'flat'
  | 'dolby'
  | 'hires'
  | 'bass'
  | 'vocal'
  | 'rock'
  | 'pop'
  | 'classical'
  | 'custom';

export interface AudioSettings {
  eqEnabled: boolean;
  preset: EqPresetId;
  bands: [number, number, number, number, number];
  dolbySpatial: boolean;
  hiResEnhancer: boolean;
  bassBoost: number; // 0 to 10
  filePermissionStatus: 'unset' | 'granted' | 'denied';
  downloadFolderName: string | null;
}

export interface RadioState {
  seedTrack: Track;
  title: string;
  moodLabel: string;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface LyricsResponse {
  syncedLines: LyricLine[];
  plainLyrics: string | null;
  source: string | null;
}

export interface YouTubeChannel {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  subscriberText?: string;
  subscriberCount?: number;
  isVerified?: boolean;
}



