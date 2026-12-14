import React from 'react';
import { CycleInsightSummary, NavPath } from '../types';

interface NavigationProps {
  currentPath: NavPath;
  onNavigate: (path: NavPath) => void;
  cycleInsight: CycleInsightSummary | null;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentPath,
  onNavigate,
}) => {
  const navItems = [
    { id: 'dashboard' as NavPath, label: 'Dashboard', icon: 'home' },
    { id: 'my-cycle' as NavPath, label: 'My Cycle', icon: 'timelapse' },
    { id: 'mood' as NavPath, label: 'Mood', icon: 'mood' },
    { id: 'symptoms' as NavPath, label: 'Symptoms', icon: 'vital_signs' },
    { id: 'insights' as NavPath, label: 'Insights', icon: 'auto_graph' },
    { id: 'lunara-ai' as NavPath, label: 'Lunara AI', icon: 'auto_awesome' },
    { id: 'profile-settings' as NavPath, label: 'Profile & Settings', icon: 'settings' },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-80 bg-surface-container-low z-40 hidden md:flex flex-col justify-between py-space-xl px-space-lg shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col gap-space-xl flex-1 min-h-0">
          {/* Logo & Brand Identity */}
          <button 
            onClick={() => onNavigate('landing')} 
            className="flex items-center gap-space-xs px-space-xs text-left group transition-transform active:scale-[0.98]"
            title="View Landing Page"
          >
            <img 
              alt=""
              className="h-14 w-auto object-contain"
              src="/lunara-logo.png"
            />
            <img
              alt="Lunara"
              className="h-10 w-auto object-contain"
              src="/lunara-text.png"
            />
          </button>

          {/* Navigation Links */}
          <nav className="flex flex-col justify-between gap-space-xs flex-1 min-h-0">
            {navItems.map((item) => {
              const isActive = currentPath === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center justify-between px-space-md py-space-sm rounded-xl font-label-lg text-label-lg transition-all text-left w-full ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container font-medium shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-space-sm">
                    <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="flex flex-col gap-space-sm pt-space-lg">
          <button
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-1.5 px-space-xs py-1 text-on-surface-variant hover:text-primary transition-colors text-left font-label-sm text-label-sm"
          >
            <span className="material-symbols-outlined text-[16px]">visibility</span>
            <span>View Public Sanctuary Overview</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-surface/95 backdrop-blur-xl z-40 shadow-[0_-1px_8px_rgba(0,0,0,0.04)] flex items-center justify-around px-gutter border-t border-surface-container-high/50">
        <button
          onClick={() => onNavigate('dashboard')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            currentPath === 'dashboard' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">home</span>
          <span className="font-label-sm text-label-sm">Today</span>
        </button>
        <button
          onClick={() => onNavigate('my-cycle')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            currentPath === 'my-cycle' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">timelapse</span>
          <span className="font-label-sm text-label-sm">Cycle</span>
        </button>
        <button
          onClick={() => onNavigate('mood')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            currentPath === 'mood' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">mood</span>
          <span className="font-label-sm text-label-sm">Mood</span>
        </button>
        <button
          onClick={() => onNavigate('lunara-ai')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            currentPath === 'lunara-ai' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
          <span className="font-label-sm text-label-sm">AI</span>
        </button>
        <button
          onClick={() => onNavigate('profile-settings')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            currentPath === 'profile-settings' ? 'text-primary font-bold' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">settings</span>
          <span className="font-label-sm text-label-sm">Settings</span>
        </button>
      </nav>
    </>
  );
};
