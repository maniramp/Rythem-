import {useCallback, useEffect, useState} from 'react';
import {Plus, Settings, X} from 'lucide-react';
import {AudioSettingsModal} from './components/AudioSettingsModal';
import {FilePermissionModal} from './components/FilePermissionModal';
import {HomeView} from './components/HomeView';
import {LibraryView} from './components/LibraryView';
import {MiniPlayerBar} from './components/MiniPlayerBar';
import {MobileNav} from './components/MobileNav';
import {NowPlayingModal} from './components/NowPlayingModal';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {PlaylistDetailView} from './components/PlaylistDetailView';
import {PlaylistPickerModal} from './components/PlaylistPickerModal';
import {SearchView} from './components/SearchView';
import {Sidebar} from './components/Sidebar';
import {SingerDetailView} from './components/SingerDetailView';
import {SingersView} from './components/SingersView';
import {TrackActionSheet} from './components/TrackActionSheet';
import {type OpenSheetOptions, TrackActionsProvider} from './context/TrackActionsContext';
import {useAudioPlayer} from './hooks/useAudioPlayer';
import {useAudioSettings} from './hooks/useAudioSettings';
import {useLibrary} from './hooks/useLibrary';
import {useTrackDownloader} from './hooks/useTrackDownloader';
import type {HomeFeedResponse, Track, ViewTab} from './types/music';

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('home');
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [homeFeed, setHomeFeed] = useState<HomeFeedResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [fullPlayerTab, setFullPlayerTab] = useState<'player' | 'lyrics' | 'queue'>('player');
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);
  const [sheetState, setSheetState] = useState<OpenSheetOptions | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [radioLoading, setRadioLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const library = useLibrary();
  const audioSettingsState = useAudioSettings();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const downloader = useTrackDownloader({
    permissionStatus: audioSettingsState.settings.filePermissionStatus,
    downloadFolderName: audioSettingsState.settings.downloadFolderName,
    onUpdatePermission: audioSettingsState.setFilePermission,
    onToast: showToast,
  });

  const player = useAudioPlayer({
    onTrackStart: library.recordRecent,
    audioSettings: audioSettingsState.settings,
  });

  const shareItem = useCallback(
    async (title: string, text: string) => {
      const url = window.location.href;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({title, text, url});
          return;
        } catch {
          // user cancelled or unavailable — fall back to copy
        }
      }
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(`${text} — ${url}`);
          showToast('Link copied to clipboard');
          return;
        } catch {
          // ignore
        }
      }
      showToast('Share ready');
    },
    [showToast],
  );

  const handleStopRadio = useCallback(() => {
    player.stopRadio();
    showToast('Song Radio OFF');
  }, [player, showToast]);

  const handleGoToRadio = useCallback(
    async (track: Track) => {
      if (radioLoading) return;
      setRadioLoading(true);
      showToast('Finding related songs...');
      try {
        const params = new URLSearchParams({
          id: track.id,
          artist: track.artist,
          title: track.title,
          album: track.album,
          genre: track.genre,
          releaseYear: track.releaseYear || '',
        });
        const res = await fetch(`/api/music/radio?${params.toString()}`);
        if (!res.ok) throw new Error('Radio failed');
        const data = (await res.json()) as {
          title?: string;
          moodLabel?: string;
          tracks?: Track[];
        };
        if (data.tracks && data.tracks.length > 0) {
          const title = data.title || 'Song Radio';
          const moodLabel = data.moodLabel || 'Similar Vibe';
          player.startRadio(track, data.tracks, title, moodLabel);
          showToast(`${title} ON · Playing related songs`);
        } else {
          showToast('Could not find matching songs right now');
        }
      } catch {
        showToast('Could not start radio right now');
      } finally {
        setRadioLoading(false);
      }
    },
    [player, radioLoading, showToast],
  );

  const handleToggleRadio = useCallback(
    (track?: Track | null) => {
      if (player.radioState) {
        handleStopRadio();
      } else {
        const seed = track || player.currentTrack;
        if (seed) {
          handleGoToRadio(seed);
        }
      }
    },
    [player.radioState, player.currentTrack, handleStopRadio, handleGoToRadio],
  );

  const loadHome = useCallback(async () => {
    setLoadingHome(true);
    setHomeError(null);
    try {
      const res = await fetch('/api/music/home');
      if (!res.ok) throw new Error('Server error');
      const data = (await res.json()) as HomeFeedResponse;
      setHomeFeed(data);
    } catch {
      setHomeError('Could not fetch live music charts.');
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  const handleNavigate = (tab: ViewTab, slug?: string) => {
    setActiveTab(tab);
    setActiveSlug(slug || null);
  };

  const handleOpenPlaylist = (slug: string) => {
    setActiveTab('playlist');
    setActiveSlug(slug);
  };

  const handleOpenSinger = (slugOrName: string) => {
    setActiveTab('singer');
    setActiveSlug(slugOrName);
  };

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistTitle.trim()) return;
    const created = library.createPlaylist(newPlaylistTitle, '');
    setNewPlaylistTitle('');
    setCreateModalOpen(false);
    if (created) {
      handleOpenPlaylist(`user:${created.id}`);
      showToast(`Created playlist "${created.name}"`);
    }
  };

  const trackActionsValue = {
    openActionSheet: (opts: OpenSheetOptions) => setSheetState(opts),
    downloadTrack: downloader.requestDownload,
    downloadBatch: downloader.requestBatchDownload,
    shareItem,
    isDownloading: (id: string) => downloader.downloadingIds.has(id),
    isDownloaded: (id: string) => downloader.downloadedIds.has(id),
  };

  return (
    <TrackActionsProvider value={trackActionsValue}>
    <div className="flex h-dvh flex-col bg-[#0B0B14] text-zinc-100 overflow-hidden">
      <OfflineIndicator />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          activeSlug={activeSlug}
          likedCount={library.likedTracks.length}
          playlists={library.playlists}
          onNavigate={handleNavigate}
          onCreatePlaylist={() => setCreateModalOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="relative flex-1 overflow-y-auto bg-gradient-to-b from-[#171638] via-[#0E0F20] to-[#0B0B14]">
          {/* Subtle Resso ambient color wash at top */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-br from-[#FF2E5B]/12 via-[#4F46E5]/10 to-transparent" />

          {/* Clean 3-Zone Header Bar */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8 py-3.5 bg-[#0D0F24]/70 backdrop-blur-xl border-b border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="lg:hidden flex items-center gap-2 font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#FF2E5B] to-[#C026D3]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" fill="white" />
                </svg>
              </span>
              <span>Rhythm</span>
            </button>

            <nav
              aria-label="Quick collections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
            >
              <button
                type="button"
                onClick={() => handleOpenPlaylist('60s-classics')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                60s Classics
              </button>
              <button
                type="button"
                onClick={() => handleOpenPlaylist('90s-evergreen')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                90s Hits
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('singers')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Artists
              </button>
              <button
                type="button"
                onClick={() => handleOpenPlaylist('india-top')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Charts
              </button>
            </nav>

            <div className="flex items-center gap-2 shrink-0 ml-auto lg:ml-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Audio Settings and Equalizer"
                title="Settings & Equalizer"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] border border-white/[0.10] text-slate-200 hover:bg-white/15 hover:text-[#FF6B8A] transition-colors"
              >
                <Settings size={17} />
              </button>
              <PWAInstallButton compact />
            </div>
          </header>

          <div
            className={`relative z-10 px-4 sm:px-8 py-6 max-w-7xl mx-auto ${
              player.currentTrack ? 'pb-36 lg:pb-10' : 'pb-24 lg:pb-10'
            }`}
          >
            {activeTab === 'home' && (
              <HomeView
                feed={homeFeed}
                loading={loadingHome}
                error={homeError}
                currentTrack={player.currentTrack}
                isPlaying={player.isPlaying}
                isLiked={library.isLiked}
                onRetry={loadHome}
                onPlayTrack={player.playTrack}
                onOpenPlaylist={handleOpenPlaylist}
                onOpenSinger={handleOpenSinger}
                onOpenAllSingers={() => handleNavigate('singers')}
                onToggleLike={(t) => {
                  library.toggleLike(t);
                  showToast(library.isLiked(t.id) ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
                }}
                onAddToPlaylist={(t) => setPickerTrack(t)}
                onAddToQueue={(t) => {
                  player.addToQueue(t);
                  showToast(`Added "${t.title}" to queue`);
                }}
                onNext={player.nextTrack}
                onOpenFullPlayer={(tab = 'player') => {
                  setFullPlayerTab(tab);
                  setFullPlayerOpen(true);
                }}
              />
            )}

            {activeTab === 'search' && (
              <SearchView
                currentTrack={player.currentTrack}
                isPlaying={player.isPlaying}
                isLiked={library.isLiked}
                onPlayTrack={player.playTrack}
                onToggleLike={(t) => {
                  library.toggleLike(t);
                  showToast(library.isLiked(t.id) ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
                }}
                onAddToPlaylist={(t) => setPickerTrack(t)}
                onAddToQueue={(t) => {
                  player.addToQueue(t);
                  showToast(`Added "${t.title}" to queue`);
                }}
                onOpenPlaylist={handleOpenPlaylist}
              />
            )}

            {activeTab === 'singers' && (
              <SingersView
                singers={homeFeed?.singers || []}
                onSelectSinger={handleOpenSinger}
              />
            )}

            {activeTab === 'singer' && activeSlug && (
              <SingerDetailView
                singerSlug={activeSlug}
                currentTrack={player.currentTrack}
                isPlaying={player.isPlaying}
                isLiked={library.isLiked}
                onBack={() => handleNavigate('singers')}
                onPlayTrack={player.playTrack}
                onToggleLike={(t) => {
                  library.toggleLike(t);
                  showToast(library.isLiked(t.id) ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
                }}
                onAddToPlaylist={(t) => setPickerTrack(t)}
                onAddToQueue={(t) => {
                  player.addToQueue(t);
                  showToast(`Added "${t.title}" to queue`);
                }}
              />
            )}

            {activeTab === 'library' && (
              <LibraryView
                likedTracks={library.likedTracks}
                recentTracks={library.recentTracks}
                playlists={library.playlists}
                currentTrack={player.currentTrack}
                isPlaying={player.isPlaying}
                isLiked={library.isLiked}
                onPlayTrack={player.playTrack}
                onToggleLike={library.toggleLike}
                onAddToPlaylist={(t) => setPickerTrack(t)}
                onAddToQueue={(t) => {
                  player.addToQueue(t);
                  showToast(`Added "${t.title}" to queue`);
                }}
                onOpenPlaylist={handleOpenPlaylist}
                onCreatePlaylist={(name, desc) => {
                  const created = library.createPlaylist(name, desc);
                  if (created) showToast(`Created playlist "${created.name}"`);
                }}
              />
            )}

            {activeTab === 'playlist' && activeSlug && (
              <PlaylistDetailView
                slug={activeSlug}
                userPlaylists={library.playlists}
                currentTrack={player.currentTrack}
                isPlaying={player.isPlaying}
                isLiked={library.isLiked}
                onBack={() => handleNavigate('home')}
                onPlayTrack={player.playTrack}
                onToggleLike={(t) => {
                  library.toggleLike(t);
                  showToast(library.isLiked(t.id) ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
                }}
                onAddToPlaylist={(t) => setPickerTrack(t)}
                onAddToQueue={(t) => {
                  player.addToQueue(t);
                  showToast(`Added "${t.title}" to queue`);
                }}
                onRemoveFromUserPlaylist={library.removeTrackFromPlaylist}
                onDeleteUserPlaylist={(id) => {
                  library.deletePlaylist(id);
                  showToast('Playlist deleted');
                }}
              />
            )}
          </div>
        </main>
      </div>

      <MiniPlayerBar
        track={player.currentTrack}
        isPlaying={player.isPlaying}
        isBuffering={player.isBuffering}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        shuffle={player.shuffle}
        repeat={player.repeat}
        isRadioActive={Boolean(player.radioState)}
        isLiked={player.currentTrack ? library.isLiked(player.currentTrack.id) : false}
        playbackError={player.playbackError}
        onTogglePlay={player.togglePlayPause}
        onNext={player.nextTrack}
        onPrev={player.prevTrack}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onToggleShuffle={() => player.setShuffle((s) => !s)}
        onCycleRepeat={player.cycleRepeat}
        onToggleRadio={() => handleToggleRadio(player.currentTrack)}
        onToggleLike={() => player.currentTrack && library.toggleLike(player.currentTrack)}
        onOpenFullPlayer={(tab = 'player') => {
          setFullPlayerTab(tab);
          setFullPlayerOpen(true);
        }}
      />

      <MobileNav activeTab={activeTab} onNavigate={handleNavigate} />

      <NowPlayingModal
        isOpen={fullPlayerOpen}
        initialView={fullPlayerTab}
        track={player.currentTrack}
        queue={player.queue}
        currentIndex={player.currentIndex}
        isPlaying={player.isPlaying}
        currentTime={player.currentTime}
        duration={player.duration}
        shuffle={player.shuffle}
        repeat={player.repeat}
        radioState={player.radioState}
        radioLoading={radioLoading}
        isLiked={player.currentTrack ? library.isLiked(player.currentTrack.id) : false}
        onClose={() => setFullPlayerOpen(false)}
        onTogglePlay={player.togglePlayPause}
        onNext={player.nextTrack}
        onPrev={player.prevTrack}
        onSeek={player.seek}
        onToggleShuffle={() => player.setShuffle((s) => !s)}
        onCycleRepeat={player.cycleRepeat}
        onToggleLike={() => player.currentTrack && library.toggleLike(player.currentTrack)}
        onAddToPlaylist={(t) => setPickerTrack(t)}
        onPlayQueueTrack={(t) => player.playTrack(t)}
        onRemoveFromQueue={player.removeFromQueue}
        onToggleRadio={handleToggleRadio}
        onStopRadio={handleStopRadio}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <PlaylistPickerModal
        track={pickerTrack}
        playlists={library.playlists}
        onClose={() => setPickerTrack(null)}
        onSelectPlaylist={(plId, t) => {
          library.addTrackToPlaylist(plId, t);
          showToast(`Added "${t.title}" to playlist`);
        }}
        onCreatePlaylist={(name, desc, initialTrack) => {
          const created = library.createPlaylist(name, desc, initialTrack);
          if (created) showToast(`Created "${created.name}"`);
        }}
      />

      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#16162A] border border-white/10 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Create Playlist
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreatePlaylistSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                autoFocus
                value={newPlaylistTitle}
                onChange={(e) => setNewPlaylistTitle(e.target.value)}
                placeholder="Playlist name (e.g. Road Trip)"
                className="w-full h-11 rounded-xl bg-black/40 border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#FF2E5B]"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 h-11 rounded-full bg-[#FF2E5B] text-sm font-semibold text-white hover:bg-[#ff456e]"
              >
                <Plus size={16} />
                <span>Create Playlist</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <TrackActionSheet
        track={sheetState?.track || null}
        collectionTitle={sheetState?.collectionTitle}
        collectionTracks={sheetState?.collectionTracks}
        isLiked={sheetState?.track ? library.isLiked(sheetState.track.id) : false}
        isDownloading={sheetState?.track ? downloader.downloadingIds.has(sheetState.track.id) : false}
        isDownloaded={sheetState?.track ? downloader.downloadedIds.has(sheetState.track.id) : false}
        isRadioActive={Boolean(
          player.radioState &&
            sheetState?.track &&
            player.radioState.seedTrack.id === sheetState.track.id,
        )}
        radioLoading={radioLoading}
        onClose={() => setSheetState(null)}
        onShare={(t) => shareItem(t.title, `${t.title} by ${t.artist} on Rhythm`)}
        onToggleLike={(t) => {
          const alreadyLiked = library.isLiked(t.id);
          library.toggleLike(t);
          showToast(alreadyLiked ? 'Removed from Your Library' : 'Added to Your Library');
        }}
        onDownload={downloader.requestDownload}
        onDownloadCollection={downloader.requestBatchDownload}
        onGoToArtist={(t) => {
          const primary = t.artist.split(',')[0]?.trim() || t.artist;
          const match = homeFeed?.singers?.find(
            (s) => s.name.toLowerCase() === primary.toLowerCase(),
          );
          handleOpenSinger(match ? match.slug : primary);
        }}
        onAddToQueue={(t) => {
          player.addToQueue(t);
          showToast(`Added "${t.title}" to queue`);
        }}
        onGoToRadio={handleGoToRadio}
        onStopRadio={handleStopRadio}
        onAddToPlaylist={(t) => setPickerTrack(t)}
        onRemoveFromPlaylist={sheetState?.onRemoveFromPlaylist}
        onToast={showToast}
      />

      <AudioSettingsModal
        isOpen={settingsOpen}
        settings={audioSettingsState.settings}
        onClose={() => setSettingsOpen(false)}
        onToggleEq={audioSettingsState.setEqEnabled}
        onSelectPreset={audioSettingsState.applyPreset}
        onChangeBand={audioSettingsState.setBand}
        onToggleDolby={audioSettingsState.setDolbySpatial}
        onToggleHiRes={audioSettingsState.setHiResEnhancer}
        onChangeBass={audioSettingsState.setBassBoost}
        onResetEq={audioSettingsState.resetEqualizer}
        onRequestFilePermission={downloader.openPermissionPrompt}
      />

      <FilePermissionModal
        isOpen={downloader.permissionModalOpen}
        supportsDirectoryPicker={downloader.supportsDirectoryPicker}
        onChooseFolder={downloader.chooseFolderAndAllow}
        onAllowDownloads={downloader.allowBrowserDownloads}
        onDeny={downloader.denyPermission}
        onClose={() => downloader.setPermissionModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-32 lg:bottom-24 left-1/2 -translate-x-1/2 z-[80] rounded-full bg-[#FF2E5B] px-5 py-2 text-xs font-semibold text-white shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
    </TrackActionsProvider>
  );
}
