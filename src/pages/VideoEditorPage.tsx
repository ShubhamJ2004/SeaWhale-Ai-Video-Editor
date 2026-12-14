import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SeaWhaleLogo } from '../components/SeaWhaleLogo';
import { ImageWithFallback } from '../components/ImageWithFallback';
import {
  AUDIO_STEMS,
  EFFECT_PRESETS,
  FILTER_LUTS,
  MOTION_PRESETS,
  OVERLAY_PRESETS,
  STICKER_PRESETS,
  STITCH_IMAGES,
  TEXT_STYLES,
  TRANSITION_PRESETS,
} from '../data/assets';
import { isTrackCompatible, useStudio } from '../context/StudioContext';
import type { MediaAsset, TimelineClip, TrackId } from '../types/seawhale';
import { readApiJson } from '../lib/api';

type RailSection =
  | 'media'
  | 'ai-tools'
  | 'filters'
  | 'text'
  | 'transitions'
  | 'effects'
  | 'stickers'
  | 'overlays'
  | 'audio'
  | 'motion'
  | 'templates'
  | 'captions';

const RAIL_ITEMS: Array<{ id: RailSection; label: string; icon: string }> = [
  { id: 'media', label: 'Media', icon: 'perm_media' },
  { id: 'ai-tools', label: 'AI Tools', icon: 'auto_awesome' },
  { id: 'filters', label: 'Filters', icon: 'palette' },
  { id: 'text', label: 'Text', icon: 'title' },
  { id: 'transitions', label: 'Transitions', icon: 'compare' },
  { id: 'effects', label: 'Effects', icon: 'blur_on' },
  { id: 'stickers', label: 'Stickers', icon: 'interests' },
  { id: 'overlays', label: 'Overlays', icon: 'layers' },
  { id: 'audio', label: 'Audio', icon: 'music_note' },
  { id: 'motion', label: 'Motion', icon: 'animation' },
  { id: 'templates', label: 'Templates', icon: 'dashboard_customize' },
  { id: 'captions', label: 'Captions', icon: 'subtitles' },
];

const AI_PHASES = [
  'UNDERSTAND',
  'ANALYZE',
  'PLAN',
  'EXECUTE',
  'INSPECT',
  'CORRECT',
  'RENDER',
  'VERIFY',
  'COMPLETE',
];

const ROW_HEIGHT = 32;

function formatTimecode(sec: number, fps = 24): string {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * fps);
  return [hrs, mins, secs, frames].map((v) => String(v).padStart(2, '0')).join(':');
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function computeAudioEnvelope(clip: TimelineClip, playheadSec: number): number {
  const local = Math.max(0, playheadSec - clip.startSec);
  const fadeIn = Math.max(0, clip.fadeInSec || 0);
  const fadeOut = Math.max(0, clip.fadeOutSec || 0);
  const inFactor = fadeIn > 0.01 && local < fadeIn ? local / fadeIn : 1;
  const rem = Math.max(0, clip.durationSec - local);
  const outFactor = fadeOut > 0.01 && rem < fadeOut ? rem / fadeOut : 1;
  const dbFactor = Math.pow(10, (clip.exportGainDb || 0) / 20);
  return clamp01(inFactor * outFactor * Math.min(1, dbFactor));
}

function clipBgClass(clip: TimelineClip): string {
  if (clip.trackId === 'V1') return 'bg-track-video border-primary';
  if (clip.trackId === 'V2' || clip.trackId === 'V3') return 'bg-track-broll border-primary/50';
  if (clip.trackId === 'E1') return 'bg-primary-container border-primary/50';
  if (clip.trackId === 'T1' || clip.trackId === 'T2') return 'bg-track-caption border-secondary/50';
  if (clip.trackId === 'A1') return 'bg-track-voice border-warning/50';
  return 'bg-track-music border-warning/40';
}

export const VideoEditorPage: React.FC = () => {
  const {
    activeProject,
    loadDemoProject,
    mediaAssets,
    uploadProgress,
    uploadMediaFiles,
    renameMediaAsset,
    getMediaClipUsageCount,
    deleteMediaAsset,
    timeline,
    selectedClipIds,
    setSelectedClipIds,
    selectClip,
    canUndo,
    canRedo,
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
    integrations,
    versions,
    navigate,
    showToast,
  } = useStudio();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const trackRowsRef = useRef<HTMLDivElement | null>(null);
  const audioPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const playheadRef = useRef<number>(timeline.playheadSec);
  playheadRef.current = timeline.playheadSec;

  const [rail, setRail] = useState<RailSection>('media');
  const [browserSearch, setBrowserSearch] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [filterLimit, setFilterLimit] = useState(18);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([1, 2]);
  const [compareRaw, setCompareRaw] = useState(false);
  const [safeZones, setSafeZones] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [videoSubtab, setVideoSubtab] = useState<'grade' | 'transform' | 'audio'>('grade');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [timelinePanelHeight, setTimelinePanelHeight] = useState<number>(() => {
    try {
      const stored = Number(window.localStorage.getItem('seawhale.timelinePanelHeight.v3'));
      return Number.isFinite(stored) && stored >= 150 && stored <= 520 ? stored : 230;
    } catch {
      return 230;
    }
  });
  const [assetPanelWidth, setAssetPanelWidth] = useState<number>(() => {
    try {
      const stored = Number(window.localStorage.getItem('seawhale.assetPanelWidth.v3'));
      return Number.isFinite(stored) && stored >= 210 && stored <= 340 ? stored : 248;
    } catch {
      return 248;
    }
  });
  const [inspectorPanelWidth, setInspectorPanelWidth] = useState<number>(() => {
    try {
      const stored = Number(window.localStorage.getItem('seawhale.inspectorPanelWidth.v3'));
      return Number.isFinite(stored) && stored >= 220 && stored <= 340 ? stored : 260;
    } catch {
      return 260;
    }
  });
  const [assetPanelCollapsed, setAssetPanelCollapsed] = useState<boolean>(() => {
    try { return window.localStorage.getItem('seawhale.assetPanelCollapsed.v3') === 'true'; } catch { return false; }
  });
  const [inspectorPanelCollapsed, setInspectorPanelCollapsed] = useState<boolean>(() => {
    try { return window.localStorage.getItem('seawhale.inspectorPanelCollapsed.v3') === 'true'; } catch { return false; }
  });
  const [workspacePreset, setWorkspacePreset] = useState<'balanced' | 'preview' | 'timeline' | 'custom'>('balanced');
  const timelineResizeRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const panelResizeRef = useRef<{ side: 'asset' | 'inspector'; startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('seawhale.timelinePanelHeight.v3', String(timelinePanelHeight));
      window.localStorage.setItem('seawhale.assetPanelWidth.v3', String(assetPanelWidth));
      window.localStorage.setItem('seawhale.inspectorPanelWidth.v3', String(inspectorPanelWidth));
      window.localStorage.setItem('seawhale.assetPanelCollapsed.v3', String(assetPanelCollapsed));
      window.localStorage.setItem('seawhale.inspectorPanelCollapsed.v3', String(inspectorPanelCollapsed));
    } catch {
      // Layout persistence is optional when browser storage is unavailable.
    }
  }, [timelinePanelHeight, assetPanelWidth, inspectorPanelWidth, assetPanelCollapsed, inspectorPanelCollapsed]);

  const resizeDockedPanelFromPointer = (
    event: React.PointerEvent<HTMLDivElement>,
    side: 'asset' | 'inspector'
  ) => {
    event.preventDefault();
    panelResizeRef.current = {
      side,
      startX: event.clientX,
      startWidth: side === 'asset' ? assetPanelWidth : inspectorPanelWidth,
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent: PointerEvent) => {
      const drag = panelResizeRef.current;
      if (!drag) return;
      const delta = moveEvent.clientX - drag.startX;
      if (drag.side === 'asset') {
        setAssetPanelWidth(Math.max(210, Math.min(340, drag.startWidth + delta)));
      } else {
        setInspectorPanelWidth(Math.max(220, Math.min(340, drag.startWidth + delta)));
      }
      setWorkspacePreset('custom');
    };

    const onUp = () => {
      panelResizeRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const applyWorkspacePreset = (preset: 'balanced' | 'preview' | 'timeline') => {
    setWorkspacePreset(preset);
    setAssetPanelCollapsed(false);
    setInspectorPanelCollapsed(false);
    if (preset === 'balanced') {
      setAssetPanelWidth(248);
      setInspectorPanelWidth(260);
      setTimelinePanelHeight(230);
    } else if (preset === 'preview') {
      setAssetPanelWidth(228);
      setInspectorPanelWidth(244);
      setTimelinePanelHeight(160);
    } else {
      setAssetPanelWidth(264);
      setInspectorPanelWidth(284);
      setTimelinePanelHeight(420);
    }
  };

  const resetWorkspaceLayout = () => applyWorkspacePreset('balanced');

  const getTimelineHeightBounds = () => ({
    min: 150,
    max: Math.max(300, Math.min(520, Math.round(window.innerHeight * 0.62))),
  });

  const resizeTimelineFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    timelineResizeRef.current = {
      startY: event.clientY,
      startHeight: timelinePanelHeight,
    };
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent: PointerEvent) => {
      const drag = timelineResizeRef.current;
      if (!drag) return;
      // Dragging down reduces timeline height and gives the preview more room.
      const deltaY = moveEvent.clientY - drag.startY;
      const bounds = getTimelineHeightBounds();
      const nextHeight = Math.max(bounds.min, Math.min(bounds.max, drag.startHeight - deltaY));
      setTimelinePanelHeight(nextHeight);
      setWorkspacePreset('custom');
    };

    const onUp = () => {
      timelineResizeRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleTimelineResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const bounds = getTimelineHeightBounds();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      // ArrowUp expands the timeline; ArrowDown gives more room to the preview.
      const delta = event.key === 'ArrowUp' ? 24 : -24;
      setTimelinePanelHeight((height) => Math.max(bounds.min, Math.min(bounds.max, height + delta)));
      setWorkspacePreset('custom');
    } else if (event.key === 'Home') {
      event.preventDefault();
      setTimelinePanelHeight(230);
      setWorkspacePreset('custom');
    }
  };

  // Media management inline actions in editor
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);
  const [renamingMediaId, setRenamingMediaId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteMediaTarget, setDeleteMediaTarget] = useState<MediaAsset | null>(null);

  // Drag / Trim visual state
  const [dragOverTrackId, setDragOverTrackId] = useState<TrackId | null>(null);

  // AI Director Live Execution State
  const [aiBrief, setAiBrief] = useState(
    'Apply Teal & Slate color grade, tighten pacing, and balance dialogue audio.'
  );
  const [aiMood, setAiMood] = useState('cinematic');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiBarVisible, setAiBarVisible] = useState(false);
  const [aiPhase, setAiPhase] = useState('UNDERSTAND');
  const [aiLog, setAiLog] = useState<Array<{ time: string; phase: string; label: string; status: string }>>([]);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showAiInspector, setShowAiInspector] = useState(false);

  const pxPerSec = useMemo(() => 18 * (timeline.zoom / 100), [timeline.zoom]);

  const sequenceEndSec = useMemo(() => {
    if (timeline.clips.length === 0) return 0;
    return Math.max(...timeline.clips.map((c) => c.startSec + c.durationSec));
  }, [timeline.clips]);

  const canvasDurationSec = useMemo(
    () => Math.max(30, Math.ceil(sequenceEndSec + 10)),
    [sequenceEndSec]
  );

  const canvasWidthPx = useMemo(
    () => Math.max(760, Math.round(canvasDurationSec * pxPerSec)),
    [canvasDurationSec, pxPerSec]
  );

  const primarySelectedClip = useMemo(() => {
    if (selectedClipIds.length === 0) return null;
    return timeline.clips.find((c) => c.id === selectedClipIds[selectedClipIds.length - 1]) || null;
  }, [selectedClipIds, timeline.clips]);

  const primarySelectedMedia = useMemo(() => {
    if (!primarySelectedClip?.sourceMediaId) return null;
    return mediaAssets.find((m) => m.id === primarySelectedClip.sourceMediaId) || null;
  }, [mediaAssets, primarySelectedClip]);

  // Determine active visual clip (highest visible V3 > V2 > V1 at playheadSec)
  const activeVisualClip = useMemo(() => {
    const visibleMap = new Map(timeline.tracks.map((t) => [t.id, t.visible]));
    const priority: TrackId[] = ['V3', 'V2', 'V1'];
    for (const trId of priority) {
      if (!visibleMap.get(trId)) continue;
      const found = timeline.clips.find(
        (c) =>
          c.trackId === trId &&
          timeline.playheadSec >= c.startSec &&
          timeline.playheadSec < c.startSec + c.durationSec + 0.001
      );
      if (found) return found;
    }
    return null;
  }, [timeline.clips, timeline.playheadSec, timeline.tracks]);

  const activeVisualMedia = useMemo(() => {
    if (!activeVisualClip?.sourceMediaId) return null;
    return mediaAssets.find((m) => m.id === activeVisualClip.sourceMediaId) || null;
  }, [activeVisualClip, mediaAssets]);

  const activeTextClips = useMemo(() => {
    const visibleMap = new Map(timeline.tracks.map((t) => [t.id, t.visible]));
    return timeline.clips.filter(
      (c) =>
        (c.trackId === 'T1' || c.trackId === 'T2') &&
        visibleMap.get(c.trackId) !== false &&
        timeline.playheadSec >= c.startSec &&
        timeline.playheadSec < c.startSec + c.durationSec
    );
  }, [timeline.clips, timeline.playheadSec, timeline.tracks]);

  const activeEffectClip = useMemo(() => {
    const visibleE1 = timeline.tracks.find((t) => t.id === 'E1')?.visible !== false;
    if (!visibleE1) return null;
    return (
      timeline.clips.find(
        (c) =>
          c.trackId === 'E1' &&
          timeline.playheadSec >= c.startSec &&
          timeline.playheadSec < c.startSec + c.durationSec
      ) || null
    );
  }, [timeline.clips, timeline.playheadSec, timeline.tracks]);

  const activeAudioTrackClips = useMemo(() => {
    const anyAudioSolo = timeline.tracks.some(
      (t) => (t.id === 'A1' || t.id === 'A2' || t.id === 'A3') && t.solo
    );
    const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
    return timeline.clips.filter((c) => {
      if (c.trackId !== 'A1' && c.trackId !== 'A2' && c.trackId !== 'A3') return false;
      if (c.muted) return false;
      const tr = trackMap.get(c.trackId);
      if (!tr || tr.muted) return false;
      if (anyAudioSolo && !tr.solo) return false;
      return (
        timeline.playheadSec >= c.startSec &&
        timeline.playheadSec < c.startSec + c.durationSec
      );
    });
  }, [timeline.clips, timeline.playheadSec, timeline.tracks]);

  // Compute live visual filter combining clip grade, LUT, and compareRaw toggle
  const computedPreviewFilter = useMemo(() => {
    if (compareRaw) return 'none';
    const baseFilter =
      activeVisualClip?.filterCss ||
      activeEffectClip?.filterCss ||
      (activeFilterCss !== 'none' ? activeFilterCss : '');
    const contrast = ((activeVisualClip?.contrast ?? 100) / 100).toFixed(2);
    const sat = ((activeVisualClip?.saturation ?? 100) / 100).toFixed(2);
    return `${baseFilter} contrast(${contrast}) saturate(${sat})`.trim();
  }, [activeEffectClip?.filterCss, activeFilterCss, activeVisualClip, compareRaw]);

  // Synchronize <video> element currentTime, playbackRate, and audible volume whenever playhead/clip/volume changes
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !activeVisualClip || !activeVisualMedia || activeVisualMedia.kind !== 'video') {
      if (v && !v.paused) v.pause();
      return;
    }

    const trackCfg = timeline.tracks.find((t) => t.id === activeVisualClip.trackId);
    const anySoloAudio = timeline.tracks.some(
      (t) => (t.id === 'A1' || t.id === 'A2' || t.id === 'A3') && t.solo
    );
    const masterVol = timeline.previewMuted ? 0 : clamp01(timeline.previewVolume / 100);
    const env = computeAudioEnvelope(activeVisualClip, timeline.playheadSec);
    const trackMuted = Boolean(trackCfg?.muted || activeVisualClip.muted || anySoloAudio);

    v.muted = timeline.previewMuted || trackMuted;
    v.volume = clamp01(masterVol * env);
    v.playbackRate = timeline.playbackRate;

    const targetSourceSec = Math.max(
      0,
      activeVisualClip.sourceInSec + (timeline.playheadSec - activeVisualClip.startSec)
    );
    if (Math.abs(v.currentTime - targetSourceSec) > (playing ? 0.25 : 0.02)) {
      try {
        v.currentTime = targetSourceSec;
      } catch {
        // ignore seek before metadata loaded
      }
    }

    if (playing && v.paused) {
      v.play().catch(() => {});
    } else if (!playing && !v.paused) {
      v.pause();
    }
  }, [
    activeVisualClip,
    activeVisualMedia,
    playing,
    timeline.playbackRate,
    timeline.playheadSec,
    timeline.previewMuted,
    timeline.previewVolume,
    timeline.tracks,
  ]);

  // Synchronize pooled <audio> elements for A1/A2/A3 tracks
  useEffect(() => {
    const pool = audioPoolRef.current;
    const activeIds = new Set(activeAudioTrackClips.map((c) => c.id));
    const masterVol = timeline.previewMuted ? 0 : clamp01(timeline.previewVolume / 100);

    // Pause inactive audio elements
    pool.forEach((audioEl, clipId) => {
      if (!activeIds.has(clipId) || !playing) {
        if (!audioEl.paused) audioEl.pause();
      }
    });

    for (const clip of activeAudioTrackClips) {
      const media = clip.sourceMediaId
        ? mediaAssets.find((m) => m.id === clip.sourceMediaId)
        : null;
      if (!media?.localUrl) continue;

      let el = pool.get(clip.id);
      if (!el || el.src !== new URL(media.localUrl, window.location.origin).href) {
        el = new Audio(media.localUrl);
        pool.set(clip.id, el);
      }

      const env = computeAudioEnvelope(clip, timeline.playheadSec);
      el.muted = timeline.previewMuted;
      el.volume = clamp01(masterVol * env);
      el.playbackRate = timeline.playbackRate;

      const targetTime = Math.max(0, clip.sourceInSec + (timeline.playheadSec - clip.startSec));
      if (Math.abs(el.currentTime - targetTime) > 0.25) {
        try {
          el.currentTime = targetTime;
        } catch {
          // ignore
        }
      }

      if (playing && el.paused) {
        el.play().catch(() => {});
      }
    }
  }, [
    activeAudioTrackClips,
    mediaAssets,
    playing,
    timeline.playbackRate,
    timeline.playheadSec,
    timeline.previewMuted,
    timeline.previewVolume,
  ]);

  // Cleanup audio pool on unmount
  useEffect(() => {
    const pool = audioPoolRef.current;
    return () => {
      pool.forEach((a) => a.pause());
      pool.clear();
    };
  }, []);

  // Playback rAF loop advancing timeline playhead synchronized to video/audio
  useEffect(() => {
    if (!playing) return;
    if (sequenceEndSec <= 0) {
      setPlaying(false);
      return;
    }
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      let nextSec = playheadRef.current + dtSec * timeline.playbackRate;

      // Sync with <video> clock if actively playing a video clip so playback never drifts
      const v = videoRef.current;
      if (
        v &&
        !v.paused &&
        !v.seeking &&
        activeVisualClip &&
        activeVisualMedia?.kind === 'video'
      ) {
        const videoBasedTimelineSec =
          activeVisualClip.startSec + (v.currentTime - activeVisualClip.sourceInSec);
        if (
          Number.isFinite(videoBasedTimelineSec) &&
          Math.abs(videoBasedTimelineSec - nextSec) < 0.35
        ) {
          nextSec = videoBasedTimelineSec;
        }
      }

      if (nextSec >= sequenceEndSec) {
        setPlayheadSec(sequenceEndSec);
        setPlaying(false);
        return;
      }

      setPlayheadSec(nextSec);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeVisualClip, activeVisualMedia?.kind, playing, sequenceEndSec, setPlayheadSec, timeline.playbackRate]);

  // Seek helper used by ruler scrub, frame step, and scene jump
  const seekPlayhead = useCallback(
    (nextSec: number) => {
      const clamped = Math.max(0, Math.min(canvasDurationSec, nextSec));
      setPlayheadSec(clamped);
    },
    [canvasDurationSec, setPlayheadSec]
  );

  const togglePlay = useCallback(() => {
    if (timeline.clips.length === 0) {
      showToast('Add a video or audio clip to the timeline first');
      return;
    }
    if (!playing && playheadRef.current >= sequenceEndSec - 0.05) {
      setPlayheadSec(0);
    }
    setPlaying((p) => !p);
  }, [playing, sequenceEndSec, setPlayheadSec, showToast, timeline.clips.length]);

  const stepFrame = useCallback(
    (deltaFrames: number) => {
      setPlaying(false);
      const stepSec = deltaFrames / (activeProject.fps || 24);
      seekPlayhead(playheadRef.current + stepSec);
    },
    [activeProject.fps, seekPlayhead]
  );

  // Keyboard shortcuts (Space, Delete, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+D, S, Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoTimeline();
        else undoTimeline();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelectedClips();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipIds.length > 0) {
          e.preventDefault();
          deleteSelectedClips();
        }
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        splitClipAtPlayhead();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    deleteSelectedClips,
    duplicateSelectedClips,
    redoTimeline,
    selectedClipIds.length,
    splitClipAtPlayhead,
    stepFrame,
    togglePlay,
    undoTimeline,
  ]);

  // Snap helper across timeline boundaries (0s, playhead, other clips' start & end)
  const snapTimeSec = useCallback(
    (rawSec: number, excludeClipId?: string): number => {
      const nonNeg = Math.max(0, rawSec);
      if (!timeline.snapping) return nonNeg;
      const thresholdSec = 10 / pxPerSec;
      const snapTargets = [0, timeline.playheadSec];
      for (const c of timeline.clips) {
        if (c.id === excludeClipId) continue;
        snapTargets.push(c.startSec, c.startSec + c.durationSec);
      }
      let best = nonNeg;
      let bestDist = thresholdSec;
      for (const target of snapTargets) {
        const d = Math.abs(nonNeg - target);
        if (d < bestDist) {
          bestDist = d;
          best = target;
        }
      }
      return best;
    },
    [pxPerSec, timeline.clips, timeline.playheadSec, timeline.snapping]
  );

  // Ruler scrubbing via pointer down + drag
  const startRulerScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const rulerEl = e.currentTarget;
    setPlaying(false);
    const updateFromClientX = (clientX: number) => {
      const rect = rulerEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      seekPlayhead(x / pxPerSec);
    };
    updateFromClientX(e.clientX);

    const onMove = (ev: PointerEvent) => updateFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer drag clip horizontally (time) and vertically (between compatible tracks)
  const startClipDrag = (e: React.PointerEvent, clip: TimelineClip) => {
    e.stopPropagation();
    const isMulti = e.shiftKey || e.metaKey || e.ctrlKey;
    if (!selectedClipIds.includes(clip.id) || isMulti) {
      selectClip(clip.id, isMulti);
    }
    setShowAiInspector(false);

    const tr = timeline.tracks.find((t) => t.id === clip.trackId);
    if (tr?.locked) {
      showToast(`Track ${clip.trackId} is locked`);
      return;
    }

    const startX = e.clientX;
    const origStart = clip.startSec;
    let checkpointSaved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (!checkpointSaved && (Math.abs(dx) > 2 || Math.abs(ev.clientY - e.clientY) > 4)) {
        recordUndoCheckpoint();
        checkpointSaved = true;
      }
      if (!checkpointSaved) return;

      const rawStart = origStart + dx / pxPerSec;
      const snappedStart = snapTimeSec(rawStart, clip.id);

      let targetTrackId: TrackId = clip.trackId;
      if (trackRowsRef.current) {
        const rect = trackRowsRef.current.getBoundingClientRect();
        const relY = ev.clientY - rect.top;
        const rowIdx = Math.max(0, Math.min(timeline.tracks.length - 1, Math.floor(relY / ROW_HEIGHT)));
        const candidateTrack = timeline.tracks[rowIdx];
        if (
          candidateTrack &&
          !candidateTrack.locked &&
          isTrackCompatible(clip.kind, candidateTrack.id)
        ) {
          targetTrackId = candidateTrack.id;
        }
      }

      moveClip(clip.id, snappedStart, targetTrackId, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Pointer trim left or right edge handle
  const startClipTrim = (e: React.PointerEvent, clip: TimelineClip, edge: 'left' | 'right') => {
    e.stopPropagation();
    selectClip(clip.id, false);
    setShowAiInspector(false);

    const tr = timeline.tracks.find((t) => t.id === clip.trackId);
    if (tr?.locked) {
      showToast(`Track ${clip.trackId} is locked`);
      return;
    }

    recordUndoCheckpoint();
    const startX = e.clientX;
    const origEdgeSec = edge === 'left' ? clip.startSec : clip.startSec + clip.durationSec;

    const onMove = (ev: PointerEvent) => {
      const deltaSec = (ev.clientX - startX) / pxPerSec;
      const snappedEdge = snapTimeSec(origEdgeSec + deltaSec, clip.id);
      trimClip(clip.id, edge, snappedEdge, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTrackDrop = (e: React.DragEvent<HTMLDivElement>, trackId: TrackId) => {
    e.preventDefault();
    setDragOverTrackId(null);
    const mediaId = e.dataTransfer.getData('application/x-seawhale-media');
    if (!mediaId) return;
    const media = mediaAssets.find((m) => m.id === mediaId);
    if (!media) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const dropSec = snapTimeSec(Math.max(0, (e.clientX - rect.left) / pxPerSec));
    addClipFromMedia(media, trackId, dropSec);
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const uploaded = await uploadMediaFiles(files);
    if (uploaded.length > 0) {
      setPreviewMediaId(uploaded[0].id);
    }
    e.target.value = '';
  };

  const toggleFullscreen = () => {
    const el = previewContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const runGeminiDirector = async () => {
    setAiRunning(true);
    setAiBarVisible(true);
    setAiError(null);
    setShowAiInspector(true);
    setSelectedClipIds([]);

    const pushLog = (phase: string, label: string, status: string) => {
      const now = new Date().toTimeString().slice(0, 8);
      setAiLog((prev) => [{ time: now, phase, label, status }, ...prev]);
    };

    try {
      setAiPhase('UNDERSTAND');
      pushLog('UNDERSTAND', `Parsed editorial brief (${aiMood})`, 'Done');

      setAiPhase('ANALYZE');
      pushLog('ANALYZE', `Scanned ${timeline.clips.length} timeline clips`, 'Done');

      setAiPhase('PLAN');
      const scenes = timeline.clips.map((c) => ({
        tc: `${c.startSec.toFixed(1)}s`,
        subject: `${c.trackId}: ${c.name} (${c.durationSec.toFixed(1)}s)`,
        tag: c.kind,
      }));
      const resp = await fetch('/api/ai/editing-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiBrief,
          stylePreset: aiMood,
          projectName: activeProject.name,
          aspectRatio: activeProject.aspectRatio,
          durationSec: Math.max(10, Math.round(sequenceEndSec)),
          scenes,
        }),
      });
      type EditingPlanOperation = {
        id: string;
        track: string;
        timecode: string;
        title: string;
        details: string;
        tool: string;
        confidence: string;
        args?: Record<string, unknown>;
      };
      const data = await readApiJson<{
        ok: boolean;
        plan: { operations?: EditingPlanOperation[] };
      }>(resp, 'AI Director editing-plan request');
      if (!data.ok || !data.plan) {
        throw new Error('AI Director returned an empty or invalid editing plan.');
      }

      const ops = data.plan.operations || [];
      setAiOperations(ops.map((o) => ({ ...o, accepted: true })));
      pushLog('PLAN', `Gemini returned ${ops.length} non-destructive operations`, 'Done');

      setAiPhase('EXECUTE');
      const filterOp = ops.find((o: { tool?: string }) => o.tool === 'apply_filter');
      if (filterOp) {
        const matchLut =
          FILTER_LUTS.find((l) =>
            l.name.toLowerCase().includes(String(filterOp.args?.filterName || 'teal').toLowerCase())
          ) || FILTER_LUTS[1];
        setActiveFilter(matchLut.css, matchLut.name);
        addPresetClip({
          kind: 'effect',
          name: `LUT: ${matchLut.name}`,
          trackId: 'E1',
          startSec: 0,
          durationSec: Math.max(5, sequenceEndSec || 5),
          filterName: matchLut.name,
          filterCss: matchLut.css,
        });
      }
      const executableCount = filterOp ? 1 : 0;
      const pendingCount = Math.max(0, ops.length - executableCount);
      pushLog(
        'EXECUTE',
        executableCount > 0
          ? `Executed ${executableCount} supported filter operation; ${pendingCount} operation(s) still require engine support.`
          : `${ops.length} operation(s) planned; none were executable in this milestone.`,
        pendingCount > 0 ? 'Partial' : 'Done'
      );

      setAiPhase('VERIFY');
      pushLog(
        'VERIFY',
        'Editing plan was received. Final video has not been rendered by this AI pass.',
        'Pending'
      );
      showToast(
        pendingCount > 0
          ? `AI plan ready: ${executableCount} operation(s) executed, ${pendingCount} pending engine support.`
          : 'AI Director completed its currently supported operation.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Director error';
      setAiError(msg);
      pushLog('PLAN', msg, 'Error');
      showToast(msg);
    } finally {
      setAiRunning(false);
    }
  };

  const filteredLuts = useMemo(() => {
    const q = browserSearch.toLowerCase().trim();
    return FILTER_LUTS.filter(
      (f) =>
        (filterCat === 'All' || f.cat === filterCat) &&
        (!q || f.name.toLowerCase().includes(q) || f.cat.toLowerCase().includes(q))
    );
  }, [browserSearch, filterCat]);

  const previewMedia = previewMediaId
    ? mediaAssets.find((m) => m.id === previewMediaId) || null
    : null;

  const renderWaveformBars = (peaks?: number[], className = 'text-warning') => {
    const data = peaks && peaks.length > 0 ? peaks : Array.from({ length: 32 }, (_, i) => 0.25 + ((i * 37) % 60) / 100);
    return (
      <svg viewBox={`0 0 ${data.length * 4} 24`} preserveAspectRatio="none" className={`w-full h-full ${className}`}>
        {data.map((amp, i) => {
          const h = Math.max(2, amp * 20);
          const y = (24 - h) / 2;
          return <rect key={i} x={i * 4} y={y} width="2.4" height={h} rx="1" fill="currentColor" opacity="0.85" />;
        })}
      </svg>
    );
  };

  const renderDockedBrowserContent = () => {
    const q = browserSearch.toLowerCase().trim();
    switch (rail) {
      case 'media': {
        const filteredMedia = mediaAssets.filter((m) => !q || m.name.toLowerCase().includes(q));
        return (
          <div className="flex flex-col gap-3">
            <label className="p-3 rounded-lg border border-dashed border-primary/60 bg-primary-container/25 hover:bg-primary-container/40 cursor-pointer flex items-center justify-center gap-2 text-on-primary-container font-label text-label-sm">
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
              <span>Import Video / Audio</span>
              <input
                type="file"
                multiple
                accept="video/*,audio/*,image/*"
                onChange={handleVideoFileUpload}
                className="hidden"
              />
            </label>

            {uploadProgress && (
              <div className="p-2.5 rounded-lg border border-primary/40 bg-primary-container/20">
                <div className="flex justify-between font-mono text-[10px] mb-1">
                  <span className="truncate text-on-surface">{uploadProgress.fileName}</span>
                  <span className="text-primary">{uploadProgress.percent}%</span>
                </div>
                <div className="h-1.5 rounded bg-surface-container-low overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-150"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {mediaAssets.length === 0 ? (
              <div className="p-4 rounded-lg border border-outline bg-surface-container-low text-center flex flex-col gap-2">
                <p className="font-label text-label-sm text-on-surface">Project Media is Empty</p>
                <p className="text-[11px] text-on-surface-variant leading-relaxed">
                  Import MP4, MOV, WAV, or MP3 files above, then drag any asset onto V1/V2 or A1/A2 tracks.
                </p>
                <button
                  type="button"
                  onClick={() => loadDemoProject()}
                  className="mt-1 py-1.5 px-2.5 rounded border border-outline bg-surface hover:border-primary font-label text-[11px] text-on-primary-container"
                >
                  Load Optional Sample Demo
                </button>
              </div>
            ) : filteredMedia.length === 0 ? (
              <p className="text-xs text-on-surface-variant text-center py-4">No matching media files.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredMedia.map((m) => (
                  <div
                    key={m.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-seawhale-media', m.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => setPreviewMediaId(m.id)}
                    className={`p-2 rounded-lg border cursor-grab active:cursor-grabbing flex flex-col gap-2 transition-colors ${
                      previewMediaId === m.id
                        ? 'border-primary bg-surface-container'
                        : 'border-outline bg-surface-container-low hover:border-primary/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ImageWithFallback
                        src={m.thumbnail}
                        alt={m.name}
                        className="w-16 aspect-video rounded object-cover shrink-0 bg-studio-bg"
                      />
                      <div className="min-w-0 flex-1">
                        {renamingMediaId === m.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              renameMediaAsset(m.id, renameDraft);
                              setRenamingMediaId(null);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="flex gap-1"
                          >
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              autoFocus
                              className="w-full px-1.5 py-0.5 rounded bg-surface border border-primary text-[11px] text-on-surface"
                            />
                            <button
                              type="submit"
                              className="px-1.5 py-0.5 rounded bg-primary text-on-primary text-[10px]"
                            >
                              OK
                            </button>
                          </form>
                        ) : (
                          <p className="font-label text-[11px] text-on-surface truncate" title={m.name}>
                            {m.name}
                          </p>
                        )}
                        <p className="font-mono text-[10px] text-on-surface-variant">
                          {m.duration} • {m.resolution}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-outline/50">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addClipFromMedia(m);
                        }}
                        className="px-2 py-0.5 rounded bg-primary text-on-primary font-label text-[10px] font-semibold hover:opacity-90"
                      >
                        + Timeline
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingMediaId(m.id);
                            setRenameDraft(m.name);
                          }}
                          className="px-2 py-1 rounded-md border border-outline/70 bg-surface text-on-surface-variant hover:text-on-surface hover:border-primary text-[10px] inline-flex items-center gap-1"
                          title="Rename media"
                        >
                          <span className="material-symbols-outlined text-[13px]">edit</span>
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteMediaTarget(m);
                          }}
                          className="px-2 py-1 rounded-md border border-outline/70 bg-surface text-on-surface-variant hover:text-error hover:border-error/60 text-[10px] inline-flex items-center gap-1"
                          title="Delete media"
                        >
                          <span className="material-symbols-outlined text-[13px]">delete</span>
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {previewMedia && (
              <div className="p-2.5 rounded-lg border border-outline bg-studio-bg flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-primary uppercase">Media Preview</span>
                  <button
                    type="button"
                    onClick={() => setPreviewMediaId(null)}
                    className="font-mono text-[10px] text-on-surface-variant hover:text-on-surface"
                  >
                    Close
                  </button>
                </div>
                {previewMedia.kind === 'video' && previewMedia.localUrl ? (
                  <video src={previewMedia.localUrl} controls className="w-full aspect-video rounded" />
                ) : previewMedia.kind === 'audio' && previewMedia.localUrl ? (
                  <audio src={previewMedia.localUrl} controls className="w-full" />
                ) : (
                  <ImageWithFallback
                    src={previewMedia.thumbnail}
                    alt={previewMedia.name}
                    className="w-full aspect-video rounded object-cover"
                  />
                )}
              </div>
            )}
          </div>
        );
      }

      case 'ai-tools':
        return (
          <div className="flex flex-col gap-3">
            <div className="p-3 rounded-lg border border-outline bg-surface-container-low flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface font-semibold">
                  AI Director Brief
                </span>
                <span className="font-mono text-[10px] text-primary">Gemini</span>
              </div>
              <textarea
                rows={3}
                value={aiBrief}
                onChange={(e) => setAiBrief(e.target.value)}
                className="w-full p-2 rounded bg-surface border border-outline text-[12px] text-on-surface focus:outline-none focus:border-primary"
              />
              <select
                value={aiMood}
                onChange={(e) => setAiMood(e.target.value)}
                className="w-full px-2 py-1.5 rounded bg-surface border border-outline font-label text-[11px] text-on-surface"
              >
                <option value="cinematic">Cinematic Documentary</option>
                <option value="fast-youtube">Fast-Paced YouTube</option>
                <option value="podcast">Clean Podcast Cut</option>
                <option value="travel">Travel Film Grade</option>
              </select>
              <button
                type="button"
                disabled={aiRunning}
                onClick={runGeminiDirector}
                className="w-full py-2 rounded-lg bg-secondary text-on-secondary font-label text-label-sm font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {aiRunning ? 'Running Gemini Plan...' : 'Run Gemini AI Director'}
              </button>
              {aiError && (
                <p className="text-[11px] text-error bg-error-container/60 p-2 rounded border border-error/40">
                  {aiError}
                </p>
              )}
            </div>
          </div>
        );

      case 'filters':
        return (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1">
              {['All', 'Cinematic', 'Film', 'Portrait', 'Travel', 'Moody', 'Black & White'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  className={`px-2 py-0.5 rounded border font-label text-[10px] ${
                    filterCat === cat
                      ? 'bg-primary-container text-on-primary-container border-primary/50'
                      : 'bg-surface-container-low text-on-surface-variant border-outline'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredLuts.slice(0, filterLimit).map((f) => {
                const isFav = favoriteIds.includes(f.id);
                const isActive = activeFilterName === f.name;
                return (
                  <div
                    key={f.id}
                    onClick={() => {
                      setActiveFilter(f.css, f.name);
                      setCompareRaw(false);
                      if (primarySelectedClip && (primarySelectedClip.kind === 'video' || primarySelectedClip.kind === 'image')) {
                        updateClipProps(primarySelectedClip.id, {
                          filterCss: f.css,
                          filterName: f.name,
                        });
                      }
                      showToast(`Applied filter: ${f.name}`);
                    }}
                    className={`rounded-lg border p-1 cursor-pointer flex flex-col gap-1 transition-colors ${
                      isActive
                        ? 'border-primary bg-primary-container/30'
                        : 'border-outline bg-surface-container-low hover:border-primary'
                    }`}
                  >
                    <div className="aspect-video rounded overflow-hidden relative bg-studio-bg">
                      <ImageWithFallback
                        src={activeVisualMedia?.thumbnail || STITCH_IMAGES.thumbBrollStudio}
                        alt={f.name}
                        className="w-full h-full object-cover"
                        style={{ filter: f.css }}
                      />
                      <span
                        className={`absolute top-1 left-1 px-1 rounded font-mono text-[8px] ${
                          f.pro ? 'bg-warning-container text-on-warning-container' : 'bg-studio-bg/90 text-on-surface'
                        }`}
                      >
                        {f.pro ? 'PRO' : 'FREE'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFavoriteIds((prev) =>
                            prev.includes(f.id) ? prev.filter((x) => x !== f.id) : [...prev, f.id]
                          );
                        }}
                        className={`absolute top-1 right-1 w-4 h-4 rounded bg-studio-bg/80 flex items-center justify-center ${
                          isFav ? 'text-secondary' : 'text-on-surface-variant'
                        }`}
                        aria-label={`Favorite ${f.name}`}
                      >
                        <span className="material-symbols-outlined text-[11px]">favorite</span>
                      </button>
                    </div>
                    <span className="font-label text-[11px] text-on-surface truncate px-0.5">
                      {f.name}
                    </span>
                  </div>
                );
              })}
            </div>
            {filterLimit < filteredLuts.length && (
              <button
                type="button"
                onClick={() => setFilterLimit((l) => l + 12)}
                className="w-full py-1.5 rounded-lg border border-outline bg-surface-container-low font-label text-[11px] text-on-surface hover:border-primary"
              >
                Load More LUTs ({filteredLuts.length - filterLimit} remaining)
              </button>
            )}
          </div>
        );

      case 'text':
      case 'captions':
        return (
          <div className="grid grid-cols-2 gap-2">
            {TEXT_STYLES.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() =>
                  addPresetClip({
                    kind: 'text',
                    name: t.name,
                    trackId: rail === 'captions' ? 'T2' : 'T1',
                    durationSec: 4,
                    textContent: t.sample,
                  })
                }
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-1.5 flex flex-col gap-1 text-left"
              >
                <div className="h-12 rounded bg-studio-bg border border-outline/60 flex items-center justify-center px-1 overflow-hidden">
                  <span className={`${t.cls} truncate`}>{t.sample}</span>
                </div>
                <span className="font-label text-[11px] text-on-surface truncate">{t.name}</span>
              </button>
            ))}
          </div>
        );

      case 'transitions':
        return (
          <div className="grid grid-cols-2 gap-2">
            {TRANSITION_PRESETS.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() =>
                  addPresetClip({
                    kind: 'transition',
                    name: t.name,
                    trackId: 'E1',
                    durationSec: Math.max(0.5, parseFloat(t.dur) || 0.6),
                    transitionName: t.name,
                    transitionDurationSec: parseFloat(t.dur) || 0.6,
                  })
                }
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-1.5 flex flex-col gap-1 text-left"
              >
                <div className="h-10 rounded bg-studio-bg border border-outline/60 flex items-center justify-between px-2 font-mono text-[10px]">
                  <span className="px-1 rounded bg-primary-container text-on-primary-container">A</span>
                  <span className="material-symbols-outlined text-[14px] text-on-surface-variant">compare</span>
                  <span className="px-1 rounded bg-secondary-container text-on-secondary-container">B</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-label text-[11px] text-on-surface truncate">{t.name}</span>
                  <span className="font-mono text-[10px] text-on-surface-variant">{t.dur}</span>
                </div>
              </button>
            ))}
          </div>
        );

      case 'effects':
        return (
          <div className="grid grid-cols-2 gap-2">
            {EFFECT_PRESETS.filter((fx) => !q || fx.name.toLowerCase().includes(q)).map((fx) => (
              <button
                key={fx.name}
                type="button"
                onClick={() =>
                  addPresetClip({
                    kind: 'effect',
                    name: fx.name,
                    trackId: 'E1',
                    durationSec: 5,
                    filterName: fx.name,
                    filterCss: fx.css,
                  })
                }
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-1 flex flex-col gap-1 text-left"
              >
                <div className="aspect-video rounded overflow-hidden bg-studio-bg">
                  <ImageWithFallback
                    src={STITCH_IMAGES.thumbBrollStudio}
                    alt={fx.name}
                    className="w-full h-full object-cover"
                    style={{ filter: fx.css }}
                  />
                </div>
                <span className="font-label text-[11px] text-on-surface truncate px-0.5">{fx.name}</span>
              </button>
            ))}
          </div>
        );

      case 'stickers':
        return (
          <div className="grid grid-cols-3 gap-2">
            {STICKER_PRESETS.filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() =>
                  addPresetClip({
                    kind: 'text',
                    name: s.name,
                    trackId: 'T1',
                    durationSec: 3,
                    textContent: s.name,
                  })
                }
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-2 flex flex-col items-center gap-1 text-center"
              >
                <span className="material-symbols-outlined text-[18px] text-on-primary-container">
                  {s.icon}
                </span>
                <span className="font-label text-[10px] text-on-surface truncate w-full">{s.name}</span>
              </button>
            ))}
          </div>
        );

      case 'overlays':
        return (
          <div className="grid grid-cols-2 gap-2">
            {OVERLAY_PRESETS.filter((o) => !q || o.name.toLowerCase().includes(q)).map((o) => (
              <button
                key={o.name}
                type="button"
                onClick={() =>
                  addPresetClip({
                    kind: 'overlay',
                    name: o.name,
                    trackId: 'V3',
                    durationSec: 4,
                  })
                }
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-1.5 flex flex-col gap-1 text-left"
              >
                <div className="h-11 rounded border border-outline/60" style={{ background: o.background }} />
                <span className="font-label text-[11px] text-on-surface truncate">{o.name}</span>
              </button>
            ))}
          </div>
        );

      case 'audio': {
        const audioMedia = mediaAssets.filter((m) => m.kind === 'audio');
        return (
          <div className="flex flex-col gap-3">
            <label className="p-2.5 rounded-lg border border-dashed border-warning/60 bg-warning-container/20 hover:bg-warning-container/30 cursor-pointer flex items-center justify-center gap-2 text-on-warning-container font-label text-label-sm">
              <span className="material-symbols-outlined text-[16px]">audio_file</span>
              <span>Import WAV / MP3 / AAC</span>
              <input type="file" multiple accept="audio/*" onChange={handleVideoFileUpload} className="hidden" />
            </label>
            {audioMedia.length > 0 ? (
              <div className="flex flex-col gap-2">
                {audioMedia.map((a) => (
                  <div
                    key={a.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/x-seawhale-media', a.id)}
                    className="p-2.5 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-label text-[11px] text-on-surface truncate block">{a.name}</span>
                      <div className="h-4 mt-1">{renderWaveformBars(a.waveformPeaks)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addClipFromMedia(a, 'A1')}
                      className="px-2 py-1 rounded bg-primary text-on-primary font-label text-[10px] font-semibold shrink-0"
                    >
                      + A1
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-on-surface-variant">
                Import real audio stems above or browse reference stems below (require imported audio files for FFmpeg render).
              </p>
            )}
            <div className="flex flex-col gap-1.5 opacity-75">
              {AUDIO_STEMS.filter((a) => !q || a.name.toLowerCase().includes(q)).map((a) => (
                <div
                  key={a.name}
                  className="p-2 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between gap-2 text-[10px]"
                >
                  <span className="text-on-surface-variant truncate">{a.name}</span>
                  <span className="font-mono text-on-surface-variant">{a.dur}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'motion':
      case 'templates':
        return (
          <div className="grid grid-cols-2 gap-2">
            {MOTION_PRESETS.map((m) => (
              <button
                key={m.name}
                type="button"
                onClick={() => {
                  if (primarySelectedClip) {
                    updateClipProps(primarySelectedClip.id, { motionPreset: m.name });
                    setVideoSubtab('transform');
                    showToast(`Applied "${m.name}" to ${primarySelectedClip.name}`);
                  } else {
                    showToast('Select a timeline clip first');
                  }
                }}
                className="rounded-lg border border-outline bg-surface-container-low hover:border-primary p-1.5 flex flex-col gap-1 text-left"
              >
                <div className="h-9 rounded bg-studio-bg border border-outline/60 flex items-center justify-center px-1">
                  <svg viewBox="0 0 60 28" className="w-full h-7">
                    <path d={m.path} fill="none" stroke="#3F9299" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="font-label text-[11px] text-on-surface truncate">{m.name}</span>
              </button>
            ))}
          </div>
        );
    }
  };

  // Generate ruler tick marks cleanly based on zoom
  const tickIntervalSec = pxPerSec >= 35 ? 2 : pxPerSec >= 18 ? 5 : 10;
  const rulerTicks = useMemo(() => {
    const arr: number[] = [];
    for (let t = 0; t <= canvasDurationSec; t += tickIntervalSec) {
      arr.push(t);
    }
    return arr;
  }, [canvasDurationSec, tickIntervalSec]);

  return (
    <div className="h-screen bg-studio-bg text-on-background flex flex-col overflow-hidden select-none">
      {/* Top Studio Header */}
      <header className="h-12 bg-surface-container-low border-b border-outline px-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-8 h-8 rounded-lg border border-outline bg-surface hover:border-primary flex items-center justify-center text-on-surface-variant hover:text-on-surface"
            title="Back to Dashboard"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          </button>
          <SeaWhaleLogo size={26} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-headline text-label-lg font-semibold text-on-surface truncate">
                {activeProject.name}
              </span>
              <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-surface border border-outline font-mono text-[10px] text-primary">
                {activeProject.resolution} • {activeProject.fps}fps
              </span>
              {activeProject.isDemo && (
                <span className="px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container font-mono text-[9px]">
                  DEMO
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={undoTimeline}
            title="Undo (Ctrl/Cmd+Z)"
            className="px-2 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary disabled:opacity-40 font-label text-[11px] inline-flex items-center gap-1 text-on-surface"
          >
            <span className="material-symbols-outlined text-[15px]">undo</span>
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redoTimeline}
            title="Redo (Ctrl/Cmd+Shift+Z)"
            className="px-2 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary disabled:opacity-40 font-label text-[11px] inline-flex items-center gap-1 text-on-surface"
          >
            <span className="material-symbols-outlined text-[15px]">redo</span>
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/versions')}
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-sm text-on-surface"
          >
            <span className="material-symbols-outlined text-[15px]">history</span>
            <span>v{Math.max(1, versions.length)}</span>
          </button>
          <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-outline bg-surface px-1.5 py-1">
            <span className="material-symbols-outlined text-[14px] text-on-surface-variant">space_dashboard</span>
            <select
              aria-label="Workspace layout preset"
              value={workspacePreset}
              onChange={(e) => {
                const value = e.target.value;
                if (value !== 'custom') applyWorkspacePreset(value as 'balanced' | 'preview' | 'timeline');
              }}
              className="bg-transparent text-[10px] text-on-surface outline-none cursor-pointer"
              title="Choose a fixed workspace preset"
            >
              <option value="balanced">Balanced</option>
              <option value="preview">Preview Focus</option>
              <option value="timeline">Timeline Focus</option>
              <option value="custom">Custom</option>
            </select>
            <button
              type="button"
              onClick={resetWorkspaceLayout}
              title="Reset workspace layout"
              aria-label="Reset workspace layout"
              className="w-6 h-6 rounded text-on-surface-variant hover:text-primary hover:bg-primary-container/40 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[14px]">restart_alt</span>
            </button>
          </div>
          <button
            type="button"
            disabled={aiRunning}
            onClick={runGeminiDirector}
            className="px-3 py-1.5 rounded-lg bg-primary-container border border-primary/50 text-on-primary-container font-label text-label-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[15px] text-primary">auto_awesome</span>
            <span>{aiRunning ? 'AI Running...' : 'AI Director'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/export')}
            className="px-3.5 py-1.5 rounded-lg bg-secondary text-on-secondary font-label text-label-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[15px]">ios_share</span>
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* AI Director 9-Phase Control Bar */}
      {aiBarVisible && (
        <div className="bg-surface border-b border-primary/40 px-3 py-1.5 flex items-center justify-between gap-3 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            <span className="font-mono text-[10px] text-on-primary-container font-semibold">
              AI DIRECTOR
            </span>
          </div>
          <div className="flex items-center gap-1">
            {AI_PHASES.map((ph) => (
              <span
                key={ph}
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] border shrink-0 ${
                  aiPhase === ph
                    ? 'border-primary bg-primary-container text-on-primary-container font-semibold'
                    : 'border-outline bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {ph}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAiBarVisible(false)}
            className="text-on-surface-variant hover:text-on-surface text-xs font-mono shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Middle 3-Column Studio Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Vertical Icon Rail (56px) */}
        <nav
          aria-label="Editor Tools"
          className="w-14 bg-surface-container-low border-r border-outline flex flex-col items-center py-2 gap-1 overflow-y-auto no-scrollbar shrink-0"
        >
          {RAIL_ITEMS.map((item) => {
            const active = rail === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRail(item.id);
                  setAssetPanelCollapsed(false);
                  setMobilePanelOpen(true);
                }}
                className={`w-11 py-1.5 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary-container border border-primary/40'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface'
                }`}
                title={item.label}
              >
                <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                <span className="font-label text-[9px] leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
        {assetPanelCollapsed && (
          <button type="button" onClick={() => setAssetPanelCollapsed(false)} title="Show asset browser" aria-label="Show asset browser" className="hidden lg:flex w-7 shrink-0 items-center justify-center border-r border-outline bg-surface-container-low text-on-surface-variant hover:text-primary">
            <span className="material-symbols-outlined text-[16px]">left_panel_open</span>
          </button>
        )}

        {/* Docked Asset Browser: fixed position, user-adjustable width */}
        {!assetPanelCollapsed && (
          <aside style={{ width: `${assetPanelWidth}px` }} className="hidden lg:flex bg-surface border-r border-outline flex-col shrink-0 min-h-0">
          <div className="p-3 border-b border-outline flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-md text-on-surface capitalize truncate">
                {rail.replace('-', ' ')}
              </h2>
              <div className="flex items-center gap-1 shrink-0">
                <span className="font-mono text-[10px] text-on-surface-variant">
                  {rail === 'media' ? `${mediaAssets.length} File(s)` : 'Library'}
                </span>
                <button type="button" onClick={() => { setAssetPanelCollapsed(true); setWorkspacePreset('custom'); }} title="Collapse asset browser" aria-label="Collapse asset browser" className="w-6 h-6 rounded hover:bg-primary-container/40 text-on-surface-variant hover:text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[15px]">left_panel_close</span>
                </button>
              </div>
            </div>
            <input
              type="search"
              value={browserSearch}
              onChange={(e) => setBrowserSearch(e.target.value)}
              placeholder={`Search ${rail}...`}
              className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline text-[12px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex-1 overflow-y-auto p-3 select-text">{renderDockedBrowserContent()}</div>
          </aside>
        )}
        {!assetPanelCollapsed && (
          <div
            role="separator"
            aria-label="Resize asset browser"
            aria-orientation="vertical"
            tabIndex={0}
            onPointerDown={(event) => resizeDockedPanelFromPointer(event, 'asset')}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                setAssetPanelWidth((width) => Math.max(210, Math.min(340, width + (event.key === 'ArrowRight' ? 16 : -16))));
                setWorkspacePreset('custom');
              }
            }}
            onDoubleClick={() => { setAssetPanelWidth(248); setWorkspacePreset('custom'); }}
            title="Drag to resize asset browser"
            className="hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-outline/40 hover:bg-primary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary touch-none group"
          >
            <span className="h-10 w-0.5 rounded-full bg-on-surface-variant/50 group-hover:bg-white" />
          </div>
        )}

        {/* Center Preview Monitor */}
        <main className="flex-1 min-w-0 bg-studio-bg flex flex-col justify-between p-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-surface border border-outline font-mono text-[10px] text-on-primary-container truncate">
                {activeVisualClip
                  ? `${activeVisualClip.trackId}: ${activeVisualClip.name}`
                  : timeline.clips.length === 0
                    ? 'Empty Timeline'
                    : 'Gap'}
              </span>
              {compareRaw && (
                <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-mono text-[10px]">
                  Raw Preview
                </span>
              )}
              {aiOperations.length > 0 && (
                <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container font-mono text-[10px]">
                  {aiOperations.filter((o) => o.accepted).length} AI Ops
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setCompareRaw((c) => !c)}
                className={`px-2 py-1 rounded border font-mono text-[10px] ${
                  compareRaw
                    ? 'border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Before / After
              </button>
              <button
                type="button"
                onClick={() => setSafeZones((s) => !s)}
                className={`px-2 py-1 rounded border font-mono text-[10px] ${
                  safeZones
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Safe Margins
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1 rounded border border-outline bg-surface text-on-surface-variant hover:text-on-surface"
                title="Fullscreen preview"
              >
                <span className="material-symbols-outlined text-[15px]">fullscreen</span>
              </button>
            </div>
          </div>

          {/* Monitor Frame */}
          <div
            ref={previewContainerRef}
            className="flex-1 min-h-0 flex items-center justify-center relative rounded-xl border border-outline bg-background overflow-hidden"
          >
            {activeVisualClip && activeVisualMedia ? (
              <div
                className="relative w-full h-full flex items-center justify-center overflow-hidden"
                style={{ transform: `scale(${(activeVisualClip.scale ?? 100) / 100})` }}
              >
                {activeVisualMedia.kind === 'video' && activeVisualMedia.localUrl ? (
                  <video
                    ref={videoRef}
                    src={activeVisualMedia.localUrl}
                    playsInline
                    preload="auto"
                    className="max-w-full max-h-full object-contain"
                    style={{ filter: computedPreviewFilter }}
                  />
                ) : (
                  <ImageWithFallback
                    src={activeVisualMedia.localUrl || activeVisualMedia.thumbnail}
                    alt={activeVisualClip.name}
                    className="max-w-full max-h-full object-contain"
                    style={{ filter: computedPreviewFilter }}
                  />
                )}
              </div>
            ) : timeline.clips.length === 0 ? (
              <div className="p-6 text-center max-w-md flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-[40px] text-primary">movie_edit</span>
                <h3 className="font-headline text-title-md text-on-surface">
                  Blank Sequence Ready
                </h3>
                <p className="text-body-sm text-on-surface-variant">
                  Import MP4, MOV, WAV, or MP3 media on the left and drag clips onto the timeline below to start editing.
                </p>
                <div className="flex flex-wrap justify-center gap-2 mt-1">
                  <label className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-sm font-semibold cursor-pointer hover:opacity-90">
                    Import Media
                    <input
                      type="file"
                      multiple
                      accept="video/*,audio/*,image/*"
                      onChange={handleVideoFileUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => loadDemoProject()}
                    className="px-3.5 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-sm text-on-surface"
                  >
                    Load Sample Demo
                  </button>
                </div>
              </div>
            ) : activeAudioTrackClips.length > 0 ? (
              <div className="p-6 text-center flex flex-col items-center gap-3 w-full max-w-sm">
                <span className="material-symbols-outlined text-[36px] text-warning">graphic_eq</span>
                <p className="font-mono text-xs text-on-surface">
                  Audio Playing: {activeAudioTrackClips.map((c) => c.name).join(', ')}
                </p>
              </div>
            ) : (
              <div className="text-center font-mono text-xs text-on-surface-variant">
                Black Gap • Move playhead over a clip
              </div>
            )}

            {safeZones && (
              <div className="absolute inset-6 border border-dashed border-primary/50 pointer-events-none">
                <div className="absolute inset-6 border border-dotted border-secondary/50" />
              </div>
            )}

            {/* Live active text / caption clips */}
            {activeTextClips.map((tc) => (
              <div
                key={tc.id}
                className={`absolute left-1/2 -translate-x-1/2 px-3 py-1.5 rounded bg-studio-bg/90 pointer-events-none ${
                  tc.trackId === 'T2'
                    ? 'bottom-4 border border-outline text-body-sm text-on-surface'
                    : 'bottom-14 border-l-2 border-primary font-label text-label-sm text-on-surface'
                }`}
              >
                {tc.textContent || tc.name}
              </div>
            ))}
          </div>

          {/* Transport Bar with Real Synchronized Controls, Speed & Audible Master Volume */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="font-mono text-xs text-on-surface font-tabular">
              {formatTimecode(timeline.playheadSec, activeProject.fps)}{' '}
              <span className="text-on-surface-variant">
                / {formatTimecode(sequenceEndSec, activeProject.fps)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepFrame(-1)}
                className="w-8 h-8 rounded-lg border border-outline bg-surface hover:border-primary flex items-center justify-center text-on-surface"
                title="Previous frame (Left Arrow)"
              >
                <span className="material-symbols-outlined text-[16px]">skip_previous</span>
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center hover:opacity-90"
                title={playing ? 'Pause (Space)' : 'Play (Space)'}
                aria-label={playing ? 'Pause playback' : 'Start playback'}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {playing ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => stepFrame(1)}
                className="w-8 h-8 rounded-lg border border-outline bg-surface hover:border-primary flex items-center justify-center text-on-surface"
                title="Next frame (Right Arrow)"
              >
                <span className="material-symbols-outlined text-[16px]">skip_next</span>
              </button>
            </div>

            {/* Playback Speed + Preview Master Volume */}
            <div className="flex items-center gap-3">
              <select
                value={timeline.playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                aria-label="Playback speed"
                className="px-2 py-1 rounded border border-outline bg-surface font-mono text-[11px] text-on-surface"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2x</option>
              </select>

              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-outline bg-surface">
                <button
                  type="button"
                  onClick={() => setPreviewMuted(!timeline.previewMuted)}
                  title={timeline.previewMuted ? 'Unmute preview audio' : 'Mute preview audio'}
                  aria-label="Toggle preview mute"
                  className="text-on-surface-variant hover:text-on-surface flex items-center"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {timeline.previewMuted || timeline.previewVolume === 0
                      ? 'volume_off'
                      : timeline.previewVolume < 45
                        ? 'volume_down'
                        : 'volume_up'}
                  </span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={timeline.previewMuted ? 0 : timeline.previewVolume}
                  onChange={(e) => setPreviewVolume(Number(e.target.value))}
                  aria-label="Preview playback volume"
                  title="Preview monitor volume (does not alter exported audio gain)"
                  className="w-20 accent-primary cursor-pointer"
                />
                <span className="font-mono text-[10px] text-on-surface-variant w-8 text-right font-tabular">
                  {timeline.previewMuted ? '0%' : `${timeline.previewVolume}%`}
                </span>
              </div>
            </div>
          </div>
        </main>

        {/* Right Context-Sensitive Inspector: fixed position, user-adjustable width */}
        {!inspectorPanelCollapsed && (
        <aside style={{ width: `${inspectorPanelWidth}px` }} className="hidden lg:flex bg-surface border-l border-outline flex-col shrink-0 min-h-0 select-text">
          <div className="p-3 border-b border-outline flex items-start justify-between gap-2">
            <div className="min-w-0">
            <span className="font-mono text-[10px] uppercase text-primary">
              {showAiInspector
                ? 'Telemetry & Operations'
                : primarySelectedClip
                  ? `${primarySelectedClip.trackId} • ${primarySelectedClip.kind}`
                  : 'Inspector'}
            </span>
            <h2 className="font-headline text-title-md text-on-surface truncate mt-0.5">
              {showAiInspector
                ? 'Gemini AI Director Session'
                : primarySelectedClip
                  ? primarySelectedClip.name
                  : 'No Clip Selected'}
            </h2>
            </div>
            <button type="button" onClick={() => { setInspectorPanelCollapsed(true); setWorkspacePreset('custom'); }} title="Collapse inspector" aria-label="Collapse inspector" className="w-6 h-6 rounded hover:bg-primary-container/40 text-on-surface-variant hover:text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[15px]">right_panel_close</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
            {showAiInspector ? (
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] uppercase text-on-surface-variant">
                  Gemini AI Director Telemetry
                </span>
                {aiLog.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">
                    Click AI Director to run real Gemini editing plan analysis.
                  </p>
                ) : (
                  aiLog.map((entry, idx) => (
                    <div
                      key={`${entry.time}-${idx}`}
                      className="p-2 rounded-lg border border-outline bg-surface-container-low text-[11px]"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-primary">
                        <span>{entry.phase}</span>
                        <span>{entry.status}</span>
                      </div>
                      <p className="text-on-surface mt-0.5">{entry.label}</p>
                    </div>
                  ))
                )}
              </div>
            ) : !primarySelectedClip ? (
              <div className="p-4 rounded-lg border border-outline bg-surface-container-low text-body-sm text-on-surface-variant">
                Click any clip on the timeline to edit color grade, trim bounds, audio gain (dB), fades, or title text.
              </div>
            ) : (
              <>
                {/* Clip Timing Readout */}
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                  <div className="p-2 rounded bg-surface-container-low border border-outline">
                    <span className="text-on-surface-variant block">Start</span>
                    <span>{primarySelectedClip.startSec.toFixed(2)}s</span>
                  </div>
                  <div className="p-2 rounded bg-surface-container-low border border-outline">
                    <span className="text-on-surface-variant block">In / Out</span>
                    <span>
                      {primarySelectedClip.sourceInSec.toFixed(1)}–{primarySelectedClip.sourceOutSec.toFixed(1)}s
                    </span>
                  </div>
                  <div className="p-2 rounded bg-surface-container-low border border-outline">
                    <span className="text-on-surface-variant block">Dur</span>
                    <span>{primarySelectedClip.durationSec.toFixed(2)}s</span>
                  </div>
                </div>

                {(primarySelectedClip.kind === 'video' || primarySelectedClip.kind === 'image') && (
                  <>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-container-low border border-outline">
                      {(['grade', 'transform', 'audio'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setVideoSubtab(tab)}
                          className={`py-1 rounded font-label text-[11px] capitalize ${
                            videoSubtab === tab
                              ? 'bg-primary text-on-primary font-semibold'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    {videoSubtab === 'grade' && (
                      <div className="flex flex-col gap-3">
                        <div>
                          <div className="flex justify-between font-mono text-[11px] mb-1">
                            <span className="text-on-surface-variant">Contrast</span>
                            <span className="text-on-surface">{primarySelectedClip.contrast ?? 100}%</span>
                          </div>
                          <input
                            type="range"
                            min={60}
                            max={160}
                            value={primarySelectedClip.contrast ?? 100}
                            onChange={(e) =>
                              updateClipProps(primarySelectedClip.id, { contrast: Number(e.target.value) })
                            }
                            className="w-full accent-primary"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between font-mono text-[11px] mb-1">
                            <span className="text-on-surface-variant">Saturation</span>
                            <span className="text-on-surface">{primarySelectedClip.saturation ?? 100}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={180}
                            value={primarySelectedClip.saturation ?? 100}
                            onChange={(e) =>
                              updateClipProps(primarySelectedClip.id, { saturation: Number(e.target.value) })
                            }
                            className="w-full accent-primary"
                          />
                        </div>
                        <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline text-[11px]">
                          <span className="text-on-surface-variant block">Active LUT</span>
                          <span className="font-mono text-primary">
                            {primarySelectedClip.filterName || activeFilterName}
                          </span>
                        </div>
                      </div>
                    )}

                    {videoSubtab === 'transform' && (
                      <div className="flex flex-col gap-3">
                        <div>
                          <div className="flex justify-between font-mono text-[11px] mb-1">
                            <span className="text-on-surface-variant">Scale</span>
                            <span className="text-on-surface">{primarySelectedClip.scale ?? 100}%</span>
                          </div>
                          <input
                            type="range"
                            min={60}
                            max={160}
                            value={primarySelectedClip.scale ?? 100}
                            onChange={(e) =>
                              updateClipProps(primarySelectedClip.id, { scale: Number(e.target.value) })
                            }
                            className="w-full accent-primary"
                          />
                        </div>
                        {primarySelectedClip.motionPreset && (
                          <div className="p-2 rounded bg-surface-container-low border border-outline text-xs font-mono text-primary">
                            Motion: {primarySelectedClip.motionPreset}
                          </div>
                        )}
                      </div>
                    )}

                    {videoSubtab === 'audio' && (
                      <div className="flex flex-col gap-3">
                        {primarySelectedMedia?.waveformPeaks &&
                          primarySelectedMedia.waveformPeaks.length > 0 && (
                            <div className="h-12 p-2 rounded-lg border border-outline bg-studio-bg">
                              {renderWaveformBars(primarySelectedMedia.waveformPeaks, 'text-primary')}
                            </div>
                          )}
                        <div>
                          <div className="flex justify-between font-mono text-[11px] mb-1">
                            <span className="text-on-surface-variant">Export Audio Gain</span>
                            <span className="text-on-surface">
                              {(primarySelectedClip.exportGainDb ?? 0) > 0 ? '+' : ''}
                              {primarySelectedClip.exportGainDb ?? 0} dB
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-24}
                            max={12}
                            step={0.5}
                            value={primarySelectedClip.exportGainDb ?? 0}
                            onChange={(e) =>
                              updateClipProps(primarySelectedClip.id, { exportGainDb: Number(e.target.value) })
                            }
                            aria-label="Export audio gain dB"
                            className="w-full accent-warning"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                              Fade In ({(primarySelectedClip.fadeInSec ?? 0).toFixed(1)}s)
                            </label>
                            <input
                              type="range"
                              min={0}
                              max={Math.min(10, primarySelectedClip.durationSec / 2)}
                              step={0.1}
                              value={primarySelectedClip.fadeInSec ?? 0}
                              onChange={(e) =>
                                updateClipProps(primarySelectedClip.id, { fadeInSec: Number(e.target.value) })
                              }
                              className="w-full accent-primary"
                            />
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                              Fade Out ({(primarySelectedClip.fadeOutSec ?? 0).toFixed(1)}s)
                            </label>
                            <input
                              type="range"
                              min={0}
                              max={Math.min(10, primarySelectedClip.durationSec / 2)}
                              step={0.1}
                              value={primarySelectedClip.fadeOutSec ?? 0}
                              onChange={(e) =>
                                updateClipProps(primarySelectedClip.id, { fadeOutSec: Number(e.target.value) })
                              }
                              className="w-full accent-primary"
                            />
                          </div>
                        </div>
                        <label className="flex items-center gap-2 font-label text-label-sm text-on-surface cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(primarySelectedClip.muted)}
                            onChange={(e) =>
                              updateClipProps(primarySelectedClip.id, { muted: e.target.checked })
                            }
                            className="accent-secondary"
                          />
                          <span>Mute clip audio</span>
                        </label>
                      </div>
                    )}
                  </>
                )}

                {primarySelectedClip.kind === 'audio' && (
                  <div className="flex flex-col gap-3">
                    <div className="h-14 p-2 rounded-lg border border-outline bg-studio-bg">
                      {renderWaveformBars(primarySelectedMedia?.waveformPeaks, 'text-warning')}
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[11px] mb-1">
                        <span className="text-on-surface-variant">Export Audio Gain</span>
                        <span className="text-on-surface">
                          {(primarySelectedClip.exportGainDb ?? 0) > 0 ? '+' : ''}
                          {primarySelectedClip.exportGainDb ?? 0} dB
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-24}
                        max={12}
                        step={0.5}
                        value={primarySelectedClip.exportGainDb ?? 0}
                        onChange={(e) =>
                          updateClipProps(primarySelectedClip.id, { exportGainDb: Number(e.target.value) })
                        }
                        aria-label="Export audio gain dB"
                        className="w-full accent-warning"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[11px] mb-1">
                        <span className="text-on-surface-variant">Fade In</span>
                        <span className="text-on-surface">{(primarySelectedClip.fadeInSec ?? 0).toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.min(10, primarySelectedClip.durationSec / 2)}
                        step={0.1}
                        value={primarySelectedClip.fadeInSec ?? 0}
                        onChange={(e) =>
                          updateClipProps(primarySelectedClip.id, { fadeInSec: Number(e.target.value) })
                        }
                        className="w-full accent-primary"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-[11px] mb-1">
                        <span className="text-on-surface-variant">Fade Out</span>
                        <span className="text-on-surface">{(primarySelectedClip.fadeOutSec ?? 0).toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.min(10, primarySelectedClip.durationSec / 2)}
                        step={0.1}
                        value={primarySelectedClip.fadeOutSec ?? 0}
                        onChange={(e) =>
                          updateClipProps(primarySelectedClip.id, { fadeOutSec: Number(e.target.value) })
                        }
                        className="w-full accent-primary"
                      />
                    </div>
                    <label className="flex items-center gap-2 font-label text-label-sm text-on-surface cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(primarySelectedClip.muted)}
                        onChange={(e) =>
                          updateClipProps(primarySelectedClip.id, { muted: e.target.checked })
                        }
                        className="accent-secondary"
                      />
                      <span>Mute audio clip</span>
                    </label>
                  </div>
                )}

                {primarySelectedClip.kind === 'text' && (
                  <div className="flex flex-col gap-3">
                    <label className="font-label text-label-sm text-on-surface-variant">
                      Overlay Copy ({primarySelectedClip.trackId})
                    </label>
                    <input
                      type="text"
                      value={primarySelectedClip.textContent ?? primarySelectedClip.name}
                      onChange={(e) =>
                        updateClipProps(primarySelectedClip.id, { textContent: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface"
                    />
                  </div>
                )}

                <div className="pt-3 border-t border-outline flex gap-2">
                  <button
                    type="button"
                    onClick={duplicateSelectedClips}
                    className="flex-1 py-1.5 rounded-lg border border-outline bg-surface-container-low hover:border-primary font-label text-[11px] text-on-surface"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedClips}
                    className="flex-1 py-1.5 rounded-lg border border-error/50 text-error hover:bg-error-container/40 font-label text-[11px]"
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
        )}
        {!inspectorPanelCollapsed && (
          <div
            role="separator"
            aria-label="Resize properties inspector"
            aria-orientation="vertical"
            tabIndex={0}
            onPointerDown={(event) => resizeDockedPanelFromPointer(event, 'inspector')}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                setInspectorPanelWidth((width) => Math.max(220, Math.min(340, width + (event.key === 'ArrowRight' ? 16 : -16))));
                setWorkspacePreset('custom');
              }
            }}
            onDoubleClick={() => { setInspectorPanelWidth(260); setWorkspacePreset('custom'); }}
            title="Drag to resize properties inspector"
            className="hidden lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center bg-outline/40 hover:bg-primary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary touch-none group"
          >
            <span className="h-10 w-0.5 rounded-full bg-on-surface-variant/50 group-hover:bg-white" />
          </div>
        )}
        {inspectorPanelCollapsed && (
          <button type="button" onClick={() => setInspectorPanelCollapsed(false)} title="Show inspector" className="hidden lg:flex w-7 shrink-0 items-center justify-center border-l border-outline bg-surface-container-low text-on-surface-variant hover:text-primary">
            <span className="material-symbols-outlined text-[16px]">right_panel_open</span>
          </button>
        )}
      </div>

      {/* Single, easy-to-grab divider: drag down for a larger preview; up for a larger timeline. */}
      <div
        role="separator"
        aria-label="Resize preview and timeline"
        aria-orientation="horizontal"
        aria-valuenow={Math.round(timelinePanelHeight)}
        aria-valuemin={150}
        aria-valuemax={Math.max(300, Math.min(520, Math.round(window.innerHeight * 0.62)))}
        tabIndex={0}
        onPointerDown={resizeTimelineFromPointer}
        onKeyDown={handleTimelineResizeKeyDown}
        onDoubleClick={() => { setTimelinePanelHeight(230); setWorkspacePreset('balanced'); }}
        title="Drag down to enlarge the video preview. Drag up to enlarge the timeline. Double-click to reset."
        className="h-3.5 shrink-0 flex items-center justify-center cursor-row-resize select-none border-y border-outline/80 bg-surface-container-low hover:bg-primary-container/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary z-30 touch-none"
      >
        <span className="pointer-events-none block h-1 w-12 rounded-full bg-on-surface-variant/60 transition-colors" />
      </div>

      {/* Bottom 9-Track Interactive Timeline */}
      <section
        style={{ height: `${timelinePanelHeight}px` }}
        className="bg-surface-container-low border-t border-outline flex flex-col shrink-0 min-h-[150px]"
      >
        {/* Timeline Toolbar */}
        <div className="h-9 border-b border-outline px-3 flex items-center justify-between gap-3 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => splitClipAtPlayhead()}
              title="Split clip at playhead (S)"
              className="px-2 py-1 rounded border border-outline bg-surface hover:border-primary font-label text-[11px] inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[13px]">content_cut</span>
              <span>Split</span>
            </button>
            <button
              type="button"
              disabled={selectedClipIds.length === 0}
              onClick={duplicateSelectedClips}
              title="Duplicate selected clip(s) (Ctrl/Cmd+D)"
              className="px-2 py-1 rounded border border-outline bg-surface hover:border-primary disabled:opacity-40 font-label text-[11px] inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[13px]">content_copy</span>
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              disabled={selectedClipIds.length === 0}
              onClick={deleteSelectedClips}
              title="Delete selected clip(s) (Delete)"
              className="px-2 py-1 rounded border border-outline bg-surface hover:border-error hover:text-error disabled:opacity-40 font-label text-[11px] inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[13px]">delete</span>
              <span>Delete</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapping(!timeline.snapping)}
              className={`px-2 py-1 rounded border font-label text-[11px] inline-flex items-center gap-1 ${
                timeline.snapping
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline bg-surface text-on-surface-variant'
              }`}
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              <span>Snap</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[10px] text-on-surface-variant">
              {selectedClipIds.length > 0 ? `${selectedClipIds.length} selected • ` : ''}
              Zoom {timeline.zoom}%
            </span>
            <input
              type="range"
              min={50}
              max={350}
              value={timeline.zoom}
              onChange={(e) => setTimelineZoom(Number(e.target.value))}
              className="w-24 accent-primary"
              aria-label="Timeline zoom"
            />
          </div>
        </div>

        {/* Ruler & 9 Tracks */}
        <div ref={timelineScrollRef} className="flex-1 overflow-auto relative">
          <div className="flex min-w-full" style={{ width: `${176 + canvasWidthPx}px` }}>
            {/* Sticky Left Track Headers */}
            <div className="w-44 shrink-0 border-r border-outline bg-surface-container-low sticky left-0 z-20">
              <div className="h-6 border-b border-outline px-2 flex items-center justify-between font-mono text-[10px] text-on-surface-variant">
                <span>TRACKS (9)</span>
                <span>V / M / S / L</span>
              </div>
              {timeline.tracks.map((tr) => (
                <div
                  key={tr.id}
                  style={{ height: `${ROW_HEIGHT}px` }}
                  className="border-b border-outline/60 px-2 flex items-center justify-between gap-1 text-[11px]"
                >
                  <span
                    className={`font-mono text-[10px] truncate ${
                      !tr.visible || tr.muted ? 'text-on-surface-variant opacity-60' : 'text-on-surface'
                    }`}
                  >
                    {tr.label}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {tr.kind !== 'audio' && (
                      <button
                        type="button"
                        onClick={() => toggleTrackProp(tr.id, 'visible')}
                        className={`w-4 h-4 rounded flex items-center justify-center ${
                          !tr.visible ? 'text-error' : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                        title={tr.visible ? 'Hide track' : 'Show track'}
                      >
                        <span className="material-symbols-outlined text-[12px]">
                          {tr.visible ? 'visibility' : 'visibility_off'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleTrackProp(tr.id, 'muted')}
                      className={`w-4 h-4 rounded font-mono text-[9px] ${
                        tr.muted ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                      title="Mute track"
                    >
                      M
                    </button>
                    {tr.kind === 'audio' && (
                      <button
                        type="button"
                        onClick={() => toggleTrackProp(tr.id, 'solo')}
                        className={`w-4 h-4 rounded font-mono text-[9px] ${
                          tr.solo ? 'bg-warning text-on-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                        title="Solo audio track"
                      >
                        S
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleTrackProp(tr.id, 'locked')}
                      className={`w-4 h-4 rounded flex items-center justify-center ${
                        tr.locked ? 'text-warning' : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                      title={tr.locked ? 'Unlock track' : 'Lock track'}
                    >
                      <span className="material-symbols-outlined text-[11px]">
                        {tr.locked ? 'lock' : 'lock_open'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Track Canvas */}
            <div className="relative timeline-grid" style={{ width: `${canvasWidthPx}px` }}>
              {/* Click + Drag Timecode Ruler */}
              <div
                onPointerDown={startRulerScrub}
                className="h-6 border-b border-outline bg-surface relative font-mono text-[10px] text-on-surface-variant cursor-ew-resize select-none"
              >
                {rulerTicks.map((t) => (
                  <div
                    key={t}
                    style={{ left: `${t * pxPerSec}px` }}
                    className="absolute top-0 bottom-0 border-l border-outline/70 pl-1 flex items-center pointer-events-none"
                  >
                    {`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`}
                  </div>
                ))}
              </div>

              {/* Vertical Playhead */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-secondary z-20 pointer-events-none"
                style={{ left: `${timeline.playheadSec * pxPerSec}px` }}
              >
                <div className="w-2.5 h-2.5 -ml-1 bg-secondary rotate-45" />
              </div>

              {/* Empty Timeline Overlay Instruction */}
              {timeline.clips.length === 0 && (
                <div className="pointer-events-none absolute inset-x-0 top-24 z-10 flex justify-center">
                  <div className="px-4 py-2 rounded-lg border border-dashed border-outline bg-studio-bg/90 font-label text-xs text-on-surface-variant">
                    Empty timeline — import media in the left panel and drag or click "+ Timeline" to place clips on V1–V3 or A1–A3
                  </div>
                </div>
              )}

              {/* 9 Track Lanes */}
              <div ref={trackRowsRef} className="flex flex-col">
                {timeline.tracks.map((tr) => {
                  const laneClips = timeline.clips.filter((c) => c.trackId === tr.id);
                  const isDropTarget = dragOverTrackId === tr.id;
                  return (
                    <div
                      key={tr.id}
                      style={{ height: `${ROW_HEIGHT}px` }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverTrackId(tr.id);
                      }}
                      onDragLeave={() => setDragOverTrackId(null)}
                      onDrop={(e) => handleTrackDrop(e, tr.id)}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) {
                          setSelectedClipIds([]);
                        }
                      }}
                      className={`relative border-b border-outline/50 transition-colors ${
                        isDropTarget
                          ? 'bg-primary-container/30'
                          : tr.locked
                            ? 'bg-studio-bg/50'
                            : ''
                      }`}
                    >
                      {laneClips.map((clip) => {
                        const isSelected = selectedClipIds.includes(clip.id);
                        const leftPx = clip.startSec * pxPerSec;
                        const widthPx = Math.max(20, clip.durationSec * pxPerSec);
                        const clipMedia = clip.sourceMediaId
                          ? mediaAssets.find((m) => m.id === clip.sourceMediaId)
                          : undefined;

                        return (
                          <div
                            key={clip.id}
                            data-clip-id={clip.id}
                            style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                            onPointerDown={(e) => startClipDrag(e, clip)}
                            className={`absolute top-1 bottom-1 rounded border flex items-center overflow-hidden cursor-grab active:cursor-grabbing group ${clipBgClass(
                              clip
                            )} ${isSelected ? 'ring-2 ring-secondary border-secondary z-10' : ''}`}
                          >
                            {/* Left Trim Handle */}
                            <div
                              data-trim-edge="left"
                              onPointerDown={(e) => startClipTrim(e, clip, 'left')}
                              title="Drag to trim clip start"
                              className="w-2 h-full shrink-0 bg-on-surface/15 hover:bg-secondary cursor-ew-resize transition-colors"
                            />

                            {/* Clip Interior + Audio Waveform */}
                            <div className="flex-1 min-w-0 h-full relative px-1.5 flex items-center justify-between gap-1 pointer-events-none">
                              {clip.kind === 'audio' && (
                                <div className="absolute inset-0 opacity-35 px-1 py-0.5">
                                  {renderWaveformBars(clipMedia?.waveformPeaks, 'text-warning')}
                                </div>
                              )}
                              <span className="relative z-10 font-label text-[10px] text-on-surface truncate">
                                {clip.textContent || clip.name}
                              </span>
                              <span className="relative z-10 font-mono text-[9px] text-on-surface-variant shrink-0">
                                {clip.durationSec.toFixed(1)}s
                              </span>
                            </div>

                            {/* Right Trim Handle */}
                            <div
                              data-trim-edge="right"
                              onPointerDown={(e) => startClipTrim(e, clip, 'right')}
                              title="Drag to trim clip end"
                              className="w-2 h-full shrink-0 bg-on-surface/15 hover:bg-secondary cursor-ew-resize transition-colors"
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Drawer Sheet for Asset Browser on <lg viewports */}
      {mobilePanelOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-studio-bg/80 flex items-end">
          <div className="w-full max-h-[70vh] rounded-t-2xl border-t border-primary/50 bg-surface flex flex-col">
            <div className="px-4 py-2.5 border-b border-outline flex items-center justify-between">
              <span className="font-headline text-title-md text-on-surface capitalize">
                {rail.replace('-', ' ')}
              </span>
              <button
                type="button"
                onClick={() => setMobilePanelOpen(false)}
                className="px-2.5 py-1 rounded border border-outline text-xs text-on-surface"
              >
                Done
              </button>
            </div>
            <div className="p-4 overflow-y-auto">{renderDockedBrowserContent()}</div>
          </div>
        </div>
      )}

      {/* Media Delete Confirmation Modal Inside Editor */}
      {deleteMediaTarget && (
        <div className="fixed inset-0 z-50 bg-studio-bg/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-outline bg-surface p-6 shadow-2xl">
            <h2 className="font-headline text-title-lg text-on-surface">
              Delete "{deleteMediaTarget.name}"?
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-2">
              {getMediaClipUsageCount(deleteMediaTarget.id) > 0
                ? `This media is used by ${getMediaClipUsageCount(
                    deleteMediaTarget.id
                  )} clip(s) on the timeline. Deleting it will remove those timeline clips cleanly.`
                : 'This permanently removes the imported media file from this project.'}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteMediaTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline bg-surface-container-low font-label text-label-md text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMediaAsset(deleteMediaTarget.id, true);
                  if (previewMediaId === deleteMediaTarget.id) setPreviewMediaId(null);
                  setDeleteMediaTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-primary font-label text-label-md font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
