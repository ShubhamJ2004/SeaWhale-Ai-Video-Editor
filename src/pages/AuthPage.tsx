import React, { useState } from 'react';
import { SeaWhaleLogo } from '../components/SeaWhaleLogo';
import { useStudio } from '../context/StudioContext';

export const AuthPage: React.FC = () => {
  const { navigate, showToast } = useStudio();
  const [email, setEmail] = useState('');

  return (
    <div className="min-h-screen bg-studio-bg text-on-background flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-outline bg-surface p-6 sm:p-8 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <SeaWhaleLogo size={30} showWordmark />
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-label text-xs text-on-surface-variant hover:text-on-surface"
          >
            Back Home
          </button>
        </div>
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Enter SeaWhale Studio</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Continue directly to your local non-linear video studio workspace.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast('Entered SeaWhale Studio workspace');
            navigate('/dashboard');
          }}
          className="flex flex-col gap-3"
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="editor@studio.local (optional)"
            className="px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
          />
          <button
            type="submit"
            className="py-2.5 rounded-lg bg-secondary text-on-secondary font-label text-label-lg font-semibold"
          >
            Open Dashboard →
          </button>
        </form>
      </div>
    </div>
  );
};
