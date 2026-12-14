import React, { useState } from 'react';
import { SeaWhaleLogo } from '../components/SeaWhaleLogo';
import { STITCH_IMAGES } from '../data/assets';
import { useStudio } from '../context/StudioContext';

const POWERHOUSE_TOOLS = [
  {
    icon: 'auto_awesome',
    title: 'AI Editing Director',
    desc: 'Generate non-destructive pacing cuts, LUT color grades, and dialogue mixes across all 9 tracks.',
  },
  {
    icon: 'movie_edit',
    title: '9-Track Precision Timeline',
    desc: 'Independent video (V1–V3), audio (A1–A3), titles (T1–T2), and LUT/effect (E1) lanes with snap & trim.',
  },
  {
    icon: 'subtitles',
    title: 'Timecoded Transcript & Chapters',
    desc: 'Extract highlights, speaker turns, and chapters synchronized to timeline cuts.',
  },
  {
    icon: 'palette',
    title: 'Real-Time LUT Color Grading',
    desc: 'Live contrast, saturation, and film print profiles with instant raw before/after comparison.',
  },
  {
    icon: 'graphic_eq',
    title: 'Calibrated Audio Mastering',
    desc: 'Separate monitor volume from exported clip gain (dB), linear fades, and real PCM waveforms.',
  },
  {
    icon: 'animation',
    title: 'Keyframe Motion Curves',
    desc: 'Smooth push-ins, parallax drift, and snap zooms across visual overlays.',
  },
  {
    icon: 'history',
    title: 'Non-Destructive Checkpoints',
    desc: 'Unlimited timeline undo/redo and version snapshots without duplicating raw footage.',
  },
  {
    icon: 'queue_play_next',
    title: 'Native FFmpeg Export',
    desc: 'Local hardware-ready H.264, H.265, ProRes 422, and WebM mastering up to 4K 60fps.',
  },
];

const ASSET_STRIP = [
  { tag: 'LUT', name: 'Teal & Slate Print', meta: 'Rec.709 • 12% Contrast' },
  { tag: 'TRANSITION', name: 'Ocean Luma Wipe', meta: '0.7s Alpha Blend' },
  { tag: 'TITLE', name: 'Editorial Lower Third', meta: 'Plus Jakarta Sans' },
  { tag: 'AUDIO', name: 'Export Gain & Fades', meta: '-24 dB to +12 dB' },
  { tag: 'FX', name: '35mm Halation Glow', meta: 'Non-destructive E1' },
];

const USE_CASES = [
  { role: 'YouTube Creators', headline: 'Cut 40-minute raw A-roll into tight chapters in minutes.' },
  { role: 'Travel Filmmakers', headline: 'Grade log ocean & alpine footage with live LUT comparison.' },
  { role: 'Podcast Producers', headline: 'Balance voiceover tracks, fades, and background beds visually.' },
  { role: 'Brand Studios', headline: 'Deliver 16:9 masters alongside 9:16 social cutdowns.' },
  { role: 'Documentary Teams', headline: 'Search transcripts, mark scenes, and track edit versions.' },
];

const FAQ_ITEMS = [
  {
    q: 'Does a new project start clean without sample clips?',
    a: 'Yes. Every blank project initializes with an empty Media Library and an empty 9-track timeline so you only work with your own imported video and audio.',
  },
  {
    q: 'Are video trims, splits, and audio gain applied to the final export?',
    a: 'Yes. SeaWhale passes your exact timeline start times, source in/out trims, track visibility/mute/solo states, color values, and dB gain/fades directly to FFmpeg.',
  },
  {
    q: 'Is my preview volume slider separate from exported audio loudness?',
    a: 'Yes. Changing the monitor volume in the transport bar adjusts browser playback audibly without altering your clip export gain (dB).',
  },
];

export const PublicHomepage: React.FC = () => {
  const { navigate, loadDemoProject } = useStudio();
  const [annualBilling, setAnnualBilling] = useState(true);
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <div className="min-h-screen bg-studio-bg text-on-background">
      {/* Sticky Top Marketing Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-studio-bg/85 border-b border-outline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button type="button" onClick={() => navigate('/')} className="hover:opacity-90">
            <SeaWhaleLogo size={30} showWordmark />
          </button>

          <nav className="hidden md:flex items-center gap-6 font-label text-label-md text-on-surface-variant">
            <a href="#story" className="hover:text-on-surface transition-colors">Workflow</a>
            <a href="#powerhouse" className="hover:text-on-surface transition-colors">Creative Tools</a>
            <a href="#studio-light" className="hover:text-on-surface transition-colors">Timeline</a>
            <a href="#pricing" className="hover:text-on-surface transition-colors">Pricing &amp; FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-md text-on-surface"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/new-project')}
              className="px-4 py-1.5 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold hover:opacity-90"
            >
              Launch Studio
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section + Mountain Travel Vlog Studio Showcase */}
      <section className="relative pt-14 pb-20 px-4 sm:px-6 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-35"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(63,146,153,0.45), rgba(255,107,74,0.12) 45%, transparent 72%)',
          }}
        />
        <div className="max-w-6xl mx-auto relative">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/40 bg-primary-container/50 font-mono text-[11px] text-on-primary-container">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              AI-NATIVE VIDEO EDITING • COMPLETE CREATIVE CONTROL
            </span>
            <h1 className="mt-5 font-headline text-4xl sm:text-6xl font-extrabold tracking-tight text-on-surface leading-[1.08]">
              Your footage. Your vision.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
                AI does the editing.
              </span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-on-surface-variant leading-relaxed">
              Create professional videos faster with AI-powered editing, cinematic effects,
              intelligent motion and complete creative control.
            </p>
            <p className="mt-2 font-label text-sm tracking-wide text-on-surface-variant">
              Create More. Edit Smarter.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/new-project')}
                className="px-6 py-3 rounded-xl bg-secondary text-on-secondary font-label text-label-lg font-semibold hover:opacity-90 shadow-lg"
              >
                Start Creating →
              </button>
              <button
                type="button"
                onClick={() => navigate('/editor')}
                className="px-6 py-3 rounded-xl border border-outline bg-surface hover:border-primary font-label text-label-lg text-on-surface"
              >
                Explore the Editor
              </button>
              <button
                type="button"
                onClick={async () => {
                  await loadDemoProject();
                  navigate('/editor');
                }}
                className="px-5 py-3 rounded-xl border border-primary/40 bg-primary-container/30 hover:bg-primary-container/50 font-label text-label-md text-on-primary-container"
                aria-label="Load the optional SeaWhale demo project"
              >
                Explore Demo Sequence
              </button>
            </div>
          </div>

          {/* Cinematic Studio Reveal Mockup (Mountain Travel Vlog Showcase) */}
          <div className="mt-12 rounded-2xl border border-outline bg-surface shadow-2xl overflow-hidden">
            <div className="h-10 px-4 border-b border-outline bg-surface-container-low flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-error/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-warning/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-success/80" />
                <span className="ml-2 font-mono text-[11px] text-on-surface">
                  Mountain Travel Vlog • 4K 24fps
                </span>
              </div>
              <span className="font-mono text-[10px] text-primary">T2 • T1 • E1 • V3–V1 • A1–A3</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 p-4 bg-studio-bg border-b lg:border-b-0 lg:border-r border-outline">
                <div className="aspect-video rounded-xl overflow-hidden border border-outline relative">
                  <img
                    src={STITCH_IMAGES.mountainVlogHero}
                    alt="Mountain Travel Vlog studio preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-lg bg-studio-bg/85 border border-primary/50 font-mono text-xs text-on-surface">
                    00:00:08:14 • LUT: Teal &amp; Slate
                  </div>
                </div>
              </div>
              <div className="lg:col-span-4 p-4 bg-surface flex flex-col justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase text-primary">AI Director Plan</span>
                  <h2 className="font-headline text-title-lg text-on-surface mt-1">
                    Balanced Master Ready
                  </h2>
                  <div className="mt-3 flex flex-col gap-2">
                    {[
                      { track: 'V1', label: 'Alpine Ridge Cut', tc: '00:00 – 00:06' },
                      { track: 'V2', label: 'Coastal B-Roll Overlay', tc: '00:06 – 00:11' },
                      { track: 'A1', label: 'Voiceover +1.5 dB + Fade', tc: '00:01 – 00:10' },
                    ].map((row) => (
                      <div
                        key={row.track}
                        className="p-2.5 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between"
                      >
                        <div>
                          <span className="font-mono text-[10px] text-primary">{row.track}</span>
                          <p className="font-label text-xs text-on-surface">{row.label}</p>
                        </div>
                        <span className="font-mono text-[10px] text-on-surface-variant">{row.tc}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-outline bg-surface-container-low font-mono text-[11px] text-on-surface-variant">
                  FFmpeg Render Target: MP4 (H.264 • 1920×1080)
                </div>
              </div>
            </div>

            {/* Animated Timeline Strip */}
            <div className="p-4 border-t border-outline bg-surface-container-low relative overflow-hidden">
              <div className="relative h-24 rounded-lg border border-outline bg-studio-bg p-2 flex flex-col gap-1.5 timeline-grid">
                <div className="playhead-glide absolute top-0 bottom-0 left-12 w-0.5 bg-secondary z-20">
                  <div className="w-2.5 h-2.5 -ml-1 bg-secondary rotate-45" />
                </div>
                <div className="h-6 flex gap-2">
                  <div className="w-48 rounded bg-track-video border border-primary px-2 flex items-center font-mono text-[10px] text-on-surface">
                    V1 • Alpine_Ridge.mp4
                  </div>
                  <div className="w-40 rounded bg-track-broll border border-primary/50 px-2 flex items-center font-mono text-[10px] text-on-surface">
                    V2 • Coastline_Cut.mov
                  </div>
                </div>
                <div className="h-6 flex gap-2 pl-6">
                  <div className="w-72 rounded bg-track-voice border border-warning/50 px-2 flex items-center font-mono text-[10px] text-on-warning-container">
                    A1 • Voiceover_Master.wav (Fade In 0.5s)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Curved Ocean Wave Divider */}
      <div className="w-full overflow-hidden leading-none text-surface">
        <svg viewBox="0 0 1440 70" preserveAspectRatio="none" className="w-full h-12 fill-current">
          <path d="M0,25 C360,75 1080,-15 1440,35 L1440,70 L0,70 Z" />
        </svg>
      </div>

      {/* 4-Stage Editorial Storytelling */}
      <section id="story" className="bg-surface py-16 px-4 sm:px-6 border-b border-outline">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-10">
            <span className="font-mono text-xs text-primary uppercase">4-Stage Pipeline</span>
            <h2 className="mt-2 font-headline text-headline-lg text-on-surface">
              From Raw Camera Cards to Graded Master Without Leaving Your Browser
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { step: '01', title: 'Ingest & Probe', desc: 'Upload MP4, MOV, WAV, or MP3 files with automatic FFprobe stream inspection, JPEG thumbnails, and audio waveforms.' },
              { step: '02', title: 'Cut & Trim Multi-Track', desc: 'Drag clips across compatible lanes, trim start/end handles, split at playhead, and undo/redo cleanly.' },
              { step: '03', title: 'Grade & Balance Sound', desc: 'Adjust contrast, saturation, preview monitor loudness separately from exported dB gain & fades.' },
              { step: '04', title: 'Render Real Media', desc: 'Execute multi-track FFmpeg transcoding to H.264, H.265, ProRes, or WebM and download immediately.' },
            ].map((item) => (
              <div key={item.step} className="p-5 rounded-xl border border-outline bg-surface-container-low">
                <span className="font-mono text-xs text-secondary font-semibold">{item.step}</span>
                <h3 className="mt-2 font-headline text-title-lg text-on-surface">{item.title}</h3>
                <p className="mt-2 text-body-sm text-on-surface-variant leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sticky Powerhouse 8-Card Grid */}
      <section id="powerhouse" className="py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 lg:sticky lg:top-24 h-fit">
            <span className="font-mono text-xs text-primary uppercase">Creative Powerhouse</span>
            <h2 className="mt-2 font-headline text-headline-lg text-on-surface">
              Built for Real Timeline Work, Not Static Mockups
            </h2>
            <p className="mt-3 text-body-md text-on-surface-variant">
              Every button in the studio modifies real project state—synced between Media Library, Inspector, Video Monitor, and FFmpeg Render Queue.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="mt-5 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold"
            >
              Open Studio Dashboard →
            </button>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {POWERHOUSE_TOOLS.map((tool) => (
              <div
                key={tool.title}
                className="p-5 rounded-xl border border-outline bg-surface hover:border-primary/60 transition-colors"
              >
                <span className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">{tool.icon}</span>
                </span>
                <h3 className="mt-3 font-headline text-title-md text-on-surface">{tool.title}</h3>
                <p className="mt-1.5 text-body-sm text-on-surface-variant leading-relaxed">{tool.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Horizontal Creative Asset Strip */}
      <section className="py-10 px-4 sm:px-6 border-y border-outline bg-surface-container-low">
        <div className="max-w-7xl mx-auto flex gap-4 overflow-x-auto no-scrollbar pb-1">
          {ASSET_STRIP.map((item) => (
            <div
              key={item.name}
              className="min-w-[230px] p-4 rounded-xl border border-outline bg-surface shrink-0"
            >
              <span className="font-mono text-[10px] text-primary">{item.tag}</span>
              <p className="mt-1 font-headline text-title-md text-on-surface">{item.name}</p>
              <p className="mt-0.5 font-mono text-[11px] text-on-surface-variant">{item.meta}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Light 3-Column Studio Showcase */}
      <section id="studio-light" className="bg-slate-50 text-slate-900 py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="font-mono text-xs uppercase text-teal-700 font-semibold">
              Transparent Architecture
            </span>
            <h2 className="mt-2 font-headline text-headline-lg text-slate-900">
              Three Synchronized Panels. Zero Drift.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                title: '1. Media & Preset Browser',
                desc: 'Upload, search, preview, rename, and safely delete clips with automatic reference cleanup.',
                badge: 'Real FFprobe Metadata',
              },
              {
                title: '2. Frame-Synced Monitor',
                desc: 'Seek with the ruler, step frames with Left/Right keys, switch speeds, and control monitor loudness.',
                badge: 'Video + Audio Pool Sync',
              },
              {
                title: '3. Context Inspector',
                desc: 'Edit clip Contrast, Saturation, Scale, Export Gain (dB), and Fade In/Out with instant undo.',
                badge: 'FFmpeg Export Ready',
              },
            ].map((col) => (
              <div key={col.title} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <span className="inline-block px-2.5 py-1 rounded bg-teal-50 text-teal-800 font-mono text-[10px] font-semibold">
                  {col.badge}
                </span>
                <h3 className="mt-3 font-headline text-title-lg text-slate-900">{col.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{col.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Track Translation & 5 Creator Use Cases */}
      <section className="py-16 px-4 sm:px-6 bg-surface border-b border-outline">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <span className="font-mono text-xs text-primary uppercase">AI Track Translation</span>
            <h2 className="mt-2 font-headline text-headline-lg text-on-surface">
              Natural Language Briefs Translated Into Timeline Operations
            </h2>
            <p className="mt-3 text-body-md text-on-surface-variant">
              Powered server-side by Gemini, editing plans inspect your actual timeline clips before suggesting non-destructive LUTs, cuts, and audio passes.
            </p>
            <button
              type="button"
              onClick={() => navigate('/ai-assistant')}
              className="mt-5 px-4 py-2 rounded-lg border border-primary/50 bg-primary-container text-on-primary-container font-label text-label-md font-semibold"
            >
              Open AI Editing Assistant →
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {USE_CASES.map((uc) => (
              <div key={uc.role} className="p-4 rounded-xl border border-outline bg-surface-container-low">
                <span className="font-mono text-[10px] text-secondary uppercase">{uc.role}</span>
                <p className="mt-1.5 font-label text-label-md text-on-surface">{uc.headline}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Side-by-Side Pricing & FAQ */}
      <section id="pricing" className="py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-headline text-headline-md text-on-surface">Studio Plans</h2>
              <button
                type="button"
                onClick={() => setAnnualBilling((a) => !a)}
                className="px-3 py-1 rounded-lg border border-outline bg-surface font-mono text-[11px] text-primary"
              >
                {annualBilling ? 'Annual (Save 20%)' : 'Monthly Billing'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl border border-outline bg-surface flex flex-col justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-on-surface-variant">CREATOR</span>
                  <div className="mt-2 font-headline text-3xl font-bold text-on-surface">
                    $0 <span className="text-xs font-normal text-on-surface-variant">/ local studio</span>
                  </div>
                  <p className="mt-2 text-body-sm text-on-surface-variant">
                    Unlimited blank projects, 9-track editor, local FFmpeg exports.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/new-project')}
                  className="w-full py-2 rounded-lg border border-outline bg-surface-container-low hover:border-primary font-label text-label-md text-on-surface"
                >
                  Start Free
                </button>
              </div>

              <div className="p-5 rounded-xl border border-primary bg-surface flex flex-col justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-primary">STUDIO PRO</span>
                  <div className="mt-2 font-headline text-3xl font-bold text-on-surface">
                    ${annualBilling ? 19 : 24}{' '}
                    <span className="text-xs font-normal text-on-surface-variant">/ mo</span>
                  </div>
                  <p className="mt-2 text-body-sm text-on-surface-variant">
                    ProRes 422 mezzanine, Gemini Director batch passes, team review links.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/onboarding')}
                  className="w-full py-2 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold"
                >
                  Configure Workspace →
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <h2 className="font-headline text-headline-md text-on-surface mb-4">
              Frequently Asked Questions
            </h2>
            <div className="flex flex-col gap-2.5">
              {FAQ_ITEMS.map((item, idx) => (
                <div key={item.q} className="rounded-xl border border-outline bg-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 font-label text-label-md text-on-surface"
                  >
                    <span>{item.q}</span>
                    <span className="material-symbols-outlined text-[18px] text-primary">
                      {openFaq === idx ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {openFaq === idx && (
                    <div className="px-4 pb-3.5 text-body-sm text-on-surface-variant leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5-Column Footer */}
      <footer className="border-t border-outline bg-surface-container-low py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8">
          <div className="col-span-2 sm:col-span-1">
            <SeaWhaleLogo size={28} showWordmark />
            <p className="mt-3 text-xs text-on-surface-variant leading-relaxed">
              Deep-ocean creative suite for precision non-linear video editing and mastering.
            </p>
          </div>
          {[
            {
              heading: 'Studio',
              links: [
                { label: 'Dashboard', route: '/dashboard' as const },
                { label: 'Video Editor', route: '/editor' as const },
                { label: 'Media Library', route: '/media' as const },
              ],
            },
            {
              heading: 'Intelligence',
              links: [
                { label: 'AI Assistant', route: '/ai-assistant' as const },
                { label: 'Video Analysis', route: '/analysis' as const },
                { label: 'Brand Identity', route: '/brand' as const },
              ],
            },
            {
              heading: 'Mastering',
              links: [
                { label: 'Export Video', route: '/export' as const },
                { label: 'Render Queue', route: '/render-queue' as const },
                { label: 'Version History', route: '/versions' as const },
              ],
            },
            {
              heading: 'Workspace',
              links: [
                { label: 'Team Workspace', route: '/team' as const },
                { label: 'Settings', route: '/settings' as const },
                { label: 'Sign In', route: '/auth' as const },
              ],
            },
          ].map((col) => (
            <div key={col.heading}>
              <h3 className="font-mono text-xs uppercase text-on-surface mb-3">{col.heading}</h3>
              <ul className="flex flex-col gap-2">
                {col.links.map((lk) => (
                  <li key={lk.label}>
                    <button
                      type="button"
                      onClick={() => navigate(lk.route)}
                      className="text-xs text-on-surface-variant hover:text-primary transition-colors"
                    >
                      {lk.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
};
