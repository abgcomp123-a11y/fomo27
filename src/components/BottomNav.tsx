import React from 'react';
import { Target, User, Layers, ShoppingCart } from 'lucide-react';
import { ScreenType } from '../types';

interface BottomNavProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentScreen, onNavigate }) => {
  const tabs = [
    { id: 'quests' as ScreenType, label: 'Quests', icon: Target },
    { id: 'signings' as ScreenType, label: 'Signings', icon: User },
    { id: 'market' as ScreenType, label: 'MARKET', icon: Layers },
    { id: 'store' as ScreenType, label: 'Store', icon: ShoppingCart }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#070b14]/95 backdrop-blur-md border-t border-slate-800 py-2.5 sm:py-3 px-3 sm:px-6">
      <div className="max-w-5xl mx-auto flex overflow-x-auto gap-1.5 whitespace-nowrap items-center justify-between sm:justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentScreen === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onNavigate(tab.id)}
              className={`flex items-center gap-1.5 sm:gap-3 px-3 sm:px-6 py-2 rounded-xl transition-all duration-200 shrink-0 ${
                isActive
                  ? 'bg-amber-500/20 border border-amber-500/50 text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
              <span className={`text-xs sm:text-sm font-black tracking-wider ${isActive ? 'text-amber-300' : 'text-slate-300'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
