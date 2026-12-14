import React from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const TeamWorkspacePage: React.FC = () => {
  const { activeProject, projects, showToast } = useStudio();
  return (
    <AppShell title="Team Workspace" breadcrumbs={['Northstar Studio', 'Team']}>
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-outline bg-surface flex flex-col gap-3">
          <h2 className="font-headline text-title-lg text-on-surface">Studio Workspace</h2>
          <p className="text-body-sm text-on-surface-variant">
            Active sequence: <span className="text-on-surface font-medium">{activeProject.name}</span> ({projects.length} total project(s)).
          </p>
          <button
            type="button"
            onClick={() => showToast('Workspace invite link copied to studio clipboard')}
            className="mt-2 w-fit px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold"
          >
            Copy Review Link
          </button>
        </div>
        <div className="p-6 rounded-xl border border-outline bg-surface flex flex-col gap-2">
          <h2 className="font-headline text-title-lg text-on-surface">Collaborators</h2>
          <div className="p-3 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between">
            <div>
              <p className="font-label text-label-md text-on-surface">Studio Owner</p>
              <p className="text-xs text-on-surface-variant">Lead Editor &amp; Colorist</p>
            </div>
            <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container font-mono text-[10px]">
              Owner
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
