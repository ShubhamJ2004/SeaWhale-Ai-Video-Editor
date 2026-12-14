import React from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const RenderQueuePage: React.FC = () => {
  const { renderJobs, cancelRenderJob, retryRenderJob, integrations, navigate } = useStudio();

  return (
    <AppShell
      title="Render Queue"
      breadcrumbs={['Northstar Studio', 'Render Queue']}
      actions={
        <button
          type="button"
          onClick={() => navigate('/export')}
          className="px-3.5 py-1.5 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold"
        >
          New Export
        </button>
      }
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        <div
          className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
            integrations?.ffmpegAvailable
              ? 'border-success/40 bg-success-container/30'
              : 'border-warning/40 bg-warning-container/40'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`material-symbols-outlined text-[20px] mt-0.5 ${
                integrations?.ffmpegAvailable ? 'text-success' : 'text-warning'
              }`}
            >
              {integrations?.ffmpegAvailable ? 'check_circle' : 'engineering'}
            </span>
            <div>
              <h2 className="font-headline text-title-md text-on-surface">
                FFmpeg Render Pipeline Status
              </h2>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                {integrations?.ffmpegAvailable
                  ? 'Local FFmpeg + FFprobe detected and active. Export jobs transcode real timeline clips, trims, filters, and audio gain/fades.'
                  : 'FFmpeg binary not detected on host.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="px-3 py-1.5 rounded-lg border border-outline bg-surface font-label text-label-sm text-on-surface hover:border-primary"
          >
            Inspect Integrations
          </button>
        </div>

        {renderJobs.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-outline bg-surface p-12 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-[36px] text-primary">queue_play_next</span>
            <h2 className="font-headline text-title-lg text-on-surface">Render Queue is Empty</h2>
            <p className="text-body-sm text-on-surface-variant max-w-md">
              Export your active timeline from Export Video to run a real FFmpeg encode and download the output file.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {renderJobs.map((job) => (
              <div
                key={job.id}
                className="p-5 rounded-xl border border-outline bg-surface flex flex-col gap-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-primary">{job.id}</span>
                      <h3 className="font-headline text-title-md text-on-surface">{job.projectName}</h3>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          job.status === 'completed'
                            ? 'bg-success-container text-on-success-container'
                            : job.status === 'failed' || job.status === 'cancelled'
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-primary-container text-on-primary-container'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-on-surface-variant mt-1">
                      {job.format} • {job.resolution} • {job.fps}fps • {job.codec} • {job.createdAt}
                      {job.outputSize ? ` • ${job.outputSize}` : ''}
                    </p>
                    <p className="text-body-sm text-on-surface-variant mt-1">{job.note}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {job.status === 'completed' && job.outputUrl && (
                      <a
                        href={job.outputUrl}
                        download
                        className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                      >
                        <span className="material-symbols-outlined text-[15px]">download</span>
                        <span>Download {job.format}</span>
                      </a>
                    )}
                    {(job.status === 'queued' || job.status === 'rendering') && (
                      <button
                        type="button"
                        onClick={() => cancelRenderJob(job.id)}
                        className="px-3 py-1.5 rounded-lg border border-outline bg-surface-container-low hover:border-error font-label text-label-sm text-on-surface"
                      >
                        Cancel
                      </button>
                    )}
                    {(job.status === 'cancelled' || job.status === 'failed' || job.status === 'requires_worker') && (
                      <button
                        type="button"
                        onClick={() => retryRenderJob(job.id)}
                        className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-sm font-semibold"
                      >
                        Retry Render
                      </button>
                    )}
                  </div>
                </div>

                {(job.status === 'queued' || job.status === 'rendering') && (
                  <div>
                    <div className="flex justify-between font-mono text-[11px] mb-1">
                      <span className="text-on-surface-variant">{job.eta}</span>
                      <span className="text-primary">{job.progress}%</span>
                    </div>
                    <div className="h-1.5 rounded bg-surface-container-low overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {job.status === 'completed' && job.outputUrl && (
                  <div className="rounded-lg overflow-hidden border border-outline bg-studio-bg max-w-md">
                    <video src={job.outputUrl} controls className="w-full aspect-video object-contain" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
