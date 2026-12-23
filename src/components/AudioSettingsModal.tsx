import React from 'react';
import {
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {EQ_LABELS, EQ_PRESETS} from '../hooks/useAudioSettings';
import type {AudioSettings, EqPresetId} from '../types/music';

interface AudioSettingsModalProps {
  isOpen: boolean;
  settings: AudioSettings;
  onClose: () => void;
  onToggleEq: (enabled: boolean) => void;
  onSelectPreset: (preset: EqPresetId) => void;
  onChangeBand: (index: number, value: number) => void;
  onToggleDolby: (enabled: boolean) => void;
  onToggleHiRes: (enabled: boolean) => void;
  onChangeBass: (value: number) => void;
  onResetEq: () => void;
  onRequestFilePermission: () => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  settings,
  onClose,
  onToggleEq,
  onSelectPreset,
  onChangeBand,
  onToggleDolby,
  onToggleHiRes,
  onChangeBass,
  onResetEq,
  onRequestFilePermission,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#16162A] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF2E5B]/15 text-[#FF6B8A]">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                Settings &amp; Equalizer
              </h2>
              <p className="text-xs text-zinc-400">Dolby Sound, Hi-Res Audio &amp; Downloads</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-8">
          {/* Master EQ Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.04] border border-white/[0.06] px-4 py-3.5">
            <div>
              <div className="text-sm font-semibold text-white">Equalizer Engine</div>
              <div className="text-xs text-zinc-400">
                {settings.eqEnabled
                  ? `Active · ${
                      settings.preset === 'custom'
                        ? 'Custom EQ'
                        : EQ_PRESETS.find((p) => p.id === settings.preset)?.label || 'Custom'
                    }`
                  : 'Off (original flat output)'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.eqEnabled}
              onClick={() => onToggleEq(!settings.eqEnabled)}
              className={`relative h-7 w-12 rounded-full transition-colors shrink-0 ${
                settings.eqEnabled ? 'bg-[#FF2E5B]' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.eqEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Dolby Sound & Hi-Res Audio Cards */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Audio Modes
            </h3>

            <button
              type="button"
              onClick={() => onToggleDolby(!settings.dolbySpatial)}
              className={`flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors ${
                settings.dolbySpatial && settings.eqEnabled
                  ? 'bg-[#FF2E5B]/12 border-[#FF2E5B]/45'
                  : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    settings.dolbySpatial && settings.eqEnabled
                      ? 'bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  <Volume2 size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">Dolby Sound</div>
                  <div className="text-xs text-slate-400 truncate">
                    3D spatial surround &amp; balanced dynamics
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-bold shrink-0 ${
                  settings.dolbySpatial && settings.eqEnabled ? 'text-[#FF6B8A]' : 'text-slate-500'
                }`}
              >
                {settings.dolbySpatial && settings.eqEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleHiRes(!settings.hiResEnhancer)}
              className={`flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors ${
                settings.hiResEnhancer && settings.eqEnabled
                  ? 'bg-[#FF2E5B]/12 border-[#FF2E5B]/45'
                  : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    settings.hiResEnhancer && settings.eqEnabled
                      ? 'bg-gradient-to-br from-[#FF2E5B] to-[#6366F1] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  <Sparkles size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">Hi-Res Audio</div>
                  <div className="text-xs text-slate-400 truncate">
                    Airy high-frequency detail &amp; up to 320 kbps
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-bold shrink-0 ${
                  settings.hiResEnhancer && settings.eqEnabled ? 'text-[#FF6B8A]' : 'text-slate-500'
                }`}
              >
                {settings.hiResEnhancer && settings.eqEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Sound Presets
              </h3>
              <button
                type="button"
                onClick={onResetEq}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EQ_PRESETS.map((preset) => {
                const active = settings.eqEnabled && settings.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`rounded-xl border px-3 py-2.5 text-center text-xs font-semibold transition-all min-h-[42px] ${
                      active
                        ? 'bg-[#FF2E5B] text-white border-[#FF2E5B] shadow-md shadow-[#FF2E5B]/25'
                        : 'bg-white/[0.03] text-slate-200 border-white/[0.08] hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bass Boost */}
          <div className="space-y-2 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Deep Bass Boost</span>
              <span className="font-mono text-[#FF6B8A] tabular-nums">
                {settings.bassBoost} / 10
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={settings.bassBoost}
              onChange={(e) => onChangeBass(Number(e.target.value))}
              aria-label="Bass Boost"
              className="w-full h-1.5 cursor-pointer appearance-none rounded-full bg-white/15 accent-[#FF2E5B]"
            />
          </div>

          {/* 5-Band EQ */}
          <div className="space-y-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">5-Band Equalizer</span>
              <span className="text-[11px] text-zinc-400">-12dB to +12dB</span>
            </div>

            <div className="space-y-3.5">
              {settings.bands.map((val, idx) => (
                <div key={EQ_LABELS[idx]} className="flex items-center gap-3">
                  <span className="w-12 text-xs font-mono text-zinc-400 shrink-0">
                    {EQ_LABELS[idx]}
                  </span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    onChange={(e) => onChangeBand(idx, Number(e.target.value))}
                    aria-label={`${EQ_LABELS[idx]} equalizer band`}
                    className="flex-1 h-1.5 cursor-pointer appearance-none rounded-full bg-white/15 accent-[#FF2E5B]"
                  />
                  <span className="w-12 text-right font-mono text-xs tabular-nums text-zinc-200 shrink-0">
                    {val > 0 ? `+${val}` : val}dB
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* File Download Storage Permission */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              File Downloads &amp; Storage
            </h3>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] px-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF2E5B]/15 text-[#FF6B8A]">
                  {settings.filePermissionStatus === 'granted' ? (
                    <ShieldCheck size={18} />
                  ) : (
                    <FolderOpen size={18} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">File Permission</div>
                  <div className="text-xs text-slate-400 truncate">
                    {settings.filePermissionStatus === 'granted'
                      ? `Allowed · Saving to ${settings.downloadFolderName || 'Downloads'}`
                      : settings.filePermissionStatus === 'denied'
                        ? 'Denied · Tap Allow to save songs'
                        : 'Not asked yet · Tap Allow for 1-click save'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onRequestFilePermission}
                className="shrink-0 rounded-full bg-[#FF2E5B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ff456e] transition-colors min-h-[38px]"
              >
                {settings.filePermissionStatus === 'granted' ? 'Change' : 'Allow'}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Equalizer, Dolby Sound, and Hi-Res Audio process full-length Rhythm studio songs live.
            YouTube embedded tracks play using YouTube&apos;s built-in audio player.
          </p>
        </div>
      </div>
    </div>
  );
};
