import {useCallback, useRef, useState} from 'react';
import type {Track} from '../types/music';

interface UseTrackDownloaderOptions {
  permissionStatus: 'unset' | 'granted' | 'denied';
  downloadFolderName: string | null;
  onUpdatePermission: (status: 'unset' | 'granted' | 'denied', folderName?: string | null) => void;
  onToast: (msg: string) => void;
}

interface DirectoryHandleLike {
  name: string;
  getFileHandle: (
    name: string,
    opts?: {create?: boolean},
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
  queryPermission?: (opts: {mode: string}) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: {mode: string}) => Promise<'granted' | 'denied' | 'prompt'>;
}

function getDownloadUrl(track: Track): string | null {
  if (track.source !== 'saavn') return null;
  try {
    const url = new URL(track.streamUrl, window.location.origin);
    const enc = url.searchParams.get('enc');
    if (!enc) return null;
    const params = new URLSearchParams({
      enc,
      title: track.title,
      artist: track.artist,
    });
    return `/api/music/saavn-download?${params.toString()}`;
  } catch {
    return null;
  }
}

function makeSafeFilename(track: Track): string {
  const base = `${track.artist} - ${track.title}`
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
  return `${base || 'rhythm-track'}.m4a`;
}

export function useTrackDownloader({
  permissionStatus,
  downloadFolderName,
  onUpdatePermission,
  onToast,
}: UseTrackDownloaderOptions) {
  const dirHandleRef = useRef<DirectoryHandleLike | null>(null);
  const pendingTracksRef = useRef<Track[] | null>(null);

  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());

  const supportsDirectoryPicker =
    typeof window !== 'undefined' &&
    typeof (window as unknown as {showDirectoryPicker?: unknown}).showDirectoryPicker === 'function';

  const triggerBrowserDownload = useCallback((downloadUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const executeDownload = useCallback(
    async (track: Track): Promise<boolean> => {
      const downloadUrl = getDownloadUrl(track);
      if (!downloadUrl) {
        onToast('Direct file download is available for full studio songs');
        return false;
      }

      const fileName = makeSafeFilename(track);
      setDownloadingIds((prev) => new Set(prev).add(track.id));

      try {
        const dir = dirHandleRef.current;
        if (dir) {
          let perm = 'granted';
          if (dir.queryPermission) {
            perm = await dir.queryPermission({mode: 'readwrite'});
          }
          if (perm !== 'granted' && dir.requestPermission) {
            perm = await dir.requestPermission({mode: 'readwrite'});
          }
          if (perm === 'granted') {
            const res = await fetch(downloadUrl);
            if (!res.ok) throw new Error('Download failed');
            const blob = await res.blob();
            const fileHandle = await dir.getFileHandle(fileName, {create: true});
            const writable = await fileHandle.createWritable();
            await writable.write(blob);
            await writable.close();
            setDownloadedIds((prev) => new Set(prev).add(track.id));
            onToast(`Saved "${track.title}" to ${dir.name}`);
            return true;
          }
        }

        // Standard direct one-click download to device Downloads folder
        triggerBrowserDownload(downloadUrl, fileName);
        setDownloadedIds((prev) => new Set(prev).add(track.id));
        onToast(`Downloading "${track.title}"`);
        return true;
      } catch {
        // Fallback to direct anchor download if folder write fails
        try {
          triggerBrowserDownload(downloadUrl, fileName);
          setDownloadedIds((prev) => new Set(prev).add(track.id));
          onToast(`Downloading "${track.title}"`);
          return true;
        } catch {
          onToast(`Could not download "${track.title}"`);
          return false;
        }
      } finally {
        setDownloadingIds((prev) => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
        });
      }
    },
    [onToast, triggerBrowserDownload],
  );

  const runBatchDownload = useCallback(
    async (tracks: Track[]) => {
      const eligible = tracks.filter((t) => t.source === 'saavn');
      if (eligible.length === 0) {
        onToast('No direct-download studio songs in this list');
        return;
      }
      onToast(`Starting download for ${eligible.length} songs...`);
      for (let i = 0; i < eligible.length; i++) {
        await executeDownload(eligible[i]);
        if (i < eligible.length - 1) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    },
    [executeDownload, onToast],
  );

  const requestDownload = useCallback(
    (track: Track) => {
      if (track.source !== 'saavn') {
        onToast('Direct .m4a download works for full studio songs');
        return;
      }
      if (permissionStatus !== 'granted') {
        pendingTracksRef.current = [track];
        setPermissionModalOpen(true);
        return;
      }
      void executeDownload(track);
    },
    [permissionStatus, executeDownload, onToast],
  );

  const requestBatchDownload = useCallback(
    (tracks: Track[]) => {
      const eligible = tracks.filter((t) => t.source === 'saavn');
      if (eligible.length === 0) {
        onToast('No direct-download studio songs in this list');
        return;
      }
      if (permissionStatus !== 'granted') {
        pendingTracksRef.current = eligible;
        setPermissionModalOpen(true);
        return;
      }
      void runBatchDownload(eligible);
    },
    [permissionStatus, runBatchDownload, onToast],
  );

  const chooseFolderAndAllow = useCallback(async () => {
    if (supportsDirectoryPicker) {
      try {
        const picker = (
          window as unknown as {
            showDirectoryPicker: (opts?: {mode?: string}) => Promise<DirectoryHandleLike>;
          }
        ).showDirectoryPicker;
        const handle = await picker({mode: 'readwrite'});
        dirHandleRef.current = handle;
        onUpdatePermission('granted', handle.name);
        setPermissionModalOpen(false);
        const pending = pendingTracksRef.current;
        pendingTracksRef.current = null;
        if (pending && pending.length > 0) {
          if (pending.length === 1) {
            void executeDownload(pending[0]);
          } else {
            void runBatchDownload(pending);
          }
        } else {
          onToast(`Files will save directly to "${handle.name}"`);
        }
        return;
      } catch (err) {
        // User cancelled or iframe blocked directory picker — fall back to direct browser download permission
        const name = (err as {name?: string})?.name;
        if (name === 'AbortError') {
          return;
        }
      }
    }

    onUpdatePermission('granted', 'Downloads');
    setPermissionModalOpen(false);
    const pending = pendingTracksRef.current;
    pendingTracksRef.current = null;
    if (pending && pending.length > 0) {
      if (pending.length === 1) {
        void executeDownload(pending[0]);
      } else {
        void runBatchDownload(pending);
      }
    } else {
      onToast('Direct downloads enabled');
    }
  }, [supportsDirectoryPicker, onUpdatePermission, executeDownload, runBatchDownload, onToast]);

  const allowBrowserDownloads = useCallback(() => {
    dirHandleRef.current = null;
    onUpdatePermission('granted', 'Downloads');
    setPermissionModalOpen(false);
    const pending = pendingTracksRef.current;
    pendingTracksRef.current = null;
    if (pending && pending.length > 0) {
      if (pending.length === 1) {
        void executeDownload(pending[0]);
      } else {
        void runBatchDownload(pending);
      }
    } else {
      onToast('File downloads allowed');
    }
  }, [onUpdatePermission, executeDownload, runBatchDownload, onToast]);

  const denyPermission = useCallback(() => {
    pendingTracksRef.current = null;
    onUpdatePermission('denied', null);
    setPermissionModalOpen(false);
    onToast('File download permission denied');
  }, [onUpdatePermission, onToast]);

  const openPermissionPrompt = useCallback(() => {
    pendingTracksRef.current = null;
    setPermissionModalOpen(true);
  }, []);

  return {
    permissionModalOpen,
    setPermissionModalOpen,
    supportsDirectoryPicker,
    downloadFolderName,
    downloadingIds,
    downloadedIds,
    requestDownload,
    requestBatchDownload,
    chooseFolderAndAllow,
    allowBrowserDownloads,
    denyPermission,
    openPermissionPrompt,
  };
}
