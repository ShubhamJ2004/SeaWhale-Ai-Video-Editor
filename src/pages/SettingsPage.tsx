import React from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const SettingsPage: React.FC = () => {
  const { integrations, refreshIntegrations, showToast } = useStudio();

  return (
    <AppShell
      title="Studio Settings & Integrations"
      breadcrumbs={['Northstar Studio', 'Settings']}
      actions={
        <button
          type="button"
          onClick={async () => {
            await refreshIntegrations();
            showToast('Refreshed runtime diagnostics');
          }}
          className="px-3 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-sm text-on-surface"
        >
          Refresh Diagnostics
        </button>
      }
    >
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            label: 'FFmpeg Transcoder',
            status: integrations?.ffmpegAvailable ? 'Available' : 'Not Found',
            ok: Boolean(integrations?.ffmpegAvailable),
            detail: integrations?.renderWorkerMode || 'Checking host binary',
          },
          {
            label: 'FFprobe Media Analyzer',
            status: integrations?.ffprobeAvailable ? 'Available' : 'Not Found',
            ok: Boolean(integrations?.ffprobeAvailable),
            detail: 'Extracts real codec, resolution, fps, duration, and audio streams.',
          },
          {
            label: 'Gemini AI Director',
            status: integrations?.geminiConfigured ? 'Configured' : 'API Key Needed',
            ok: Boolean(integrations?.geminiConfigured),
            detail: 'Uses server-side @google/genai secret from environment.',
          },
          {
            label: 'Project Persistence',
            status: 'Active',
            ok: true,
            detail: integrations?.storageMode || 'Local Disk Store',
          },
        ].map((card) => (
          <div key={card.label} className="p-5 rounded-xl border border-outline bg-surface flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-md text-on-surface">{card.label}</h2>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                  card.ok
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                {card.status}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant">{card.detail}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
};
