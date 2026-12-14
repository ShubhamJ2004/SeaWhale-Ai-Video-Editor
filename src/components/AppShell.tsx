import React from 'react';
import { useStudio } from '../context/StudioContext';
import type { AppRoute } from '../types/seawhale';
import { SeaWhaleLogo } from './SeaWhaleLogo';

interface AppShellProps {
  title: string;
  breadcrumbs?: string[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; icon: string }> = [
  { route: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
  { route: '/projects', label: 'Projects', icon: 'folder_open' },
  { route: '/editor', label: 'Video Editor', icon: 'movie_edit' },
  { route: '/media', label: 'Media Library', icon: 'perm_media' },
  { route: '/ai-assistant', label: 'AI Assistant', icon: 'auto_awesome' },
  { route: '/analysis', label: 'Analysis & Transcript', icon: 'subtitles' },
  { route: '/export', label: 'Export Video', icon: 'ios_share' },
  { route: '/render-queue', label: 'Render Queue', icon: 'queue_play_next' },
  { route: '/versions', label: 'Versions', icon: 'history' },
  { route: '/team', label: 'Team Workspace', icon: 'group' },
  { route: '/settings', label: 'Settings', icon: 'settings' },
];

export const AppShell: React.FC<AppShellProps> = ({ title, breadcrumbs, actions, children }) => {
  const { route, navigate, activeProject } = useStudio();

  return (
    <div className="min-h-screen bg-studio-bg text-on-background flex">
      {/* Left Studio Sidebar */}
      <aside className="hidden md:flex w-60 bg-surface-container-low border-r border-outline flex-col shrink-0">
        <div className="h-14 px-4 border-b border-outline flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-left hover:opacity-90"
          >
            <SeaWhaleLogo size={26} showWordmark />
          </button>
        </div>

        <div className="p-3 flex-1 overflow-y-auto flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-left font-label text-label-md transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary-container border border-primary/40'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-outline text-[11px] font-mono text-on-surface-variant">
          <div className="truncate text-on-surface font-semibold">{activeProject.name}</div>
          <div className="mt-0.5">
            {activeProject.resolution} • {activeProject.fps}fps
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-outline bg-surface-container-low px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="md:hidden"
              aria-label="SeaWhale Home"
            >
              <SeaWhaleLogo size={24} />
            </button>
            <div className="min-w-0">
              {breadcrumbs && breadcrumbs.length > 0 && (
                <div className="font-mono text-[10px] text-on-surface-variant truncate">
                  {breadcrumbs.join(' / ')}
                </div>
              )}
              <h1 className="font-headline text-title-lg text-on-surface truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};
