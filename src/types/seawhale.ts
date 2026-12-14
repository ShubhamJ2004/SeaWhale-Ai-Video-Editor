export type AppRoute =
  | '/'
  | '/dashboard'
  | '/projects'
  | '/new-project'
  | '/editor'
  | '/ai-assistant'
  | '/media'
  | '/analysis'
  | '/render-queue'
  | '/export'
  | '/versions'
  | '/team'
  | '/settings'
  | '/auth'
  | '/onboarding'
  | '/brand';

export type TrackId = 'T2' | 'T1' | 'E1' | 'V3' | 'V2' | 'V1' | 'A1' | 'A2' | 'A3';

export interface TrackConfig {
  id: TrackId;
  label: string;
  kind: 'text' | 'effect' | 'video' | 'audio';
  visible: boolean;
  muted: boolean;
  solo: boolean;
  locked: boolean;
}

export interface MediaAsset {
  id: string;
  projectId?: string;
  name: string;
  kind: 'video' | 'audio' | 'image';
  duration: string;
  durationSec: number;
  resolution: string;
  fps: string;
  codec: string;
  size: string;
  sizeBytes?: number;
  thumbnail: string;
  localUrl?: string;
  hasAudio: boolean;
  waveformPeaks?: number[];
  addedAt: string;
}

export interface TimelineClip {
  id: string;
  name: string;
  kind: 'video' | 'audio' | 'image' | 'text' | 'effect' | 'overlay' | 'transition';
  trackId: TrackId;
  sourceMediaId?: string;
  startSec: number;
  sourceInSec: number;
  sourceOutSec: number;
  durationSec: number;
  maxSourceDurationSec?: number;
  muted?: boolean;
  exportGainDb?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  contrast?: number;
  saturation?: number;
  scale?: number;
  filterName?: string;
  filterCss?: string;
  textContent?: string;
  motionPreset?: string;
  transitionName?: string;
  transitionDurationSec?: number;
}

export interface ProjectTimelineState {
  tracks: TrackConfig[];
  clips: TimelineClip[];
  playheadSec: number;
  zoom: number;
  snapping: boolean;
  playbackRate: number;
  previewVolume: number;
  previewMuted: boolean;
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  type: 'YouTube' | 'Commercial' | 'Podcast' | 'Reel' | 'Travel';
  aspectRatio: '16:9' | '9:16' | '1:1' | '4:5';
  resolution: '720p' | '1080p' | '4K';
  fps: 24 | 30 | 60;
  duration: string;
  thumbnail: string;
  isDemo?: boolean;
  updatedAt: string;
  media: MediaAsset[];
  timeline: ProjectTimelineState;
}

export interface RenderJobItem {
  id: string;
  projectId?: string;
  projectName: string;
  format: 'MP4' | 'MOV' | 'WebM';
  resolution: string;
  fps: number;
  codec: string;
  status: 'queued' | 'rendering' | 'completed' | 'failed' | 'cancelled' | 'requires_worker';
  progress: number;
  eta: string;
  note: string;
  createdAt: string;
  outputUrl?: string;
  outputSize?: string;
  outputDurationSec?: number;
}

export interface AiOperation {
  id: string;
  track: string;
  timecode: string;
  title: string;
  details: string;
  tool: string;
  confidence: string;
  args?: Record<string, unknown>;
  accepted: boolean;
}

export interface ProjectVersionItem {
  id: string;
  version: string;
  label: string;
  author: string;
  timestamp: string;
  isCurrent?: boolean;
}

export interface IntegrationStatus {
  geminiConfigured: boolean;
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  storageMode: string;
  renderWorkerMode: string;
}
