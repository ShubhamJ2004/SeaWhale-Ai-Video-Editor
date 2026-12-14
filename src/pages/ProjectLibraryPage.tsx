import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useStudio } from '../context/StudioContext';

export const ProjectLibraryPage: React.FC = () => {
  const { projects, setActiveProjectId, loadDemoProject, navigate, duplicateProject, deleteProject } =
    useStudio();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = projects.filter(
      (p) =>
        (typeFilter === 'All' || p.type === typeFilter) &&
        (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
    );
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [projects, search, typeFilter, sortBy]);

  return (
    <AppShell
      title="Project Library"
      breadcrumbs={['Northstar Studio', 'Projects']}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              await loadDemoProject();
              navigate('/editor');
            }}
            className="px-3 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-sm text-on-surface"
          >
            Load Sample Demo
          </button>
          <button
            type="button"
            onClick={() => navigate('/new-project')}
            className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            <span>Create Project</span>
          </button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-5">
        <div className="p-3.5 rounded-xl border border-outline bg-surface flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter projects..."
              className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface w-full sm:w-64 focus:outline-none focus:border-primary"
            />
            <div className="flex flex-wrap items-center gap-1">
              {['All', 'Commercial', 'Travel', 'YouTube', 'Podcast', 'Reel'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-lg font-label text-label-sm border ${
                    typeFilter === t
                      ? 'bg-primary-container text-on-primary-container border-primary/40'
                      : 'bg-surface-container-low text-on-surface-variant border-outline hover:text-on-surface'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'name')}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline font-label text-label-sm text-on-surface"
            >
              <option value="recent">Sort: Recent</option>
              <option value="name">Sort: Name</option>
            </select>
            <div className="inline-flex rounded-lg border border-outline bg-surface-container-low p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}`}
                aria-label="Grid view"
              >
                <span className="material-symbols-outlined text-[16px]">grid_view</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}`}
                aria-label="List view"
              >
                <span className="material-symbols-outlined text-[16px]">view_list</span>
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p) => (
              <div key={p.id} className="rounded-xl border border-outline bg-surface overflow-hidden flex flex-col">
                <div className="aspect-video bg-studio-bg relative flex items-center justify-center">
                  {p.thumbnail ? (
                    <ImageWithFallback src={p.thumbnail} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-on-surface-variant flex flex-col items-center gap-1">
                      <span className="material-symbols-outlined text-[30px] text-primary">movie_edit</span>
                      <span className="font-mono text-[10px]">Blank Sequence</span>
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-studio-bg/90 border border-outline font-mono text-[10px] text-on-primary-container">
                    {p.resolution} • {p.aspectRatio}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-studio-bg/90 font-mono text-[10px] text-on-surface">
                    {p.duration}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-primary">
                        {p.isDemo ? 'OPTIONAL DEMO' : p.type}
                      </span>
                      <span className="font-mono text-[10px] text-on-surface-variant">
                        {p.media.length} media • {p.timeline.clips.length} clips
                      </span>
                    </div>
                    <h2 className="font-headline text-title-md text-on-surface mt-1">{p.name}</h2>
                    <p className="text-body-sm text-on-surface-variant mt-1 line-clamp-2">{p.description}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-outline">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProjectId(p.id);
                        navigate('/editor');
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-90"
                    >
                      Open Editor
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateProject(p.id)}
                      className="p-1.5 rounded-lg border border-outline bg-surface-container-low hover:border-primary text-on-surface-variant hover:text-on-surface"
                      title="Duplicate project"
                    >
                      <span className="material-symbols-outlined text-[16px]">content_copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="p-1.5 rounded-lg border border-outline bg-surface-container-low hover:border-error text-on-surface-variant hover:text-error"
                      title="Delete project"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-outline bg-surface overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-low font-mono text-[11px] text-on-surface-variant">
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Clips</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline text-body-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-container-low/60">
                    <td className="py-3 px-4 font-medium text-on-surface">{p.name}</td>
                    <td className="py-3 px-4 text-primary font-mono text-xs">
                      {p.isDemo ? 'Demo' : p.type}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant">
                      {p.aspectRatio} • {p.resolution} • {p.fps}fps
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface">{p.duration}</td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant">
                      {p.timeline.clips.length}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProjectId(p.id);
                          navigate('/editor');
                        }}
                        className="px-2.5 py-1 rounded bg-primary text-on-primary font-label text-xs font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateProject(p.id)}
                        className="px-2.5 py-1 rounded border border-outline text-on-surface-variant hover:text-on-surface text-xs"
                      >
                        Duplicate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-studio-bg/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-outline bg-surface p-6 shadow-2xl">
            <h2 className="font-headline text-title-lg text-on-surface">Delete project?</h2>
            <p className="text-body-sm text-on-surface-variant mt-2">
              This permanently removes the project sequence from your active workspace list.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-outline bg-surface-container-low font-label text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProject(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-primary font-label text-label-md font-semibold"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
