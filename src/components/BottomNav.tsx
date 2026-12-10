import React from 'react';
import { Home, Target, User, ShoppingCart, Layers, Settings } from 'lucide-react';
import { ScreenType } from '../types';

interface BottomNavProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
  onOpenSettings: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentScreen,
  onNavigate,
  onOpenSettings,
}) => {
  const tabs: Array<{
    id: ScreenType | 'settings';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'quests', label: 'Quests', icon: Target },
    { id: 'signings', label: 'Signings', icon: User },
    { id: 'store', label: 'Store', icon: ShoppingCart },
    { id: 'market', label: 'Market', icon: Layers },
    { id: 'settings', label: 'Settings/Credits', icon: Settings },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 h-14 sm:h-[58px] [@media(max-height:540px)]:h-11 bg-[#070b14]/95 backdrop-blur-md border-t border-slate-800/90 px-2 sm:px-6 flex items-center">
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between sm:justify-around gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.id !== 'settings' && currentScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'settings') {
                  onOpenSettings();
                } else {
                  onNavigate(tab.id);
                }
              }}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-2.5 rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-amber-500/20 border border-amber-400/60 text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/70 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
              <span className={`text-[11px] sm:text-xs [@media(max-height:540px)]:text-[10px] font-black tracking-wide ${isActive ? 'text-amber-200' : 'text-slate-300'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
