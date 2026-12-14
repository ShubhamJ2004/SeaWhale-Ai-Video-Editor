import React from 'react';
import { AppShell } from '../components/AppShell';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { useStudio } from '../context/StudioContext';

export const DashboardPage: React.FC = () => {
  const {
    navigate,
    projects,
    activeProject,
    setActiveProjectId,
    loadDemoProject,
    mediaAssets,
    timeline,
    renderJobs,
    versions,
    integrations,
  } = useStudio();

  const kpis = [
    { label: 'Active Projects', value: String(projects.length), meta: `${timeline.clips.length} timeline clips`, icon: 'folder_open' },
    { label: 'Project Media', value: String(mediaAssets.length), meta: 'Real imported assets', icon: 'perm_media' },
    {
      label: 'AI Engine',
      value: integrations?.geminiConfigured ? 'Connected' : 'Setup Needed',
      meta: 'Gemini Editing Planner',
      icon: 'auto_awesome',
    },
    {
      label: 'FFmpeg Renderer',
      value: integrations?.ffmpegAvailable ? 'Ready' : 'Pending',
      meta: `${renderJobs.length} render job(s)`,
      icon: 'queue_play_next',
    },
  ];

  return (
    <AppShell
      title="Studio Dashboard"
      breadcrumbs={['Northstar Studio', 'Overview']}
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
            className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            <span>New Blank Project</span>
          </button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="p-4 rounded-xl border border-outline bg-surface flex flex-col gap-2">
              <div className="flex items-center justify-between text-on-surface-variant">
                <span className="font-label text-label-sm">{kpi.label}</span>
                <span className="material-symbols-outlined text-[18px] text-primary">{kpi.icon}</span>
              </div>
              <span className="font-headline text-headline-lg text-on-surface font-tabular">{kpi.value}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">{kpi.meta}</span>
            </div>
          ))}
        </div>

        {/* Continue Editing + Quick Start */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-outline bg-surface overflow-hidden flex flex-col sm:flex-row">
            <div className="sm:w-72 aspect-video sm:aspect-auto bg-studio-bg relative shrink-0 flex items-center justify-center">
              {activeProject.thumbnail ? (
                <ImageWithFallback
                  src={activeProject.thumbnail}
                  alt={activeProject.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center flex flex-col items-center gap-2 text-on-surface-variant">
                  <span className="material-symbols-outlined text-[32px] text-primary">movie_edit</span>
                  <span className="font-mono text-[11px]">Blank Timeline</span>
                </div>
              )}
              <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-studio-bg/90 border border-outline font-mono text-[10px] text-on-primary-container">
                {activeProject.resolution} • {activeProject.fps}fps
              </span>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-primary">
                  {activeProject.isDemo ? 'Sample Demo Project' : 'Active Studio Project'}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface mt-1">
                  {activeProject.name}
                </h2>
                <p className="text-body-sm text-on-surface-variant mt-1.5">
                  {activeProject.description}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-on-surface-variant">
                  <span>{activeProject.aspectRatio}</span>
                  <span>•</span>
                  <span>{activeProject.duration}</span>
                  <span>•</span>
                  <span>{mediaAssets.length} media file(s)</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/editor')}
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[16px]">play_arrow</span>
                  <span>Open in Editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/media')}
                  className="px-4 py-2 rounded-lg border border-outline bg-surface-container-low text-on-surface font-label text-label-md hover:border-primary"
                >
                  Import Media
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-outline bg-surface p-5 flex flex-col gap-3">
            <h2 className="font-headline text-title-lg text-on-surface">Quick Start</h2>
            <div className="grid grid-cols-2 gap-2.5 flex-1">
              {[
                { label: 'Blank Timeline', icon: 'add_box', route: '/new-project' as const },
                { label: 'Import Media', icon: 'upload_file', route: '/media' as const },
                { label: 'AI Edit Plan', icon: 'auto_awesome', route: '/ai-assistant' as const },
                { label: 'Export Master', icon: 'ios_share', route: '/export' as const },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="p-3 rounded-lg border border-outline bg-surface-container-low hover:border-primary text-left flex flex-col justify-between gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px] text-primary">{item.icon}</span>
                  <span className="font-label text-label-sm text-on-surface">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Projects */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-headline text-title-lg text-on-surface">Projects</h2>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="font-label text-label-md text-primary hover:underline"
            >
              View All Projects →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {projects.slice(0, 4).map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-outline bg-surface overflow-hidden flex flex-col hover:border-primary/60 transition-colors"
              >
                <div className="aspect-video bg-studio-bg relative flex items-center justify-center">
                  {proj.thumbnail ? (
                    <ImageWithFallback
                      src={proj.thumbnail}
                      alt={proj.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-[28px] text-on-surface-variant">movie</span>
                  )}
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-studio-bg/90 font-mono text-[10px] text-on-surface">
                    {proj.duration}
                  </span>
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-primary">
                        {proj.isDemo ? 'DEMO' : proj.type}
                      </span>
                      <span className="font-mono text-[10px] text-on-surface-variant">{proj.aspectRatio}</span>
                    </div>
                    <h3 className="font-title text-label-lg text-on-surface mt-1 truncate">{proj.name}</h3>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">
                      {proj.media.length} media • {proj.timeline.clips.length} clips
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProjectId(proj.id);
                      navigate('/editor');
                    }}
                    className="w-full py-1.5 rounded-lg border border-outline bg-surface-container-low hover:border-primary font-label text-label-sm text-on-surface"
                  >
                    Open in Editor
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Versions & Render Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-headline text-title-lg text-on-surface">Project Versions</h2>
              <button
                type="button"
                onClick={() => navigate('/versions')}
                className="font-label text-label-sm text-primary hover:underline"
              >
                History →
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              {versions.slice(0, 3).map((ver) => (
                <div
                  key={ver.id}
                  className="p-3 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-primary font-semibold">{ver.version}</span>
                      <span className="font-label text-label-md text-on-surface truncate">{ver.label}</span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">
                      {ver.author} • {ver.timestamp}
                    </p>
                  </div>
                  {ver.isCurrent && (
                    <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container font-mono text-[10px] shrink-0">
                      Current
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-outline bg-surface p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-headline text-title-lg text-on-surface">Render &amp; Export Ledger</h2>
              <button
                type="button"
                onClick={() => navigate('/render-queue')}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Queue →
              </button>
            </div>
            {renderJobs.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant py-4">
                No exports rendered yet. Edit your timeline and export via FFmpeg.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {renderJobs.slice(0, 3).map((job) => (
                  <div
                    key={job.id}
                    className="p-3 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-label text-label-md text-on-surface truncate">{job.projectName}</p>
                      <p className="font-mono text-[11px] text-on-surface-variant">
                        {job.format} • {job.resolution} • {job.fps}fps
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] shrink-0 ${
                        job.status === 'completed'
                          ? 'bg-success-container text-on-success-container'
                          : job.status === 'failed'
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
