import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const VersionHistoryPage: React.FC = () => {
  const { activeProject, versions, createVersionSnapshot, showToast } = useStudio();
  const [label, setLabel] = useState('');

  return (
    <AppShell title="Version History" breadcrumbs={[activeProject.name, 'Versions']}>
      <div className="max-w-4xl mx-auto flex flex-col gap-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createVersionSnapshot(label.trim() || `Checkpoint (${activeProject.timeline.clips.length} clips)`);
            setLabel('');
            showToast('Saved timeline version snapshot');
          }}
          className="p-4 rounded-xl border border-outline bg-surface flex flex-wrap gap-3"
        >
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Snapshot label (e.g. Locked rough cut)..."
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold"
          >
            Save Snapshot
          </button>
        </form>

        <div className="flex flex-col gap-3">
          {versions.map((v) => (
            <div
              key={v.id}
              className="p-4 rounded-xl border border-outline bg-surface flex items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-primary font-semibold">{v.version}</span>
                  <h2 className="font-headline text-title-md text-on-surface">{v.label}</h2>
                </div>
                <p className="text-body-sm text-on-surface-variant mt-0.5">
                  {v.author} • {v.timestamp}
                </p>
              </div>
              {v.isCurrent && (
                <span className="px-2.5 py-1 rounded bg-success-container text-on-success-container font-mono text-[10px]">
                  Active
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
