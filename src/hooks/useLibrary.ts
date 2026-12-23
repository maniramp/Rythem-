import {useCallback, useEffect, useState} from 'react';
import type {Track, UserPlaylist} from '../types/music';

const LIKED_KEY = 'rhythma_liked_tracks_v1';
const RECENT_KEY = 'rhythma_recent_tracks_v1';
const PLAYLISTS_KEY = 'rhythma_user_playlists_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useLibrary() {
  const [likedTracks, setLikedTracks] = useState<Track[]>(() => loadJson(LIKED_KEY, []));
  const [recentTracks, setRecentTracks] = useState<Track[]>(() => loadJson(RECENT_KEY, []));
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(() => loadJson(PLAYLISTS_KEY, []));

  useEffect(() => {
    try {
      localStorage.setItem(LIKED_KEY, JSON.stringify(likedTracks));
    } catch {
      // ignore
    }
  }, [likedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentTracks));
    } catch {
      // ignore
    }
  }, [recentTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // ignore
    }
  }, [playlists]);

  const isLiked = useCallback(
    (trackId: string) => likedTracks.some((t) => t.id === trackId),
    [likedTracks],
  );

  const toggleLike = useCallback((track: Track) => {
    setLikedTracks((prev) => {
      if (prev.some((t) => t.id === track.id)) {
        return prev.filter((t) => t.id !== track.id);
      }
      return [track, ...prev];
    });
  }, []);

  const recordRecent = useCallback((track: Track) => {
    setRecentTracks((prev) => {
      const filtered = prev.filter((t) => t.id !== track.id);
      return [track, ...filtered].slice(0, 20);
    });
  }, []);

  const createPlaylist = useCallback((name: string, description = '', initialTrack?: Track) => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const created: UserPlaylist = {
      id: `pl-${Date.now()}`,
      name: trimmed,
      description: description.trim() || 'Custom collection',
      createdAt: Date.now(),
      tracks: initialTrack ? [initialTrack] : [],
    };
    setPlaylists((prev) => [created, ...prev]);
    return created;
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.id === track.id)) return p;
        return {...p, tracks: [...p.tracks, track]};
      }),
    );
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        return {...p, tracks: p.tracks.filter((t) => t.id !== trackId)};
      }),
    );
  }, []);

  return {
    likedTracks,
    recentTracks,
    playlists,
    isLiked,
    toggleLike,
    recordRecent,
    createPlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  };
}
