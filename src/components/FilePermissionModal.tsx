import React from 'react';
import {Download, FolderOpen, ShieldCheck, X} from 'lucide-react';

interface FilePermissionModalProps {
  isOpen: boolean;
  supportsDirectoryPicker: boolean;
  pendingCount?: number;
  onChooseFolder: () => void;
  onAllowDownloads: () => void;
  onDeny: () => void;
  onClose: () => void;
}

export const FilePermissionModal: React.FC<FilePermissionModalProps> = ({
  isOpen,
  supportsDirectoryPicker,
  onChooseFolder,
  onAllowDownloads,
  onDeny,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#16162A] border border-white/10 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF2E5B]/15 text-[#FF6B8A] shrink-0">
            <FolderOpen size={24} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close permission dialog"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <h3 className="mt-4 font-display text-xl font-bold text-white">
          Allow File Storage Access
        </h3>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          Rhythm needs your permission to save downloaded songs directly to your device files in
          one click. You can change this anytime in Audio Settings.
        </p>

        <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] px-3.5 py-2.5 text-xs text-slate-200">
          <ShieldCheck size={16} className="text-[#FF6B8A] shrink-0" />
          <span>Only saves songs you tap Download on — never reads your private files.</span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {supportsDirectoryPicker ? (
            <>
              <button
                type="button"
                onClick={onChooseFolder}
                className="flex w-full items-center justify-center gap-2 h-12 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] text-sm font-semibold text-white hover:brightness-110 transition-all shadow-lg shadow-[#FF2E5B]/25"
              >
                <FolderOpen size={17} />
                <span>Allow &amp; Pick Music Folder</span>
              </button>
              <button
                type="button"
                onClick={onAllowDownloads}
                className="flex w-full items-center justify-center gap-2 h-11 rounded-full bg-white/10 text-sm font-medium text-white hover:bg-white/15 transition-colors"
              >
                <Download size={16} />
                <span>Allow Direct Downloads</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onAllowDownloads}
              className="flex w-full items-center justify-center gap-2 h-12 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] text-sm font-semibold text-white hover:brightness-110 transition-all shadow-lg shadow-[#FF2E5B]/25"
            >
              <Download size={17} />
              <span>Allow &amp; Download to Files</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDeny}
            className="h-10 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition-colors"
          >
            Not Now
          </button>
        </div>
      </div>
    </div>
  );
};
