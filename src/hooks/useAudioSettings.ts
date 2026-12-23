import {useCallback, useEffect, useState} from 'react';
import type {AudioSettings, EqPresetId} from '../types/music';

const STORAGE_KEY = 'rhythm_audio_settings_v1';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export interface EqPresetDefinition {
  id: EqPresetId;
  label: string;
  description: string;
  bands: [number, number, number, number, number];
  dolbySpatial?: boolean;
  hiResEnhancer?: boolean;
  bassBoost?: number;
}

export const EQ_PRESETS: EqPresetDefinition[] = [
  {
    id: 'flat',
    label: 'Flat',
    description: 'Studio balanced sound',
    bands: [0, 0, 0, 0, 0],
    dolbySpatial: false,
    hiResEnhancer: false,
    bassBoost: 0,
  },
  {
    id: 'dolby',
    label: 'Dolby Sound',
    description: 'Spatial 3D surround & rich depth',
    bands: [4, 2, 0.5, 3, 5],
    dolbySpatial: true,
    hiResEnhancer: true,
    bassBoost: 4,
  },
  {
    id: 'hires',
    label: 'Hi-Res Audio',
    description: 'Crystal clarity & airy studio highs',
    bands: [2, 0, 1.5, 4, 6],
    dolbySpatial: false,
    hiResEnhancer: true,
    bassBoost: 2,
  },
  {
    id: 'bass',
    label: 'Bass Boost',
    description: 'Deep punchy low-end',
    bands: [7, 4, 0, 1, 2],
    dolbySpatial: false,
    hiResEnhancer: false,
    bassBoost: 8,
  },
  {
    id: 'vocal',
    label: 'Vocal Clarity',
    description: 'Clean forward singing voices',
    bands: [-2, 1, 4, 3, 1],
    dolbySpatial: false,
    hiResEnhancer: true,
    bassBoost: 0,
  },
  {
    id: 'rock',
    label: 'Rock',
    description: 'Strong guitars & drums',
    bands: [5, 2, -1, 3, 4],
    dolbySpatial: false,
    hiResEnhancer: false,
    bassBoost: 4,
  },
  {
    id: 'pop',
    label: 'Pop',
    description: 'Bright energetic mix',
    bands: [2, 1, 3, 2, 3],
    dolbySpatial: true,
    hiResEnhancer: false,
    bassBoost: 2,
  },
  {
    id: 'classical',
    label: 'Classical',
    description: 'Wide orchestral detail',
    bands: [2, 0, 1, 2, 4],
    dolbySpatial: true,
    hiResEnhancer: true,
    bassBoost: 0,
  },
];

const DEFAULT_SETTINGS: AudioSettings = {
  eqEnabled: true,
  preset: 'dolby',
  bands: [4, 2, 0.5, 3, 5],
  dolbySpatial: true,
  hiResEnhancer: true,
  bassBoost: 4,
  filePermissionStatus: 'unset',
  downloadFolderName: null,
};

function loadInitialSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      bands:
        Array.isArray(parsed.bands) && parsed.bands.length === 5
          ? (parsed.bands.map((v) => Math.max(-12, Math.min(12, Number(v) || 0))) as [
              number,
              number,
              number,
              number,
              number,
            ])
          : DEFAULT_SETTINGS.bands,
      bassBoost: Math.max(0, Math.min(10, Number(parsed.bassBoost ?? DEFAULT_SETTINGS.bassBoost))),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useAudioSettings() {
  const [settings, setSettings] = useState<AudioSettings>(loadInitialSettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  const setEqEnabled = useCallback((eqEnabled: boolean) => {
    setSettings((prev) => ({...prev, eqEnabled}));
  }, []);

  const applyPreset = useCallback((presetId: EqPresetId) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSettings((prev) => ({
      ...prev,
      eqEnabled: true,
      preset: found.id,
      bands: [...found.bands] as [number, number, number, number, number],
      dolbySpatial: found.dolbySpatial ?? prev.dolbySpatial,
      hiResEnhancer: found.hiResEnhancer ?? prev.hiResEnhancer,
      bassBoost: found.bassBoost ?? prev.bassBoost,
    }));
  }, []);

  const setBand = useCallback((index: number, value: number) => {
    const clamped = Math.max(-12, Math.min(12, value));
    setSettings((prev) => {
      const nextBands = [...prev.bands] as [number, number, number, number, number];
      nextBands[index] = clamped;
      return {...prev, eqEnabled: true, preset: 'custom', bands: nextBands};
    });
  }, []);

  const setDolbySpatial = useCallback((dolbySpatial: boolean) => {
    setSettings((prev) => ({...prev, eqEnabled: true, dolbySpatial}));
  }, []);

  const setHiResEnhancer = useCallback((hiResEnhancer: boolean) => {
    setSettings((prev) => ({...prev, eqEnabled: true, hiResEnhancer}));
  }, []);

  const setBassBoost = useCallback((bassBoost: number) => {
    setSettings((prev) => ({
      ...prev,
      eqEnabled: true,
      bassBoost: Math.max(0, Math.min(10, bassBoost)),
    }));
  }, []);

  const setFilePermission = useCallback(
    (status: 'unset' | 'granted' | 'denied', folderName: string | null = null) => {
      setSettings((prev) => ({
        ...prev,
        filePermissionStatus: status,
        downloadFolderName: folderName !== undefined ? folderName : prev.downloadFolderName,
      }));
    },
    [],
  );

  const resetEqualizer = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      eqEnabled: true,
      preset: 'flat',
      bands: [0, 0, 0, 0, 0],
      dolbySpatial: false,
      hiResEnhancer: false,
      bassBoost: 0,
    }));
  }, []);

  return {
    settings,
    setEqEnabled,
    applyPreset,
    setBand,
    setDolbySpatial,
    setHiResEnhancer,
    setBassBoost,
    setFilePermission,
    resetEqualizer,
  };
}
