import React, {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap shrink-0 min-h-[40px] shadow-md shadow-[#FF2E5B]/20'
            : 'inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap shrink-0 min-h-[40px] shadow-md shadow-[#FF2E5B]/20'
        }
      >
        <Download size={16} />
        <span>{compact ? 'Install App' : 'Install Mobile App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#16162A] border border-white/10 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF2E5B]/15 text-[#FF6B8A] shrink-0">
                  <Smartphone size={22} />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Install Rhythm on Your Phone
                  </h3>
                  <p className="text-xs text-slate-400">
                    Use it full-screen like a mobile music app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">01</span>
                  <span>
                    Tap the <strong className="text-white inline-flex items-center gap-1">Share <Share size={13} /></strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">02</span>
                  <span>
                    Tap <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">03</span>
                  <span>Open Rhythm directly from your home screen.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">01</span>
                  <span>Tap the 3-dot menu at the top right in Chrome.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">02</span>
                  <span>
                    Tap <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#FF6B8A] mt-0.5">03</span>
                  <span>Open Rhythm from your phone&apos;s app drawer anytime.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full h-11 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] text-sm font-semibold text-white hover:brightness-110 transition-all"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-4 right-4 z-50 rounded-full bg-[#FF2E5B] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#FF2E5B]/30"
    >
      Offline — Showing saved library
    </div>
  );
};
