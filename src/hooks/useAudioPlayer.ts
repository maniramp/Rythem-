import {useCallback, useEffect, useRef, useState} from 'react';
import type {AudioSettings, RadioState, RepeatMode, Track} from '../types/music';
import {EQ_FREQUENCIES} from './useAudioSettings';

interface UseAudioPlayerOptions {
  onTrackStart?: (track: Track) => void;
  audioSettings?: AudioSettings;
}

interface AudioDspNodes {
  ctx: AudioContext;
  filters: BiquadFilterNode[];
  bassFilter: BiquadFilterNode;
  airFilter: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  dryGain: GainNode;
  wetGain: GainNode;
  masterGain: GainNode;
}

function createSpatialImpulse(ctx: AudioContext, duration = 0.65, decay = 3.2): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Subtle stereo room reflection tail for Dolby-style width
      const earlyOffset = ch === 0 ? 0.008 : 0.013;
      const env = t < earlyOffset ? t / earlyOffset : Math.pow(1 - t, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
  }
  return impulse;
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        options: {
          height: string | number;
          width: string | number;
          videoId?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: {data: number}) => void;
            onError?: () => void;
          };
        },
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function ensureYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

export function useAudioPlayer({onTrackStart, audioSettings}: UseAudioPlayerOptions = {}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dspRef = useRef<AudioDspNodes | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const activeModeRef = useRef<'audio' | 'youtube'>('audio');
  const audioSettingsRef = useRef<AudioSettings | undefined>(audioSettings);
  audioSettingsRef.current = audioSettings;

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('rhythma_volume');
      return saved ? Math.min(1, Math.max(0, Number(saved))) : 0.85;
    } catch {
      return 0.85;
    }
  });
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [radioState, setRadioState] = useState<RadioState | null>(null);
  const radioFetchingRef = useRef(false);
  const userPausedRef = useRef(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const resolvedAudioCacheRef = useRef<Map<string, Track | null>>(new Map());
  const activePlayTokenRef = useRef(0);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  const stateRef = useRef({
    queue,
    currentIndex,
    shuffle,
    repeat,
    volume,
    isMuted,
    onTrackStart,
  });
  stateRef.current = {queue, currentIndex, shuffle, repeat, volume, isMuted, onTrackStart};

  const nextTrackRef = useRef<() => void>(() => {});
  const prevTrackRef = useRef<() => void>(() => {});
  const seekRef = useRef<(sec: number) => void>(() => {});

  const applyDspSettings = useCallback((nodes: AudioDspNodes, settings?: AudioSettings) => {
    const now = nodes.ctx.currentTime;
    const enabled = settings?.eqEnabled ?? false;
    const bands = enabled && settings ? settings.bands : [0, 0, 0, 0, 0];
    nodes.filters.forEach((filter, idx) => {
      filter.gain.setTargetAtTime(bands[idx] || 0, now, 0.04);
    });

    const bassGain = enabled && settings ? settings.bassBoost * 0.65 : 0;
    nodes.bassFilter.gain.setTargetAtTime(bassGain, now, 0.04);

    const hiRes = enabled && Boolean(settings?.hiResEnhancer);
    nodes.airFilter.gain.setTargetAtTime(hiRes ? 3.5 : 0, now, 0.05);

    const dolby = enabled && Boolean(settings?.dolbySpatial);
    nodes.dryGain.gain.setTargetAtTime(dolby ? 0.92 : 1.0, now, 0.06);
    nodes.wetGain.gain.setTargetAtTime(dolby ? 0.24 : 0.0, now, 0.06);

    // Subtle mastering compressor for punchy Dolby/Hi-Res headroom
    const compress = enabled && (dolby || hiRes);
    nodes.compressor.threshold.setTargetAtTime(compress ? -18 : 0, now, 0.05);
    nodes.compressor.ratio.setTargetAtTime(compress ? 3.0 : 1.0, now, 0.05);

    // Slight headroom trim when boost is heavy so output never clips
    const maxBoost = Math.max(0, ...bands, bassGain * 0.5, hiRes ? 2 : 0);
    const trim = maxBoost > 4 ? Math.max(0.76, 1 - (maxBoost - 4) * 0.025) : 1.0;
    nodes.masterGain.gain.setTargetAtTime(trim, now, 0.05);
  }, []);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || typeof window === 'undefined') return null;

    // Only hijack the <audio> element through Web Audio API when Equalizer/Dolby/Hi-Res is actually enabled.
    // Leaving it unattached by default guarantees uninterrupted native OS background playback when screen locks.
    const eqWanted = Boolean(audioSettingsRef.current?.eqEnabled);
    if (!dspRef.current && !eqWanted) {
      return null;
    }

    if (dspRef.current) {
      if (dspRef.current.ctx.state === 'suspended' && !userPausedRef.current) {
        dspRef.current.ctx.resume().catch(() => {});
      }
      return dspRef.current;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);

      const filters: BiquadFilterNode[] = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        if (idx === 0) f.type = 'lowshelf';
        else if (idx === EQ_FREQUENCIES.length - 1) f.type = 'highshelf';
        else f.type = 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.1;
        f.gain.value = 0;
        return f;
      });

      const bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 95;
      bassFilter.gain.value = 0;

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'highshelf';
      airFilter.frequency.value = 11500;
      airFilter.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.knee.value = 18;
      compressor.attack.value = 0.012;
      compressor.release.value = 0.16;

      const dryGain = ctx.createGain();
      const wetGain = ctx.createGain();
      const convolver = ctx.createConvolver();
      convolver.buffer = createSpatialImpulse(ctx);

      const masterGain = ctx.createGain();

      let current: AudioNode = source;
      for (const f of filters) {
        current.connect(f);
        current = f;
      }
      current.connect(bassFilter);
      bassFilter.connect(airFilter);
      airFilter.connect(compressor);

      compressor.connect(dryGain);
      dryGain.connect(masterGain);

      compressor.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(masterGain);

      masterGain.connect(ctx.destination);

      ctx.onstatechange = () => {
        if (ctx.state === 'suspended' && !userPausedRef.current && activeModeRef.current === 'audio') {
          ctx.resume().catch(() => {});
        }
      };

      const nodes: AudioDspNodes = {
        ctx,
        filters,
        bassFilter,
        airFilter,
        compressor,
        dryGain,
        wetGain,
        masterGain,
      };
      dspRef.current = nodes;
      applyDspSettings(nodes, audioSettingsRef.current);
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return nodes;
    } catch {
      return null;
    }
  }, [applyDspSettings]);

  // Apply live equalizer & Dolby / Hi-Res updates immediately without stopping playback
  useEffect(() => {
    if (audioSettings?.eqEnabled && !dspRef.current && audioRef.current && activeModeRef.current === 'audio') {
      ensureAudioGraph();
    }
    if (dspRef.current) {
      applyDspSettings(dspRef.current, audioSettings);
    }
  }, [audioSettings, applyDspSettings, ensureAudioGraph]);

  const startYouTubeTrack = useCallback(async (track: Track) => {
    const videoId = track.youtubeId || track.streamUrl.replace('youtube:', '');
    if (!videoId) return;

    setIsBuffering(true);
    await ensureYouTubeApi();

    let container = document.getElementById('rhythma-yt-host');
    if (!container) {
      container = document.createElement('div');
      container.id = 'rhythma-yt-host';
      container.style.position = 'fixed';
      container.style.left = '-9999px';
      container.style.top = '-9999px';
      container.style.width = '240px';
      container.style.height = '180px';
      container.style.pointerEvents = 'none';
      document.body.appendChild(container);
    }

    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.loadVideoById(videoId);
      ytPlayerRef.current.setVolume(Math.round(stateRef.current.volume * 100));
      if (stateRef.current.isMuted) {
        ytPlayerRef.current.mute();
      } else {
        ytPlayerRef.current.unMute();
      }
      stateRef.current.onTrackStart?.(track);
      return;
    }

    if (!window.YT?.Player) return;

    const playerDivId = 'rhythma-yt-player-inner';
    if (!document.getElementById(playerDivId)) {
      const inner = document.createElement('div');
      inner.id = playerDivId;
      container.appendChild(inner);
    }

    ytReadyRef.current = false;
    ytPlayerRef.current = new window.YT.Player(playerDivId, {
      height: 180,
      width: 240,
      videoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          ytReadyRef.current = true;
          ytPlayerRef.current?.setVolume(Math.round(stateRef.current.volume * 100));
          if (stateRef.current.isMuted) {
            ytPlayerRef.current?.mute();
          }
          ytPlayerRef.current?.playVideo();
          stateRef.current.onTrackStart?.(track);
        },
        onStateChange: (event) => {
          if (activeModeRef.current !== 'youtube') return;
          if (event.data === 1) {
            setIsPlaying(true);
            setIsBuffering(false);
            setPlaybackError(null);
            const dur = ytPlayerRef.current?.getDuration() || 0;
            if (dur > 0) setDuration(dur);
          } else if (event.data === 2) {
            setIsPlaying(false);
          } else if (event.data === 3) {
            setIsBuffering(true);
          } else if (event.data === 0) {
            if (stateRef.current.repeat === 'one') {
              ytPlayerRef.current?.seekTo(0, true);
              ytPlayerRef.current?.playVideo();
            } else {
              nextTrackRef.current();
            }
          }
        },
        onError: () => {
          if (activeModeRef.current !== 'youtube') return;
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError('YouTube embed restricted; skipping to next.');
          setTimeout(() => {
            if (stateRef.current.queue.length > 1) {
              nextTrackRef.current();
            }
          }, 900);
        },
      },
    });
  }, []);

  const startNativeAudio = useCallback(
    (track: Track, streamUrl: string) => {
      const audio = audioRef.current;
      if (!audio) return;
      activeModeRef.current = 'audio';
      userPausedRef.current = false;
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      ensureAudioGraph();
      audio.src = streamUrl;
      audio.load();
      setIsBuffering(true);
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          stateRef.current.onTrackStart?.(track);
        })
        .catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
        });
    },
    [ensureAudioGraph],
  );

  const playIndex = useCallback(
    (index: number, list?: Track[]) => {
      const targetQueue = list ?? stateRef.current.queue;
      if (index < 0 || index >= targetQueue.length) return;
      const track = targetQueue[index];
      const token = ++activePlayTokenRef.current;
      userPausedRef.current = false;
      setPlaybackError(null);
      setCurrentIndex(index);
      setCurrentTime(0);
      setDuration(track.durationSec || 180);

      const audio = audioRef.current;

      if (track.source === 'youtube' || track.streamUrl.startsWith('youtube:')) {
        // For short/standard YouTube songs (not long podcasts), try resolving the exact native studio audio
        // stream so playback keeps running uninterrupted when the phone screen turns off!
        if (track.durationSec > 0 && track.durationSec <= 600 && track.genre !== 'Podcast') {
          const cached = resolvedAudioCacheRef.current.get(track.id);
          if (cached) {
            startNativeAudio(track, cached.streamUrl);
            return;
          }
          if (cached === undefined) {
            setIsBuffering(true);
            const params = new URLSearchParams({
              title: track.title,
              artist: track.artist,
              duration: String(track.durationSec || 0),
            });
            fetch(`/api/music/resolve-audio?${params.toString()}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((data: {track?: Track | null} | null) => {
                if (activePlayTokenRef.current !== token) return;
                const matched = data?.track || null;
                resolvedAudioCacheRef.current.set(track.id, matched);
                if (matched?.streamUrl) {
                  startNativeAudio(track, matched.streamUrl);
                } else {
                  activeModeRef.current = 'youtube';
                  if (audio && !audio.paused) audio.pause();
                  startYouTubeTrack(track);
                }
              })
              .catch(() => {
                if (activePlayTokenRef.current !== token) return;
                activeModeRef.current = 'youtube';
                if (audio && !audio.paused) audio.pause();
                startYouTubeTrack(track);
              });
            return;
          }
        }

        activeModeRef.current = 'youtube';
        if (audio && !audio.paused) {
          audio.pause();
        }
        startYouTubeTrack(track);
        return;
      }

      startNativeAudio(track, track.streamUrl);
    },
    [startYouTubeTrack, startNativeAudio],
  );

  const nextTrack = useCallback(() => {
    const {queue: q, currentIndex: idx, shuffle: isShuffle, repeat: rep} = stateRef.current;
    if (q.length === 0) return;

    if (isShuffle && q.length > 1) {
      let randIdx = Math.floor(Math.random() * q.length);
      if (randIdx === idx) randIdx = (idx + 1) % q.length;
      playIndex(randIdx);
      return;
    }

    if (idx + 1 < q.length) {
      playIndex(idx + 1);
    } else if (rep === 'all') {
      playIndex(0);
    } else {
      setIsPlaying(false);
    }
  }, [playIndex]);

  nextTrackRef.current = nextTrack;

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (newQueue && newQueue.length > 0) {
        setRadioState(null);
        setQueue(newQueue);
        const idx = newQueue.findIndex((t) => t.id === track.id);
        playIndex(idx >= 0 ? idx : 0, newQueue);
      } else {
        const existingIdx = stateRef.current.queue.findIndex((t) => t.id === track.id);
        if (existingIdx >= 0) {
          if (existingIdx === stateRef.current.currentIndex) {
            if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
              if (isPlaying) {
                ytPlayerRef.current.pauseVideo();
                setIsPlaying(false);
              } else {
                ytPlayerRef.current.playVideo();
                setIsPlaying(true);
              }
              return;
            }
            if (audioRef.current) {
              if (audioRef.current.paused) {
                audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
              } else {
                audioRef.current.pause();
                setIsPlaying(false);
              }
            }
            return;
          }
          playIndex(existingIdx);
        } else {
          const nextQueue = [track, ...stateRef.current.queue];
          setQueue(nextQueue);
          playIndex(0, nextQueue);
        }
      }
    },
    [playIndex, isPlaying],
  );

  const playExplicit = useCallback(() => {
    if (!currentTrack) return;
    userPausedRef.current = false;
    if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.playVideo();
      setIsPlaying(true);
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    ensureAudioGraph();
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setPlaybackError(null);
      })
      .catch(() => {
        setPlaybackError('Tap play again to start audio playback.');
      });
  }, [currentTrack, ensureAudioGraph]);

  const pauseExplicit = useCallback(() => {
    userPausedRef.current = true;
    if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.pauseVideo();
      setIsPlaying(false);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      if (isPlaying) pauseExplicit();
      else playExplicit();
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) playExplicit();
    else pauseExplicit();
  }, [currentTrack, isPlaying, playExplicit, pauseExplicit]);

  const prevTrack = useCallback(() => {
    if (currentTime > 3) {
      if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.seekTo(0, true);
        setCurrentTime(0);
        return;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        setCurrentTime(0);
        return;
      }
    }
    const {queue: q, currentIndex: idx} = stateRef.current;
    if (q.length === 0) return;
    const prevIdx = idx - 1 >= 0 ? idx - 1 : q.length - 1;
    playIndex(prevIdx);
  }, [playIndex, currentTime]);

  prevTrackRef.current = prevTrack;

  const seek = useCallback((seconds: number) => {
    if (activeModeRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.seekTo(seconds, true);
      setCurrentTime(seconds);
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  seekRef.current = seek;

  const setVolume = useCallback((val: number) => {
    const clamped = Math.min(1, Math.max(0, val));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.setVolume(Math.round(clamped * 100));
      if (clamped === 0) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
    try {
      localStorage.setItem('rhythma_volume', String(clamped));
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      if (ytPlayerRef.current && ytReadyRef.current) {
        if (next) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      }
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      if (prev.some((t) => t.id === track.id)) return prev;
      return [...prev, track];
    });
  }, []);

  const removeFromQueue = useCallback((trackId: string) => {
    setQueue((prev) => {
      const idx = prev.findIndex((t) => t.id === trackId);
      if (idx === -1) return prev;
      const next = prev.filter((t) => t.id !== trackId);
      if (idx < stateRef.current.currentIndex) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      } else if (idx === stateRef.current.currentIndex) {
        setCurrentIndex(next.length > 0 ? Math.min(idx, next.length - 1) : -1);
      }
      return next;
    });
  }, []);

  // Poll YouTube time progress when playing YouTube track
  useEffect(() => {
    if (!isPlaying || activeModeRef.current !== 'youtube') return;
    const timer = setInterval(() => {
      if (ytPlayerRef.current && ytReadyRef.current) {
        const t = ytPlayerRef.current.getCurrentTime();
        if (Number.isFinite(t)) setCurrentTime(t);
      }
    }, 450);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack]);

  useEffect(() => {
    // Mount the <audio> element directly inside document.body so Android Chrome / APK WebView
    // keeps the media session alive when the screen turns off instead of killing a detached element.
    const audio = document.createElement('audio');
    audio.id = 'rhythm-bg-audio';
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.setAttribute('x-webkit-airplay', 'allow');
    audio.style.position = 'fixed';
    audio.style.width = '1px';
    audio.style.height = '1px';
    audio.style.left = '-9999px';
    audio.style.top = '-9999px';
    audio.style.opacity = '0';
    audio.style.pointerEvents = 'none';
    audio.volume = stateRef.current.volume;
    audio.muted = stateRef.current.isMuted;
    document.body.appendChild(audio);
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      if (activeModeRef.current === 'audio') {
        const cur = audio.currentTime || 0;
        setCurrentTime(cur);
        if (
          typeof navigator !== 'undefined' &&
          'mediaSession' in navigator &&
          typeof navigator.mediaSession.setPositionState === 'function' &&
          Number.isFinite(audio.duration) &&
          audio.duration > 0
        ) {
          try {
            navigator.mediaSession.setPositionState({
              duration: audio.duration,
              playbackRate: audio.playbackRate || 1,
              position: Math.min(cur, audio.duration),
            });
          } catch {
            // ignore transient out-of-range states
          }
        }
      }
    };
    const handleLoadedMetadata = () => {
      if (activeModeRef.current === 'audio' && Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handlePlaying = () => {
      if (activeModeRef.current === 'audio') {
        setIsBuffering(false);
        setIsPlaying(true);
      }
    };
    const handleWaiting = () => {
      if (activeModeRef.current === 'audio') setIsBuffering(true);
    };
    const handlePause = () => {
      if (activeModeRef.current === 'audio') {
        setIsPlaying(false);
      }
    };
    const handleEnded = () => {
      if (activeModeRef.current !== 'audio') return;
      if (stateRef.current.repeat === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      nextTrack();
    };
    const handleError = () => {
      if (activeModeRef.current !== 'audio') return;
      setIsBuffering(false);
      setIsPlaying(false);
      setPlaybackError('Track stream unavailable; skipping to next.');
      setTimeout(() => {
        if (stateRef.current.queue.length > 1) {
          nextTrack();
        }
      }, 900);
    };

    // Keep audio & AudioContext alive across screen-off / tab-background transitions
    const handleVisibilityChange = () => {
      if (activeModeRef.current !== 'audio' || userPausedRef.current) return;
      if (dspRef.current && dspRef.current.ctx.state === 'suspended') {
        dspRef.current.ctx.resume().catch(() => {});
      }
      if (audio.src && audio.paused && !audio.ended) {
        audio.play().catch(() => {});
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (audio.parentNode) {
        audio.parentNode.removeChild(audio);
      }
    };
  }, [nextTrack]);

  // Keep OS Media Session playback state strictly in sync
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // Sync lock-screen Media Session metadata & explicit transport controls
  useEffect(() => {
    if (!currentTrack || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const art = currentTrack.artwork
      ? [
          {src: currentTrack.artwork, sizes: '96x96', type: 'image/jpeg'},
          {src: currentTrack.artwork, sizes: '128x128', type: 'image/jpeg'},
          {src: currentTrack.artwork, sizes: '192x192', type: 'image/jpeg'},
          {src: currentTrack.artwork, sizes: '256x256', type: 'image/jpeg'},
          {src: currentTrack.artwork, sizes: '512x512', type: 'image/jpeg'},
        ]
      : [];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || 'Rhythm',
      artwork: art,
    });

    const safeSet = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // unsupported action on older WebViews
      }
    };

    safeSet('play', () => playExplicit());
    safeSet('pause', () => pauseExplicit());
    safeSet('stop', () => pauseExplicit());
    safeSet('nexttrack', () => nextTrackRef.current());
    safeSet('previoustrack', () => prevTrackRef.current());
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seekRef.current(details.seekTime);
      }
    });
    safeSet('seekbackward', (details) => {
      const offset = details.seekOffset || 10;
      const cur = audioRef.current?.currentTime || 0;
      seekRef.current(Math.max(0, cur - offset));
    });
    safeSet('seekforward', (details) => {
      const offset = details.seekOffset || 10;
      const cur = audioRef.current?.currentTime || 0;
      seekRef.current(cur + offset);
    });
  }, [currentTrack, playExplicit, pauseExplicit]);

  const startRadio = useCallback(
    (seedTrack: Track, relatedTracks: Track[], title: string, moodLabel: string) => {
      const seen = new Set<string>([seedTrack.id]);
      const cleaned = relatedTracks.filter((t) => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      });
      const radioQueue = [seedTrack, ...cleaned];
      setRadioState({seedTrack, title, moodLabel});
      setRepeat('all');
      setShuffle(false);
      setQueue(radioQueue);

      const isAlreadySamePlaying =
        stateRef.current.queue[stateRef.current.currentIndex]?.id === seedTrack.id;
      if (isAlreadySamePlaying) {
        setCurrentIndex(0);
      } else {
        playIndex(0, radioQueue);
      }
    },
    [playIndex],
  );

  const stopRadio = useCallback(() => {
    setRadioState(null);
  }, []);

  // Automatically fetch more mood-matched songs when nearing the end of a Radio queue
  useEffect(() => {
    if (!radioState || radioFetchingRef.current) return;
    if (queue.length === 0 || currentIndex < 0) return;
    const remaining = queue.length - 1 - currentIndex;
    if (remaining > 2) return;

    radioFetchingRef.current = true;
    const seed = radioState.seedTrack;
    const exclude = queue.map((t) => t.id).slice(-40).join(',');
    const params = new URLSearchParams({
      id: seed.id,
      artist: seed.artist,
      title: seed.title,
      album: seed.album,
      genre: seed.genre,
      releaseYear: seed.releaseYear || '',
      exclude,
    });

    fetch(`/api/music/radio?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {tracks?: Track[]} | null) => {
        if (!data?.tracks?.length) return;
        setQueue((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const fresh = data.tracks!.filter((t) => !existingIds.has(t.id));
          if (fresh.length === 0) return prev;
          return [...prev, ...fresh];
        });
      })
      .catch(() => {
        // Keep looping existing queue smoothly if network fetch fails
      })
      .finally(() => {
        radioFetchingRef.current = false;
      });
  }, [radioState, currentIndex, queue]);

  return {
    queue,
    currentTrack,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    radioState,
    playbackError,
    playTrack,
    startRadio,
    stopRadio,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    setShuffle,
    cycleRepeat,
    addToQueue,
    removeFromQueue,
  };
}
