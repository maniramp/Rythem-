import React from 'react';
import {AudioLines, Heart, Search, UserRound} from 'lucide-react';
import type {ViewTab} from '../types/music';

interface MobileNavProps {
  activeTab: ViewTab;
  onNavigate: (tab: ViewTab, slug?: string) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({activeTab, onNavigate}) => {
  const items: Array<{id: ViewTab; label: string; icon: (active: boolean) => React.ReactNode}> = [
    {
      id: 'home',
      label: 'Music',
      icon: (active) => (
        <AudioLines size={20} className={active ? 'text-[#FF2E5B]' : 'text-slate-400'} />
      ),
    },
    {
      id: 'singers',
      label: 'Artists',
      icon: (active) => (
        <Heart
          size={20}
          className={active ? 'text-[#FF2E5B] fill-[#FF2E5B]' : 'text-slate-400'}
        />
      ),
    },
    {
      id: 'search',
      label: 'Discover',
      icon: (active) => (
        <Search size={20} className={active ? 'text-[#FF2E5B]' : 'text-slate-400'} />
      ),
    },
    {
      id: 'library',
      label: 'Me',
      icon: (active) => (
        <UserRound
          size={20}
          className={active ? 'text-[#FF2E5B]' : 'text-slate-400'}
        />
      ),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-[#0D0E1D]/95 backdrop-blur-xl border-t border-white/[0.08]"
    >
      <div className="grid grid-cols-4 h-full items-center">
        {items.map((item) => {
          const isActive =
            item.id === 'singers'
              ? activeTab === 'singers' || activeTab === 'singer'
              : activeTab === item.id;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.icon(isActive)}
              <span
                className={`mt-0.5 text-[10px] tracking-tight ${
                  isActive ? 'font-semibold text-white' : 'font-medium text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
