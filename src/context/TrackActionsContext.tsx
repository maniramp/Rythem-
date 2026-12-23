import React, {createContext, useContext} from 'react';
import type {Track} from '../types/music';

export interface OpenSheetOptions {
  track: Track;
  collectionTitle?: string;
  collectionTracks?: Track[];
  onRemoveFromPlaylist?: () => void;
}

interface TrackActionsContextValue {
  openActionSheet: (opts: OpenSheetOptions) => void;
  downloadTrack: (track: Track) => void;
  downloadBatch: (tracks: Track[]) => void;
  shareItem: (title: string, text: string) => void;
  isDownloading: (trackId: string) => boolean;
  isDownloaded: (trackId: string) => boolean;
}

const noop = () => {};

const TrackActionsContext = createContext<TrackActionsContextValue>({
  openActionSheet: noop,
  downloadTrack: noop,
  downloadBatch: noop,
  shareItem: noop,
  isDownloading: () => false,
  isDownloaded: () => false,
});

export const TrackActionsProvider: React.FC<{
  value: TrackActionsContextValue;
  children: React.ReactNode;
}> = ({value, children}) => (
  <TrackActionsContext.Provider value={value}>{children}</TrackActionsContext.Provider>
);

export function useTrackActions() {
  return useContext(TrackActionsContext);
}
