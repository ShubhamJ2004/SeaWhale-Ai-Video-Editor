import fs from 'fs';
import path from 'path';
import type { StudioProject, TrackConfig } from '../../src/types/seawhale.ts';
import { STORAGE_ROOT } from './mediaService.ts';

const PROJECTS_PATH = path.join(STORAGE_ROOT, 'projects.json');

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

export function createBlankProject(params?: Partial<StudioProject>): StudioProject {
  return {
    id: params?.id || `proj_${Date.now()}`,
    name: params?.name || 'Untitled Studio Project',
    description: params?.description || 'Blank timeline project ready for imported media.',
    type: params?.type || 'Commercial',
    aspectRatio: params?.aspectRatio || '16:9',
    resolution: params?.resolution || '1080p',
    fps: params?.fps || 24,
    duration: '00:00',
    thumbnail: '',
    isDemo: Boolean(params?.isDemo),
    updatedAt: 'Just now',
    media: params?.media || [],
    timeline: params?.timeline || {
      tracks: createDefaultTracks(),
      clips: [],
      playheadSec: 0,
      zoom: 100,
      snapping: true,
      playbackRate: 1,
      previewVolume: 85,
      previewMuted: false,
    },
  };
}

export function listStoredProjects(): StudioProject[] {
  try {
    if (!fs.existsSync(PROJECTS_PATH)) {
      const initial = [createBlankProject({ id: 'proj_blank_default' })];
      fs.writeFileSync(PROJECTS_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const parsed = JSON.parse(fs.readFileSync(PROJECTS_PATH, 'utf8'));
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback
  }
  const initial = [createBlankProject({ id: 'proj_blank_default' })];
  fs.writeFileSync(PROJECTS_PATH, JSON.stringify(initial, null, 2), 'utf8');
  return initial;
}

export function saveStoredProjects(projects: StudioProject[]): void {
  fs.writeFileSync(PROJECTS_PATH, JSON.stringify(projects, null, 2), 'utf8');
}

export function upsertStoredProject(project: StudioProject): StudioProject {
  const all = listStoredProjects();
  const idx = all.findIndex((p) => p.id === project.id);
  if (idx >= 0) {
    all[idx] = project;
  } else {
    all.unshift(project);
  }
  saveStoredProjects(all);
  return project;
}

export function deleteStoredProject(id: string): void {
  const all = listStoredProjects().filter((p) => p.id !== id);
  if (all.length === 0) {
    all.push(createBlankProject({ id: 'proj_blank_default' }));
  }
  saveStoredProjects(all);
}
