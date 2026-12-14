import type {
  MediaAsset,
  ProjectVersionItem,
  StudioProject,
  TimelineClip,
  TrackConfig,
} from '../types/seawhale';

export const STITCH_IMAGES = {
  thumbBrollStudio:
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0E3440"/><stop offset="55%" stop-color="#226873"/><stop offset="100%" stop-color="#D96B43"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><path d="M0 190 Q120 140 250 185 T480 165 L480 270 L0 270 Z" fill="#07151D" opacity="0.72"/></svg>`
    ),
  mountainVlogHero:
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><defs><linearGradient id="sky" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="#0A2330"/><stop offset="52%" stop-color="#286773"/><stop offset="100%" stop-color="#E27651"/></linearGradient></defs><rect width="960" height="540" fill="url(#sky)"/><circle cx="720" cy="140" r="64" fill="#FFD6B0" opacity="0.28"/><path d="M0 400 L180 245 L330 340 L520 175 L730 355 L860 270 L960 360 L960 540 L0 540 Z" fill="#0A1B24"/><path d="M0 450 Q260 385 520 440 T960 415 L960 540 L0 540 Z" fill="#061017" opacity="0.88"/></svg>`
    ),
};

export function createDefaultTracks(): TrackConfig[] {
  return [
    { id: 'T2', label: 'T2 Captions', kind: 'text', visible: true, muted: false, solo: false, locked: false },
    { id: 'T1', label: 'T1 Titles', kind: 'text', visible: true, muted: false, solo: false, locked: false },
    { id: 'E1', label: 'E1 Effects / LUT', kind: 'effect', visible: true, muted: false, solo: false, locked: false },
    { id: 'V3', label: 'V3 Overlay', kind: 'video', visible: true, muted: false, solo: false, locked: false },
    { id: 'V2', label: 'V2 B-Roll', kind: 'video', visible: true, muted: false, solo: false, locked: false },
    { id: 'V1', label: 'V1 Main Video', kind: 'video', visible: true, muted: false, solo: false, locked: false },
    { id: 'A1', label: 'A1 Voiceover', kind: 'audio', visible: true, muted: false, solo: false, locked: false },
    { id: 'A2', label: 'A2 Music Bed', kind: 'audio', visible: true, muted: false, solo: false, locked: false },
    { id: 'A3', label: 'A3 SFX', kind: 'audio', visible: true, muted: false, solo: false, locked: false },
  ];
}

export function createBlankProject(overrides?: Partial<StudioProject>): StudioProject {
  return {
    id: overrides?.id || `proj_${Date.now()}`,
    name: overrides?.name || 'Untitled Studio Project',
    description: overrides?.description || 'Blank timeline project ready for imported media.',
    type: overrides?.type || 'Commercial',
    aspectRatio: overrides?.aspectRatio || '16:9',
    resolution: overrides?.resolution || '1080p',
    fps: overrides?.fps || 24,
    duration: '00:00',
    thumbnail: '',
    isDemo: false,
    updatedAt: 'Just now',
    media: [],
    timeline: {
      tracks: createDefaultTracks(),
      clips: [],
      playheadSec: 0,
      zoom: 100,
      snapping: true,
      playbackRate: 1,
      previewVolume: 85,
      previewMuted: false,
    },
    ...overrides,
  };
}

// Strict Priority 2 compliance: default initial project is completely blank with NO fake files or clips.
export const INITIAL_PROJECTS: StudioProject[] = [createBlankProject({ id: 'proj_blank_default' })];

// Optional Showcase Demo — ONLY loaded when the user explicitly clicks "Load Optional Demo Project"
export function createExplicitDemoProject(): StudioProject {
  const demoMedia: MediaAsset[] = [
    {
      id: 'demo_med_1',
      name: 'Demo_Alpine_Ridge_Visual.png',
      kind: 'image',
      duration: '00:08',
      durationSec: 8,
      resolution: '1920x1080',
      fps: '24 fps',
      codec: 'PNG',
      size: '1.2 MB',
      thumbnail: STITCH_IMAGES.mountainVlogHero,
      localUrl: STITCH_IMAGES.mountainVlogHero,
      hasAudio: false,
      addedAt: 'Demo',
    },
    {
      id: 'demo_med_2',
      name: 'Demo_Coastal_LUT_Card.png',
      kind: 'image',
      duration: '00:06',
      durationSec: 6,
      resolution: '1920x1080',
      fps: '24 fps',
      codec: 'PNG',
      size: '0.8 MB',
      thumbnail: STITCH_IMAGES.thumbBrollStudio,
      localUrl: STITCH_IMAGES.thumbBrollStudio,
      hasAudio: false,
      addedAt: 'Demo',
    },
  ];

  const demoClips: TimelineClip[] = [
    {
      id: 'demo_clip_1',
      name: 'Demo_Alpine_Ridge_Visual.png',
      kind: 'image',
      trackId: 'V1',
      sourceMediaId: 'demo_med_1',
      startSec: 0,
      sourceInSec: 0,
      sourceOutSec: 6,
      durationSec: 6,
      maxSourceDurationSec: 30,
      contrast: 108,
      saturation: 112,
      scale: 100,
    },
    {
      id: 'demo_clip_2',
      name: 'Demo_Coastal_LUT_Card.png',
      kind: 'image',
      trackId: 'V2',
      sourceMediaId: 'demo_med_2',
      startSec: 6,
      sourceInSec: 0,
      sourceOutSec: 5,
      durationSec: 5,
      maxSourceDurationSec: 30,
      contrast: 105,
      saturation: 105,
      scale: 100,
    },
    {
      id: 'demo_clip_txt',
      name: 'Opening Slate',
      kind: 'text',
      trackId: 'T1',
      startSec: 0.5,
      sourceInSec: 0,
      sourceOutSec: 4,
      durationSec: 4,
      textContent: 'MOUNTAIN EXPEDITION • REEL 01',
    },
  ];

  return {
    id: `proj_demo_${Date.now()}`,
    name: 'Mountain Travel Vlog (Optional Demo)',
    description: 'Explicitly loaded demo showcase sequence.',
    type: 'Travel',
    aspectRatio: '16:9',
    resolution: '1080p',
    fps: 24,
    duration: '00:11',
    thumbnail: STITCH_IMAGES.mountainVlogHero,
    isDemo: true,
    updatedAt: 'Demo Mode',
    media: demoMedia,
    timeline: {
      tracks: createDefaultTracks(),
      clips: demoClips,
      playheadSec: 0,
      zoom: 120,
      snapping: true,
      playbackRate: 1,
      previewVolume: 85,
      previewMuted: false,
    },
  };
}

export const SAMPLE_TRANSCRIPT_SEGMENTS = [
  { tc: '00:00:01', speaker: 'Narrator', text: 'Dawn broke over the ridge before the mist cleared from the valley.' },
  { tc: '00:00:06', speaker: 'Narrator', text: 'We switched to the anamorphic prime to capture the slate coastline below.' },
];

export const INITIAL_VERSIONS: ProjectVersionItem[] = [
  { id: 'ver_1', version: 'v1.0', label: 'Blank Project Initialized', author: 'Studio Owner', timestamp: 'Just now', isCurrent: true },
];

export const FILTER_LUTS: Array<{ id: number; name: string; cat: string; css: string; pro: boolean }> = [
  { id: 1, name: 'Clean Rec.709', cat: 'Cinematic', css: 'none', pro: false },
  { id: 2, name: 'Teal & Slate', cat: 'Cinematic', css: 'contrast(1.08) saturate(1.12) hue-rotate(-6deg)', pro: false },
  { id: 3, name: 'Pacific Gold', cat: 'Travel', css: 'sepia(0.18) saturate(1.22) contrast(1.06)', pro: false },
  { id: 4, name: 'Kodak 2383 Print', cat: 'Film', css: 'contrast(1.15) saturate(1.08) brightness(0.97)', pro: true },
  { id: 5, name: 'Deep Trench Noir', cat: 'Black & White', css: 'grayscale(1) contrast(1.25)', pro: false },
  { id: 6, name: 'Warm Portra 400', cat: 'Portrait', css: 'sepia(0.12) saturate(1.14) brightness(1.03)', pro: true },
  { id: 7, name: 'Arctic Fog', cat: 'Moody', css: 'contrast(0.94) saturate(0.82) brightness(1.02)', pro: false },
  { id: 8, name: 'Coral Sunset', cat: 'Travel', css: 'saturate(1.28) contrast(1.08) sepia(0.1)', pro: false },
  { id: 9, name: 'Nordic Teal', cat: 'Moody', css: 'contrast(1.12) saturate(0.92) hue-rotate(8deg)', pro: true },
  { id: 10, name: 'Silver Halide', cat: 'Black & White', css: 'grayscale(1) contrast(1.12) brightness(1.04)', pro: false },
  { id: 11, name: 'Velvia Vivid', cat: 'Film', css: 'saturate(1.34) contrast(1.1)', pro: true },
  { id: 12, name: 'Soft Skin Glow', cat: 'Portrait', css: 'brightness(1.05) contrast(0.96) saturate(1.06)', pro: false },
];

export const TEXT_STYLES = [
  { name: 'Editorial Lower Third', sample: 'DIRECTOR CUT • SCENE 01', cls: 'font-headline text-xs tracking-wider text-on-surface' },
  { name: 'Bold Impact Title', sample: 'OPENING SEQUENCE', cls: 'font-headline text-sm font-extrabold uppercase text-secondary' },
  { name: 'Clean Subtitle Pill', sample: 'Spoken dialogue caption', cls: 'font-label text-xs text-on-primary-container' },
  { name: 'Mono Timecode Slate', sample: 'TC 00:00:04:12', cls: 'font-mono text-xs text-primary' },
  { name: 'Minimal Serif Note', sample: 'Chapter I — Coastline', cls: 'font-headline text-xs italic text-on-surface' },
  { name: 'Kinetic Tagline', sample: 'SHOT ON LOCATION', cls: 'font-mono text-[11px] uppercase tracking-widest text-warning' },
];

export const TRANSITION_PRESETS = [
  { name: 'Cross Dissolve', dur: '0.6s' },
  { name: 'Film Dip to Black', dur: '0.8s' },
  { name: 'Directional Whip', dur: '0.4s' },
  { name: 'Ocean Luma Wipe', dur: '0.7s' },
  { name: 'Flash Frame Cut', dur: '0.3s' },
  { name: 'Soft Zoom Blur', dur: '0.5s' },
];

export const EFFECT_PRESETS = [
  { name: '35mm Halation Glow', css: 'contrast(1.08) saturate(1.15) brightness(1.02)' },
  { name: 'Anamorphic Flare', css: 'contrast(1.14) saturate(1.2)' },
  { name: 'Subtle Film Grain', css: 'contrast(1.04) saturate(0.95)' },
  { name: 'Deep Vignette', css: 'brightness(0.92) contrast(1.16)' },
];

export const STICKER_PRESETS = [
  { name: 'REC Badge', icon: 'fiber_manual_record' },
  { name: '4K Master', icon: '4k' },
  { name: 'Chapter Pin', icon: 'bookmark' },
  { name: 'Sound On', icon: 'volume_up' },
  { name: 'Location Tag', icon: 'location_on' },
  { name: 'Star Highlight', icon: 'star' },
];

export const OVERLAY_PRESETS = [
  { name: 'Teal Horizon Gradient', background: 'linear-gradient(135deg, rgba(63,146,153,0.45), rgba(7,16,22,0.85))' },
  { name: 'Coral Edge Leak', background: 'linear-gradient(120deg, rgba(255,107,74,0.42), transparent 65%)' },
  { name: '2.39:1 Letterbox', background: 'linear-gradient(180deg, #000 14%, transparent 15%, transparent 85%, #000 86%)' },
  { name: 'Warm Sun Flare', background: 'radial-gradient(circle at 80% 20%, rgba(245,166,35,0.45), transparent 60%)' },
];

export const AUDIO_STEMS = [
  { name: 'Reference: Deep Horizon Pad', dur: '01:24' },
  { name: 'Reference: Coastal Wind Room Tone', dur: '00:48' },
  { name: 'Reference: Sub Bass Impact Hit', dur: '00:04' },
];

export const MOTION_PRESETS = [
  { name: 'Slow Push In', path: 'M6 22 Q 28 20 54 6' },
  { name: 'Ease Out Drift', path: 'M6 20 C 20 6, 40 6, 54 14' },
  { name: 'Parallax Pan', path: 'M6 14 L 54 14' },
  { name: 'Snap Zoom', path: 'M6 24 L 28 22 L 34 6 L 54 6' },
];
