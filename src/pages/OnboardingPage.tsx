import React, { useState } from 'react';
import { SeaWhaleLogo } from '../components/SeaWhaleLogo';
import { useStudio } from '../context/StudioContext';

export const OnboardingPage: React.FC = () => {
  const { createProject, navigate } = useStudio();
  const [title, setTitle] = useState('My First SeaWhale Edit');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');

  return (
    <div className="min-h-screen bg-studio-bg text-on-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-outline bg-surface p-6 sm:p-8 flex flex-col gap-5">
        <SeaWhaleLogo size={30} showWordmark />
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Configure New Blank Studio</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Initializes an empty 9-track project ready for your imported video &amp; audio files.
          </p>
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
        />
        <div className="grid grid-cols-2 gap-3">
          {(['16:9', '9:16'] as const).map((ar) => (
            <button
              key={ar}
              type="button"
              onClick={() => setAspectRatio(ar)}
              className={`p-3 rounded-lg border font-mono text-sm ${
                aspectRatio === ar ? 'border-primary bg-primary-container text-on-primary-container' : 'border-outline bg-surface-container-low'
              }`}
            >
              {ar}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={async () => {
            await createProject({ name: title.trim() || 'Untitled Studio Project', aspectRatio });
            navigate('/editor');
          }}
          className="py-2.5 rounded-lg bg-secondary text-on-secondary font-label text-label-lg font-semibold"
        >
          Launch Blank Timeline →
        </button>
      </div>
    </div>
  );
};
