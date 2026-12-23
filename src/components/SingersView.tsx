import React, {useState} from 'react';
import {Search, UserRound} from 'lucide-react';
import type {SingerProfile} from '../types/music';
import {ArtworkImage} from './ArtworkImage';

interface SingersViewProps {
  singers: SingerProfile[];
  onSelectSinger: (slugOrName: string) => void;
}

export const SingersView: React.FC<SingersViewProps> = ({singers, onSelectSinger}) => {
  const [languageFilter, setLanguageFilter] = useState<string>('All');
  const [customSinger, setCustomSinger] = useState('');

  const availableLanguages = ['All', 'Hindi', 'Punjabi', 'Tamil', 'Telugu', 'Bhojpuri', 'English', 'K-Pop'];

  const filtered =
    languageFilter === 'All'
      ? singers
      : singers.filter((s) => s.language.toLowerCase() === languageFilter.toLowerCase());

  const handleOpenCustomSinger = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customSinger.trim();
    if (!trimmed) return;
    onSelectSinger(trimmed);
    setCustomSinger('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Popular Singers</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Tap any singer to open their full song playlist
          </p>
        </div>

        <form onSubmit={handleOpenCustomSinger} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              type="text"
              value={customSinger}
              onChange={(e) => setCustomSinger(e.target.value)}
              placeholder="Any singer name..."
              className="w-full h-11 rounded-full bg-[#141424] border border-white/10 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF2E5B] transition-colors"
            />
          </div>
          <button
            type="submit"
            className="h-11 rounded-full bg-gradient-to-r from-[#FF2E5B] to-[#6366F1] px-5 text-sm font-semibold text-white hover:brightness-110 whitespace-nowrap shrink-0 transition-all shadow-md shadow-[#FF2E5B]/20"
          >
            Open
          </button>
        </form>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {availableLanguages.map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => setLanguageFilter(lang)}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 min-h-[40px] ${
              languageFilter === lang
                ? 'bg-[#FF2E5B] text-white font-semibold shadow-md shadow-[#FF2E5B]/25'
                : 'bg-[#141424] text-slate-300 border border-white/[0.07] hover:bg-[#1D1D33] hover:text-white'
            }`}
          >
            {lang}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        {filtered.map((singer) => (
          <button
            key={singer.slug}
            type="button"
            onClick={() => onSelectSinger(singer.slug)}
            className="group flex flex-col items-center text-center rounded-2xl bg-[#141424] border border-white/[0.06] p-4 hover:bg-[#1D1D33] hover:border-[#FF2E5B]/35 transition-all"
          >
            <div className="relative h-28 w-28 sm:h-32 sm:w-32 overflow-hidden rounded-full bg-[#0E0E1A] shadow-lg ring-2 ring-white/[0.08] group-hover:ring-[#FF2E5B]/75 transition-all">
              {singer.image ? (
                <ArtworkImage src={singer.image} alt={singer.name} iconSize={32} />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#1D1D33] text-slate-400">
                  <UserRound size={36} />
                </div>
              )}
            </div>
            <div className="mt-3.5 w-full truncate font-display text-sm font-semibold text-white">
              {singer.name}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              {singer.language} · Artist
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
