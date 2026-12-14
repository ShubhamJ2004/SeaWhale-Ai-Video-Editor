import type { ProjectTimelineState, TimelineClip, TrackId } from '../types/seawhale';

export type TrimEdge = 'left' | 'right';

export function isTrackCompatible(clipKind: TimelineClip['kind'], trackId: TrackId): boolean {
  if (clipKind === 'audio') return trackId === 'A1' || trackId === 'A2' || trackId === 'A3';
  if (clipKind === 'text') return trackId === 'T1' || trackId === 'T2';
  if (clipKind === 'effect' || clipKind === 'transition') return trackId === 'E1';
  return trackId === 'V1' || trackId === 'V2' || trackId === 'V3';
}

function roundMs(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function moveTimelineClip(
  timeline: ProjectTimelineState,
  clipId: string,
  targetStartSec: number,
  targetTrackId?: TrackId
): ProjectTimelineState {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip) return timeline;

  const sourceTrack = timeline.tracks.find((track) => track.id === clip.trackId);
  if (sourceTrack?.locked) return timeline;

  const destinationTrackId = targetTrackId && isTrackCompatible(clip.kind, targetTrackId)
    ? targetTrackId
    : clip.trackId;
  const destinationTrack = timeline.tracks.find((track) => track.id === destinationTrackId);
  if (destinationTrack?.locked) return timeline;

  const startSec = roundMs(Math.max(0, Number.isFinite(targetStartSec) ? targetStartSec : clip.startSec));
  return {
    ...timeline,
    clips: timeline.clips.map((item) =>
      item.id === clipId ? { ...item, startSec, trackId: destinationTrackId } : item
    ),
  };
}

export function trimTimelineClip(
  timeline: ProjectTimelineState,
  clipId: string,
  edge: TrimEdge,
  targetSec: number
): ProjectTimelineState {
  const clip = timeline.clips.find((item) => item.id === clipId);
  if (!clip) return timeline;
  if (timeline.tracks.find((track) => track.id === clip.trackId)?.locked) return timeline;

  const safeTarget = Math.max(0, Number.isFinite(targetSec) ? targetSec : clip.startSec);
  const minDuration = 0.2;
  const maxSourceDuration = clip.maxSourceDurationSec || Math.max(clip.sourceOutSec, clip.durationSec);

  const updated = edge === 'left'
    ? (() => {
        const clipEnd = clip.startSec + clip.durationSec;
        const minStart = Math.max(0, clip.startSec - clip.sourceInSec);
        const maxStart = clipEnd - minDuration;
        const nextStart = Math.max(minStart, Math.min(maxStart, safeTarget));
        const delta = nextStart - clip.startSec;
        const nextIn = Math.max(0, clip.sourceInSec + delta);
        const nextDuration = Math.max(minDuration, clipEnd - nextStart);
        return {
          ...clip,
          startSec: roundMs(nextStart),
          sourceInSec: roundMs(nextIn),
          durationSec: roundMs(nextDuration),
        };
      })()
    : (() => {
        const maxEnd = clip.kind === 'video' || clip.kind === 'audio'
          ? clip.startSec + (maxSourceDuration - clip.sourceInSec)
          : safeTarget;
        const clampedEnd = Math.max(clip.startSec + minDuration, Math.min(maxEnd, safeTarget));
        const nextDuration = clampedEnd - clip.startSec;
        return {
          ...clip,
          sourceOutSec: roundMs(clip.sourceInSec + nextDuration),
          durationSec: roundMs(nextDuration),
        };
      })();

  return {
    ...timeline,
    clips: timeline.clips.map((item) => item.id === clipId ? updated : item),
  };
}

export function splitTimelineAtPlayhead(
  timeline: ProjectTimelineState,
  selectedClipIds: string[] = [],
  explicitClipId?: string,
  createId: () => string = () => `clip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
): { timeline: ProjectTimelineState; rightClipIds: string[] } {
  const playheadSec = timeline.playheadSec;
  const lockedTrackIds = new Set(timeline.tracks.filter((track) => track.locked).map((track) => track.id));
  const canSplitAtPlayhead = (clip: TimelineClip) =>
    !lockedTrackIds.has(clip.trackId) &&
    playheadSec > clip.startSec + 0.1 &&
    playheadSec < clip.startSec + clip.durationSec - 0.1;

  const selectedCandidates = timeline.clips.filter((clip) => {
    if (explicitClipId && clip.id !== explicitClipId) return false;
    if (!explicitClipId && selectedClipIds.length > 0 && !selectedClipIds.includes(clip.id)) return false;
    return canSplitAtPlayhead(clip);
  });
  const targets = selectedCandidates.length > 0 || explicitClipId
    ? selectedCandidates
    : timeline.clips.filter(canSplitAtPlayhead);

  if (targets.length === 0) return { timeline, rightClipIds: [] };

  const targetIds = new Set(targets.map((clip) => clip.id));
  const rightClipIds: string[] = [];
  const nextClips: TimelineClip[] = [];

  for (const clip of timeline.clips) {
    if (!targetIds.has(clip.id)) {
      nextClips.push(clip);
      continue;
    }

    const offset = roundMs(playheadSec - clip.startSec);
    const splitSource = roundMs(clip.sourceInSec + offset);
    const rightId = createId();
    rightClipIds.push(rightId);

    nextClips.push(
      { ...clip, durationSec: offset, sourceOutSec: splitSource },
      {
        ...clip,
        id: rightId,
        startSec: roundMs(playheadSec),
        sourceInSec: splitSource,
        durationSec: roundMs(clip.durationSec - offset),
      }
    );
  }

  return {
    timeline: { ...timeline, clips: nextClips },
    rightClipIds,
  };
}

export function deleteTimelineClips(
  timeline: ProjectTimelineState,
  clipIds: string[]
): ProjectTimelineState {
  if (clipIds.length === 0) return timeline;
  const ids = new Set(clipIds);
  const unlockedIds = new Set(
    timeline.tracks.filter((track) => !track.locked).map((track) => track.id)
  );
  const nextClips = timeline.clips.filter(
    (clip) => !ids.has(clip.id) || !unlockedIds.has(clip.trackId)
  );
  return nextClips.length === timeline.clips.length
    ? timeline
    : { ...timeline, clips: nextClips };
}
