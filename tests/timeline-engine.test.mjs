import test from 'node:test';
import assert from 'node:assert/strict';
import { moveTimelineClip, trimTimelineClip, splitTimelineAtPlayhead, deleteTimelineClips } from '../src/engine/timeline.ts';

const baseTimeline = () => ({
  tracks: [
    { id: 'V1', label: 'Main Video', kind: 'video', visible: true, muted: false, solo: false, locked: false },
    { id: 'V2', label: 'B-Roll', kind: 'video', visible: true, muted: false, solo: false, locked: false },
    { id: 'A1', label: 'Voice', kind: 'audio', visible: true, muted: false, solo: false, locked: false },
    { id: 'T1', label: 'Titles', kind: 'text', visible: true, muted: false, solo: false, locked: false },
  ],
  clips: [{
    id: 'clip-1', name: 'source.mp4', kind: 'video', trackId: 'V1', sourceMediaId: 'media-1',
    startSec: 0, sourceInSec: 0, sourceOutSec: 10, durationSec: 10, maxSourceDurationSec: 10,
  }],
  playheadSec: 5,
  zoom: 100,
  snapping: true,
  playbackRate: 1,
  previewVolume: 85,
  previewMuted: false,
});

test('move clip updates its start and compatible track', () => {
  const result = moveTimelineClip(baseTimeline(), 'clip-1', 3.25, 'V2');
  assert.equal(result.clips[0].startSec, 3.25);
  assert.equal(result.clips[0].trackId, 'V2');
});

test('move clip refuses an incompatible track', () => {
  const result = moveTimelineClip(baseTimeline(), 'clip-1', 2, 'A1');
  assert.equal(result.clips[0].trackId, 'V1');
});

test('trim right edge preserves clip source bounds', () => {
  const result = trimTimelineClip(baseTimeline(), 'clip-1', 'right', 7);
  assert.equal(result.clips[0].durationSec, 7);
  assert.equal(result.clips[0].sourceOutSec, 7);
});

test('split creates two clips at the playhead', () => {
  const result = splitTimelineAtPlayhead(baseTimeline(), ['clip-1'], undefined, () => 'clip-right');
  assert.equal(result.timeline.clips.length, 2);
  assert.equal(result.timeline.clips[0].durationSec, 5);
  assert.equal(result.timeline.clips[1].startSec, 5);
  assert.equal(result.timeline.clips[1].sourceInSec, 5);
  assert.deepEqual(result.rightClipIds, ['clip-right']);
});

test('delete removes unlocked selected clips but preserves clips on locked tracks', () => {
  const timeline = baseTimeline();
  timeline.tracks[0].locked = true;
  timeline.clips.push({ ...timeline.clips[0], id: 'clip-2', trackId: 'V2' });
  const result = deleteTimelineClips(timeline, ['clip-1', 'clip-2']);
  assert.deepEqual(result.clips.map((clip) => clip.id), ['clip-1']);
});
