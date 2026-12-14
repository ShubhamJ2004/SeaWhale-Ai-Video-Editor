import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createBlankProject,
  createExplicitDemoProject,
  INITIAL_PROJECTS,
  INITIAL_VERSIONS,
} from '../data/assets';
import {
  deleteTimelineClips,
  isTrackCompatible,
  moveTimelineClip,
  splitTimelineAtPlayhead,
  trimTimelineClip,
} from '../engine/timeline';
import type {
  AiOperation,
  AppRoute,
  IntegrationStatus,
  MediaAsset,
  ProjectTimelineState,
  ProjectVersionItem,
  RenderJobItem,
  StudioProject,
  TimelineClip,
  TrackId,
} from '../types/seawhale';

export { isTrackCompatible };

function formatDurationMMSS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function normalizeRoute(pathName: string): AppRoute {
  const valid: AppRoute[] = [
    '/',
    '/dashboard',
    '/projects',
    '/new-project',
    '/editor',
    '/ai-assistant',
    '/media',
    '/analysis',
    '/render-queue',
    '/export',
    '/versions',
    '/team',
    '/settings',
    '/auth',
    '/onboarding',
    '/brand',
  ];
  return valid.includes(pathName as AppRoute) ? (pathName as AppRoute) : '/';
}

interface UploadProgressState {
  fileName: string;
  percent: number;
}

interface StudioContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  toast: string | null;
  showToast: (msg: string) => void;

  projects: StudioProject[];
  activeProject: StudioProject;
  setActiveProjectId: (id: string) => void;
  createProject: (params: {
    name: string;
    description?: string;
    type?: StudioProject['type'];
    aspectRatio?: StudioProject['aspectRatio'];
    resolution?: StudioProject['resolution'];
    fps?: StudioProject['fps'];
  }) => Promise<StudioProject>;
  loadDemoProject: () => Promise<StudioProject>;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => Promise<void>;

  mediaAssets: MediaAsset[];
  uploadProgress: UploadProgressState | null;
  uploadMediaFiles: (files: FileList | File[]) => Promise<MediaAsset[]>;
  renameMediaAsset: (mediaId: string, name: string) => Promise<void>;
  getMediaClipUsageCount: (mediaId: string) => number;
  deleteMediaAsset: (mediaId: string, removeClips?: boolean) => Promise<void>;

  timeline: ProjectTimelineState;
  selectedClipIds: string[];
  setSelectedClipIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectClip: (clipId: string, multi?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  undoTimeline: () => void;
  redoTimeline: () => void;
  recordUndoCheckpoint: () => void;

  addClipFromMedia: (media: MediaAsset, preferredTrackId?: TrackId, startSec?: number) => void;
  addPresetClip: (preset: Partial<TimelineClip> & { kind: TimelineClip['kind']; name: string; trackId: TrackId }) => void;
  moveClip: (clipId: string, startSec: number, trackId?: TrackId, saveUndo?: boolean) => void;
  trimClip: (clipId: string, edge: 'left' | 'right', targetSec: number, saveUndo?: boolean) => void;
  splitClipAtPlayhead: (explicitClipId?: string) => void;
  deleteSelectedClips: () => void;
  duplicateSelectedClips: () => void;
  updateClipProps: (clipId: string, patch: Partial<TimelineClip>) => void;
  toggleTrackProp: (trackId: TrackId, prop: 'visible' | 'muted' | 'solo' | 'locked') => void;
  setPlayheadSec: (sec: number) => void;
  setTimelineZoom: (zoom: number) => void;
  setSnapping: (snapping: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setPreviewVolume: (vol: number) => void;
  setPreviewMuted: (muted: boolean) => void;

  activeFilterCss: string;
  activeFilterName: string;
  setActiveFilter: (css: string, name: string) => void;

  aiOperations: AiOperation[];
  setAiOperations: React.Dispatch<React.SetStateAction<AiOperation[]>>;

  renderJobs: RenderJobItem[];
  dispatchRenderJob: (params: {
    projectName: string;
    format: RenderJobItem['format'];
    resolution: string;
    fps: number;
    codec: string;
  }) => Promise<{ ok: boolean; reason: string; job?: RenderJobItem }>;
  cancelRenderJob: (jobId: string) => Promise<void>;
  retryRenderJob: (jobId: string) => Promise<void>;

  versions: ProjectVersionItem[];
  createVersionSnapshot: (label: string) => void;

  integrations: IntegrationStatus | null;
  refreshIntegrations: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => normalizeRoute(window.location.pathname));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [projects, setProjects] = useState<StudioProject[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectIdState] = useState<string>(INITIAL_PROJECTS[0].id);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<TimelineClip[][]>([]);
  const [redoStack, setRedoStack] = useState<TimelineClip[][]>([]);

  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);
  const [activeFilterCss, setActiveFilterCss] = useState('none');
  const [activeFilterName, setActiveFilterName] = useState('Clean Rec.709');
  const [aiOperations, setAiOperations] = useState<AiOperation[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJobItem[]>([]);
  const [versions, setVersions] = useState<ProjectVersionItem[]>(INITIAL_VERSIONS);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshIntegrations = useCallback(async () => {
    try {
      const resp = await fetch('/api/integrations');
      const data = await resp.json();
      if (data?.ok) setIntegrations(data.integrations);
    } catch {
      // ignore offline probe
    }
  }, []);

  // Hydrate persisted projects, render jobs, and integrations on mount
  useEffect(() => {
    void refreshIntegrations();
    fetch('/api/projects')
      .then(async (response) => {
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(`Projects API returned ${contentType || 'a non-JSON response'} (HTTP ${response.status}).`);
        }
        return response.json();
      })
      .then(async (data) => {
        if (!data?.ok || !Array.isArray(data.projects)) return;

        // Optional demo projects must never become the automatic startup workspace.
        const persistedProjects = data.projects as StudioProject[];
        const firstRealProject = persistedProjects.find((project) => !project.isDemo);
        if (firstRealProject) {
          setProjects(persistedProjects);
          setActiveProjectIdState(firstRealProject.id);
          return;
        }

        // If storage only contains an explicitly loaded demo, keep it in the library
        // but create and select a clean blank project for the next editing session.
        const blank = createBlankProject();
        const nextProjects = [blank, ...persistedProjects];
        setProjects(nextProjects);
        setActiveProjectIdState(blank.id);
        try {
          await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(blank),
          });
        } catch {
          // The in-memory blank workspace remains usable when persistence is offline.
        }
      })
      .catch((error) => {
        console.error('[SeaWhale] Could not hydrate projects:', error);
      });

    fetch('/api/render/jobs')
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && Array.isArray(data.jobs)) {
          setRenderJobs(data.jobs);
        }
      })
      .catch(() => {});
  }, [refreshIntegrations]);

  // Poll active render jobs
  useEffect(() => {
    const hasActive = renderJobs.some((j) => j.status === 'queued' || j.status === 'rendering');
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      fetch('/api/render/jobs')
        .then((r) => r.json())
        .then((data) => {
          if (data?.ok && Array.isArray(data.jobs)) {
            setRenderJobs(data.jobs);
          }
        })
        .catch(() => {});
    }, 900);
    return () => window.clearInterval(timer);
  }, [renderJobs]);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0] || INITIAL_PROJECTS[0];
  }, [activeProjectId, projects]);

  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;

  const persistProject = useCallback((proj: StudioProject) => {
    fetch(`/api/projects/${encodeURIComponent(proj.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proj),
    }).catch(() => {});
  }, []);

  const persistTimerRef = useRef<number | null>(null);
  const updateActiveProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject) => {
      setProjects((prevList) =>
        prevList.map((p) => {
          if (p.id !== activeProjectRef.current.id) return p;
          const updated = updater(p);
          const endSec = updated.timeline.clips.length
            ? Math.max(...updated.timeline.clips.map((c) => c.startSec + c.durationSec))
            : 0;
          const finalized: StudioProject = {
            ...updated,
            duration: formatDurationMMSS(endSec),
            updatedAt: 'Just now',
          };
          if (persistTimerRef.current) window.clearTimeout(persistTimerRef.current);
          persistTimerRef.current = window.setTimeout(() => persistProject(finalized), 350);
          return finalized;
        })
      );
    },
    [persistProject]
  );

  const setActiveProjectId = useCallback((id: string) => {
    setActiveProjectIdState(id);
    setSelectedClipIds([]);
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const createProject: StudioContextValue['createProject'] = useCallback(
    async (params) => {
      const blank = createBlankProject({
        id: `proj_${Date.now()}`,
        name: params.name,
        description: params.description,
        type: params.type,
        aspectRatio: params.aspectRatio,
        resolution: params.resolution,
        fps: params.fps,
      });
      setProjects((prev) => [blank, ...prev]);
      setActiveProjectId(blank.id);

      try {
        const resp = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(blank),
        });
        const data = await resp.json();
        if (data?.ok && data.project) {
          setProjects((prev) => prev.map((p) => (p.id === blank.id ? data.project : p)));
          return data.project;
        }
      } catch {
        // local state kept
      }
      return blank;
    },
    [setActiveProjectId]
  );

  const loadDemoProject = useCallback(async () => {
    const demo = createExplicitDemoProject();
    setProjects((prev) => [demo, ...prev.filter((p) => !p.isDemo)]);
    setActiveProjectId(demo.id);
    try {
      await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(demo),
      });
    } catch {
      // ignore
    }
    showToast('Loaded optional demo project');
    return demo;
  }, [setActiveProjectId, showToast]);

  const duplicateProject = useCallback(
    (id: string) => {
      const src = projects.find((p) => p.id === id);
      if (!src) return;
      const copy: StudioProject = {
        ...JSON.parse(JSON.stringify(src)),
        id: `proj_${Date.now()}`,
        name: `${src.name} (Copy)`,
        updatedAt: 'Just now',
      };
      setProjects((prev) => [copy, ...prev]);
      persistProject(copy);
      showToast(`Duplicated "${src.name}"`);
    },
    [persistProject, projects, showToast]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (next.length === 0) next.push(createBlankProject({ id: 'proj_blank_default' }));
        if (activeProjectRef.current.id === id) {
          setActiveProjectIdState(next[0].id);
        }
        return next;
      });
      await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      showToast('Project deleted');
    },
    [showToast]
  );

  const uploadMediaFiles = useCallback(
    async (filesInput: FileList | File[]): Promise<MediaAsset[]> => {
      const files = Array.from(filesInput);
      const uploaded: MediaAsset[] = [];
      const projId = activeProjectRef.current.id;

      for (const file of files) {
        setUploadProgress({ fileName: file.name, percent: 5 });
        const asset = await new Promise<MediaAsset | null>((resolve) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `/api/media/upload?projectId=${encodeURIComponent(projId)}`);
          xhr.setRequestHeader('x-project-id', projId);
          xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
          xhr.setRequestHeader('x-mime-type', file.type || 'application/octet-stream');

          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.min(95, Math.round((ev.loaded / ev.total) * 90));
              setUploadProgress({ fileName: file.name, percent: pct });
            }
          };

          xhr.onload = () => {
            try {
              const json = JSON.parse(xhr.responseText);
              if (xhr.status >= 200 && xhr.status < 300 && json?.ok && json.asset) {
                setUploadProgress({ fileName: file.name, percent: 100 });
                resolve(json.asset);
                return;
              }
              showToast(json?.error || `Failed to upload ${file.name}`);
            } catch {
              showToast(`Failed to upload ${file.name}`);
            }
            resolve(null);
          };

          xhr.onerror = () => {
            showToast(`Network error uploading ${file.name}`);
            resolve(null);
          };

          xhr.send(file);
        });

        if (asset) {
          uploaded.push(asset);
          updateActiveProject((prev) => ({
            ...prev,
            thumbnail: prev.thumbnail || asset.thumbnail,
            media: [...prev.media, asset],
          }));
        }
      }

      setUploadProgress(null);
      if (uploaded.length > 0) {
        showToast(`Imported ${uploaded.length} media file(s)`);
      }
      return uploaded;
    },
    [showToast, updateActiveProject]
  );

  const renameMediaAsset = useCallback(
    async (mediaId: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      updateActiveProject((prev) => ({
        ...prev,
        media: prev.media.map((m) => (m.id === mediaId ? { ...m, name: clean } : m)),
        timeline: {
          ...prev.timeline,
          clips: prev.timeline.clips.map((c) =>
            c.sourceMediaId === mediaId ? { ...c, name: clean } : c
          ),
        },
      }));
      await fetch(`/api/media/${encodeURIComponent(mediaId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      }).catch(() => {});
      showToast(`Renamed media to "${clean}"`);
    },
    [showToast, updateActiveProject]
  );

  const getMediaClipUsageCount = useCallback(
    (mediaId: string) => {
      return activeProject.timeline.clips.filter((c) => c.sourceMediaId === mediaId).length;
    },
    [activeProject.timeline.clips]
  );

  const deleteMediaAsset = useCallback(
    async (mediaId: string, removeClips = true) => {
      updateActiveProject((prev) => {
        const nextClips = removeClips
          ? prev.timeline.clips.filter((c) => c.sourceMediaId !== mediaId)
          : prev.timeline.clips;
        return {
          ...prev,
          media: prev.media.filter((m) => m.id !== mediaId),
          timeline: {
            ...prev.timeline,
            clips: nextClips,
          },
        };
      });
      setSelectedClipIds([]);
      await fetch(`/api/media/${encodeURIComponent(mediaId)}`, { method: 'DELETE' }).catch(() => {});
      showToast('Deleted media and updated timeline references');
    },
    [showToast, updateActiveProject]
  );

  const recordUndoCheckpoint = useCallback(() => {
    const snap: TimelineClip[] = JSON.parse(JSON.stringify(activeProjectRef.current.timeline.clips));
    setUndoStack((prev) => [...prev.slice(-39), snap]);
    setRedoStack([]);
  }, []);

  const undoTimeline = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const currentSnap: TimelineClip[] = JSON.parse(
        JSON.stringify(activeProjectRef.current.timeline.clips)
      );
      setRedoStack((r) => [...r, currentSnap]);
      updateActiveProject((proj) => ({
        ...proj,
        timeline: { ...proj.timeline, clips: last },
      }));
      setSelectedClipIds([]);
      showToast('Undid timeline change');
      return prev.slice(0, -1);
    });
  }, [showToast, updateActiveProject]);

  const redoTimeline = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      const currentSnap: TimelineClip[] = JSON.parse(
        JSON.stringify(activeProjectRef.current.timeline.clips)
      );
      setUndoStack((u) => [...u, currentSnap]);
      updateActiveProject((proj) => ({
        ...proj,
        timeline: { ...proj.timeline, clips: next },
      }));
      setSelectedClipIds([]);
      showToast('Redid timeline change');
      return prev.slice(0, -1);
    });
  }, [showToast, updateActiveProject]);

  const selectClip = useCallback((clipId: string, multi = false) => {
    if (multi) {
      setSelectedClipIds((prev) =>
        prev.includes(clipId) ? prev.filter((id) => id !== clipId) : [...prev, clipId]
      );
    } else {
      setSelectedClipIds([clipId]);
    }
  }, []);

  const addClipFromMedia = useCallback(
    (media: MediaAsset, preferredTrackId?: TrackId, explicitStartSec?: number) => {
      let targetTrack: TrackId =
        preferredTrackId && isTrackCompatible(media.kind, preferredTrackId)
          ? preferredTrackId
          : media.kind === 'audio'
            ? 'A1'
            : 'V1';

      const trackCfg = activeProjectRef.current.timeline.tracks.find((t) => t.id === targetTrack);
      if (trackCfg?.locked) {
        showToast(`Track ${targetTrack} is locked`);
        return;
      }

      recordUndoCheckpoint();
      const dur = Math.max(0.5, media.durationSec || (media.kind === 'image' ? 5 : 5));
      const sameTrackClips = activeProjectRef.current.timeline.clips.filter(
        (c) => c.trackId === targetTrack
      );
      const trackEnd = sameTrackClips.length
        ? Math.max(...sameTrackClips.map((c) => c.startSec + c.durationSec))
        : 0;
      const startSec = explicitStartSec !== undefined ? Math.max(0, explicitStartSec) : trackEnd;

      const newClip: TimelineClip = {
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: media.name,
        kind: media.kind,
        trackId: targetTrack,
        sourceMediaId: media.id,
        startSec,
        sourceInSec: 0,
        sourceOutSec: dur,
        durationSec: dur,
        maxSourceDurationSec: media.kind === 'image' ? 60 : dur,
        exportGainDb: 0,
        fadeInSec: 0,
        fadeOutSec: 0,
        contrast: 100,
        saturation: 100,
        scale: 100,
      };

      updateActiveProject((prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          clips: [...prev.timeline.clips, newClip],
        },
      }));
      setSelectedClipIds([newClip.id]);
      showToast(`Added "${media.name}" to ${targetTrack}`);
    },
    [recordUndoCheckpoint, showToast, updateActiveProject]
  );

  const addPresetClip: StudioContextValue['addPresetClip'] = useCallback(
    (preset) => {
      recordUndoCheckpoint();
      const dur = Math.max(0.5, preset.durationSec || 4);
      const startSec = preset.startSec ?? activeProjectRef.current.timeline.playheadSec;
      const newClip: TimelineClip = {
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: preset.name,
        kind: preset.kind,
        trackId: preset.trackId,
        startSec,
        sourceInSec: 0,
        sourceOutSec: dur,
        durationSec: dur,
        ...preset,
      };
      updateActiveProject((prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          clips: [...prev.timeline.clips, newClip],
        },
      }));
      setSelectedClipIds([newClip.id]);
      showToast(`Added ${preset.name} on ${preset.trackId}`);
    },
    [recordUndoCheckpoint, showToast, updateActiveProject]
  );

  const moveClip = useCallback(
    (clipId: string, startSec: number, trackId?: TrackId, saveUndo = true) => {
      if (saveUndo) recordUndoCheckpoint();
      updateActiveProject((prev) => ({
        ...prev,
        timeline: moveTimelineClip(prev.timeline, clipId, startSec, trackId),
      }));
    },
    [recordUndoCheckpoint, updateActiveProject]
  );

  const trimClip = useCallback(
    (clipId: string, edge: 'left' | 'right', targetSec: number, saveUndo = true) => {
      if (saveUndo) recordUndoCheckpoint();
      updateActiveProject((prev) => ({
        ...prev,
        timeline: trimTimelineClip(prev.timeline, clipId, edge, targetSec),
      }));
    },
    [recordUndoCheckpoint, updateActiveProject]
  );

  const splitClipAtPlayhead = useCallback(
    (explicitClipId?: string) => {
      const currentTimeline = activeProjectRef.current.timeline;
      const result = splitTimelineAtPlayhead(currentTimeline, selectedClipIds, explicitClipId);
      if (result.rightClipIds.length === 0) {
        showToast('Move playhead inside an unlocked clip to split');
        return;
      }

      recordUndoCheckpoint();
      updateActiveProject((prev) => ({ ...prev, timeline: result.timeline }));
      setSelectedClipIds(result.rightClipIds);
      showToast(`Split ${result.rightClipIds.length} clip(s) at ${currentTimeline.playheadSec.toFixed(2)}s`);
    },
    [recordUndoCheckpoint, selectedClipIds, showToast, updateActiveProject]
  );

  const deleteSelectedClips = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    recordUndoCheckpoint();
    const removeSet = new Set(selectedClipIds);
    updateActiveProject((prev) => ({
      ...prev,
      timeline: deleteTimelineClips(prev.timeline, [...removeSet]),
    }));
    setSelectedClipIds([]);
    showToast(`Deleted ${removeSet.size} clip(s)`);
  }, [recordUndoCheckpoint, selectedClipIds, showToast, updateActiveProject]);

  const duplicateSelectedClips = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    recordUndoCheckpoint();
    const selSet = new Set(selectedClipIds);
    const clones: TimelineClip[] = [];
    for (const c of activeProjectRef.current.timeline.clips) {
      if (!selSet.has(c.id)) continue;
      clones.push({
        ...c,
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        startSec: Math.round((c.startSec + c.durationSec) * 1000) / 1000,
      });
    }
    if (clones.length === 0) return;
    updateActiveProject((prev) => ({
      ...prev,
      timeline: { ...prev.timeline, clips: [...prev.timeline.clips, ...clones] },
    }));
    setSelectedClipIds(clones.map((c) => c.id));
    showToast(`Duplicated ${clones.length} clip(s)`);
  }, [recordUndoCheckpoint, selectedClipIds, showToast, updateActiveProject]);

  const updateClipProps = useCallback(
    (clipId: string, patch: Partial<TimelineClip>) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          clips: prev.timeline.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
        },
      }));
    },
    [updateActiveProject]
  );

  const toggleTrackProp = useCallback(
    (trackId: TrackId, prop: 'visible' | 'muted' | 'solo' | 'locked') => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          tracks: prev.timeline.tracks.map((t) =>
            t.id === trackId ? { ...t, [prop]: !t[prop] } : t
          ),
        },
      }));
    },
    [updateActiveProject]
  );

  const setPlayheadSec = useCallback(
    (sec: number) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: { ...prev.timeline, playheadSec: Math.max(0, sec) },
      }));
    },
    [updateActiveProject]
  );

  const setTimelineZoom = useCallback(
    (zoom: number) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: { ...prev.timeline, zoom: Math.max(50, Math.min(350, zoom)) },
      }));
    },
    [updateActiveProject]
  );

  const setSnapping = useCallback(
    (snapping: boolean) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: { ...prev.timeline, snapping },
      }));
    },
    [updateActiveProject]
  );

  const setPlaybackRate = useCallback(
    (playbackRate: number) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: { ...prev.timeline, playbackRate },
      }));
    },
    [updateActiveProject]
  );

  const setPreviewVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, vol));
      updateActiveProject((prev) => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          previewVolume: clamped,
          previewMuted: clamped === 0 ? true : false,
        },
      }));
    },
    [updateActiveProject]
  );

  const setPreviewMuted = useCallback(
    (previewMuted: boolean) => {
      updateActiveProject((prev) => ({
        ...prev,
        timeline: { ...prev.timeline, previewMuted },
      }));
    },
    [updateActiveProject]
  );

  const setActiveFilter = useCallback((css: string, name: string) => {
    setActiveFilterCss(css);
    setActiveFilterName(name);
  }, []);

  const dispatchRenderJob: StudioContextValue['dispatchRenderJob'] = useCallback(
    async (params) => {
      const currentProj = activeProjectRef.current;
      try {
        const resp = await fetch('/api/render/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: currentProj.id,
            project: currentProj,
            ...params,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data?.ok) {
          return { ok: false, reason: data?.error || 'Render dispatch failed' };
        }
        setRenderJobs((prev) => [data.job, ...prev]);
        return { ok: true, reason: `Started FFmpeg render job ${data.job.id}`, job: data.job };
      } catch (err) {
        return {
          ok: false,
          reason: err instanceof Error ? err.message : 'Unable to start render job',
        };
      }
    },
    []
  );

  const cancelRenderJob = useCallback(async (jobId: string) => {
    const resp = await fetch(`/api/render/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    });
    const data = await resp.json().catch(() => null);
    if (data?.ok && data.job) {
      setRenderJobs((prev) => prev.map((j) => (j.id === jobId ? data.job : j)));
    }
  }, []);

  const retryRenderJob = useCallback(
    async (jobId: string) => {
      const old = renderJobs.find((j) => j.id === jobId);
      if (!old) return;
      await dispatchRenderJob({
        projectName: old.projectName,
        format: old.format,
        resolution: old.resolution,
        fps: old.fps,
        codec: old.codec,
      });
    },
    [dispatchRenderJob, renderJobs]
  );

  const createVersionSnapshot = useCallback((label: string) => {
    setVersions((prev) => [
      {
        id: `ver_${Date.now()}`,
        version: `v1.${prev.length}`,
        label: label || 'Saved Timeline Checkpoint',
        author: 'Studio Owner',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isCurrent: true,
      },
      ...prev.map((v) => ({ ...v, isCurrent: false })),
    ]);
  }, []);

  return (
    <StudioContext.Provider
      value={{
        route,
        navigate,
        toast,
        showToast,
        projects,
        activeProject,
        setActiveProjectId,
        createProject,
        loadDemoProject,
        duplicateProject,
        deleteProject,
        mediaAssets: activeProject.media,
        uploadProgress,
        uploadMediaFiles,
        renameMediaAsset,
        getMediaClipUsageCount,
        deleteMediaAsset,
        timeline: activeProject.timeline,
        selectedClipIds,
        setSelectedClipIds,
        selectClip,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        undoTimeline,
        redoTimeline,
        recordUndoCheckpoint,
        addClipFromMedia,
        addPresetClip,
        moveClip,
        trimClip,
        splitClipAtPlayhead,
        deleteSelectedClips,
        duplicateSelectedClips,
        updateClipProps,
        toggleTrackProp,
        setPlayheadSec,
        setTimelineZoom,
        setSnapping,
        setPlaybackRate,
        setPreviewVolume,
        setPreviewMuted,
        activeFilterCss,
        activeFilterName,
        setActiveFilter,
        aiOperations,
        setAiOperations,
        renderJobs,
        dispatchRenderJob,
        cancelRenderJob,
        retryRenderJob,
        versions,
        createVersionSnapshot,
        integrations,
        refreshIntegrations,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[100] px-4 py-2.5 rounded-xl bg-surface border border-primary/60 text-on-surface font-label text-label-md shadow-2xl flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </StudioContext.Provider>
  );
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
