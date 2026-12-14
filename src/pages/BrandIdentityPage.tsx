import React from 'react';
import { AppShell } from '../components/AppShell';
import { SeaWhaleLogo } from '../components/SeaWhaleLogo';

export const BrandIdentityPage: React.FC = () => {
  const swatches = [
    { name: 'Deep Ocean Studio', hex: '#071016' },
    { name: 'Abyss Surface', hex: '#0F1F29' },
    { name: 'Oceanic Teal Primary', hex: '#3F9299' },
    { name: 'Coral Accent', hex: '#FF6B4A' },
    { name: 'Amber Waveform', hex: '#F5A623' },
  ];

  return (
    <AppShell title="Brand Identity" breadcrumbs={['SeaWhale', 'Design System']}>
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="p-6 rounded-xl border border-outline bg-surface flex items-center justify-between">
          <SeaWhaleLogo size={42} showWordmark />
          <span className="font-mono text-xs text-primary">Deep Ocean Palette</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {swatches.map((s) => (
            <div key={s.name} className="rounded-xl border border-outline bg-surface overflow-hidden">
              <div className="h-20" style={{ backgroundColor: s.hex }} />
              <div className="p-3">
                <p className="font-label text-xs text-on-surface">{s.name}</p>
                <p className="font-mono text-[10px] text-on-surface-variant">{s.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
