import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import type { MediaAsset } from '../../src/types/seawhale.ts';

const execFileAsync = promisify(execFile);

export const STORAGE_ROOT = path.resolve(process.cwd(), '.seawhale-storage');
export const MEDIA_DIR = path.join(STORAGE_ROOT, 'media');
export const THUMBS_DIR = path.join(STORAGE_ROOT, 'thumbs');
export const RENDERS_DIR = path.join(STORAGE_ROOT, 'renders');

for (const dir of [STORAGE_ROOT, MEDIA_DIR, THUMBS_DIR, RENDERS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

interface MediaManifestRecord {
  id: string;
  projectId: string;
  name: string;
  storedFileName: string;
  thumbFileName: string;
  mimeType: string;
  kind: 'video' | 'audio' | 'image';
  durationSec: number;
  duration: string;
  resolution: string;
  fps: string;
  codec: string;
  sizeBytes: number;
  size: string;
  hasAudio: boolean;
  waveformPeaks: number[];
  addedAt: string;
}

const MANIFEST_PATH = path.join(STORAGE_ROOT, 'media-manifest.json');

function loadManifest(): Record<string, MediaManifestRecord> {
  try {
    if (!fs.existsSync(MANIFEST_PATH)) return {};
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveManifest(manifest: Record<string, MediaManifestRecord>): void {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
}

function formatDurationMMSS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function inferKind(fileName: string, mimeType: string): 'video' | 'audio' | 'image' {
  const m = mimeType.toLowerCase();
  const ext = path.extname(fileName).toLowerCase();
  if (m.startsWith('audio/') || ['.wav', '.mp3', '.aac', '.m4a', '.ogg', '.flac'].includes(ext)) {
    return 'audio';
  }
  if (m.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
    return 'image';
  }
  return 'video';
}

function toPublicAsset(rec: MediaManifestRecord): MediaAsset {
  return {
    id: rec.id,
    projectId: rec.projectId,
    name: rec.name,
    kind: rec.kind,
    duration: rec.duration,
    durationSec: rec.durationSec,
    resolution: rec.resolution,
    fps: rec.fps,
    codec: rec.codec,
    size: rec.size,
    sizeBytes: rec.sizeBytes,
    thumbnail: rec.thumbFileName ? `/api/media/${rec.id}/thumb` : '',
    localUrl: `/api/media/${rec.id}/file`,
    hasAudio: rec.hasAudio,
    waveformPeaks: rec.waveformPeaks,
    addedAt: rec.addedAt,
  };
}

async function probeMediaFile(filePath: string, kind: 'video' | 'audio' | 'image') {
  let durationSec = kind === 'image' ? 5 : 0;
  let resolution = kind === 'audio' ? 'Audio' : '1920x1080';
  let fps = kind === 'audio' ? '48 kHz' : '24 fps';
  let codec = kind.toUpperCase();
  let hasAudio = kind === 'audio';

  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'quiet',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ]);
    const parsed = JSON.parse(stdout);
    const streams: Array<Record<string, unknown>> = parsed.streams || [];
    const format: Record<string, unknown> = parsed.format || {};

    const vStream = streams.find((s) => s.codec_type === 'video');
    const aStream = streams.find((s) => s.codec_type === 'audio');

    if (format.duration) {
      const parsedDur = parseFloat(String(format.duration));
      if (Number.isFinite(parsedDur) && parsedDur > 0) durationSec = parsedDur;
    } else if (vStream?.duration) {
      const parsedDur = parseFloat(String(vStream.duration));
      if (Number.isFinite(parsedDur) && parsedDur > 0) durationSec = parsedDur;
    } else if (aStream?.duration) {
      const parsedDur = parseFloat(String(aStream.duration));
      if (Number.isFinite(parsedDur) && parsedDur > 0) durationSec = parsedDur;
    }

    if (vStream) {
      const w = Number(vStream.width || 0);
      const h = Number(vStream.height || 0);
      if (w > 0 && h > 0) resolution = `${w}x${h}`;
      const rawRate = String(vStream.avg_frame_rate || vStream.r_frame_rate || '24/1');
      const [num, den] = rawRate.split('/').map(Number);
      if (num > 0 && den > 0) {
        fps = `${Math.round((num / den) * 100) / 100} fps`;
      }
      if (vStream.codec_name) {
        codec = String(vStream.codec_name).toUpperCase();
      }
    } else if (aStream) {
      resolution = 'Audio Stem';
      fps = aStream.sample_rate ? `${Math.round(Number(aStream.sample_rate) / 1000)} kHz` : '48 kHz';
      if (aStream.codec_name) codec = String(aStream.codec_name).toUpperCase();
    }

    hasAudio = Boolean(aStream);
  } catch {
    // Fallback gracefully if ffprobe unavailable
  }

  return { durationSec, resolution, fps, codec, hasAudio };
}

async function generateThumbnail(
  filePath: string,
  thumbPath: string,
  kind: 'video' | 'audio' | 'image',
  durationSec: number
): Promise<boolean> {
  try {
    if (kind === 'audio') {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        filePath,
        '-filter_complex',
        'showwavespic=s=480x270:colors=#3F9299|#F5A623',
        '-frames:v',
        '1',
        thumbPath,
      ]);
      return fs.existsSync(thumbPath);
    }

    if (kind === 'image') {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        filePath,
        '-vf',
        'scale=480:-2',
        '-frames:v',
        '1',
        thumbPath,
      ]);
      return fs.existsSync(thumbPath);
    }

    const seekSec = durationSec > 1.2 ? Math.min(durationSec * 0.2, 2.0) : 0;
    await execFileAsync('ffmpeg', [
      '-y',
      '-ss',
      String(seekSec.toFixed(2)),
      '-i',
      filePath,
      '-vf',
      'scale=480:-2',
      '-frames:v',
      '1',
      thumbPath,
    ]);
    return fs.existsSync(thumbPath);
  } catch {
    return false;
  }
}

async function extractWaveformPeaks(filePath: string, barCount = 96): Promise<number[]> {
  try {
    const { stdout } = await execFileAsync(
      'ffmpeg',
      ['-i', filePath, '-ac', '1', '-ar', '4000', '-f', 's16le', '-'],
      { encoding: 'buffer', maxBuffer: 25 * 1024 * 1024 }
    );
    const buf = stdout as unknown as Buffer;
    const totalSamples = Math.floor(buf.length / 2);
    if (totalSamples < 10) return [];

    const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      const start = i * samplesPerBar;
      const end = Math.min(totalSamples, start + samplesPerBar);
      let maxAmp = 0;
      for (let s = start; s < end; s++) {
        const val = Math.abs(buf.readInt16LE(s * 2)) / 32768;
        if (val > maxAmp) maxAmp = val;
      }
      peaks.push(Math.round(Math.max(0.08, Math.min(1, maxAmp)) * 100) / 100);
    }
    return peaks;
  } catch {
    return [];
  }
}

export async function ingestUploadedMedia(params: {
  projectId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<MediaAsset> {
  const id = `med_${crypto.randomUUID().slice(0, 10)}`;
  const cleanName = path.basename(params.fileName || 'uploaded_media.mp4').replace(/[^\w.\- ()]/g, '_');
  const ext = path.extname(cleanName) || '.mp4';
  const storedFileName = `${id}${ext}`;
  const filePath = path.join(MEDIA_DIR, storedFileName);
  fs.writeFileSync(filePath, params.buffer);

  const kind = inferKind(cleanName, params.mimeType);
  const probed = await probeMediaFile(filePath, kind);

  const thumbFileName = `${id}.jpg`;
  const thumbPath = path.join(THUMBS_DIR, thumbFileName);
  const thumbOk = await generateThumbnail(filePath, thumbPath, kind, probed.durationSec);

  const waveformPeaks = probed.hasAudio ? await extractWaveformPeaks(filePath) : [];

  const rec: MediaManifestRecord = {
    id,
    projectId: params.projectId,
    name: cleanName,
    storedFileName,
    thumbFileName: thumbOk ? thumbFileName : '',
    mimeType: params.mimeType || (kind === 'audio' ? 'audio/mpeg' : 'video/mp4'),
    kind,
    durationSec: Math.max(0.5, Math.round(probed.durationSec * 100) / 100),
    duration: formatDurationMMSS(probed.durationSec),
    resolution: probed.resolution,
    fps: probed.fps,
    codec: probed.codec,
    sizeBytes: params.buffer.length,
    size: formatBytes(params.buffer.length),
    hasAudio: probed.hasAudio,
    waveformPeaks,
    addedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  const manifest = loadManifest();
  manifest[id] = rec;
  saveManifest(manifest);

  return toPublicAsset(rec);
}

export function getMediaRecord(id: string): MediaManifestRecord | null {
  const manifest = loadManifest();
  return manifest[id] || null;
}

export function getMediaFilePath(id: string): string | null {
  const rec = getMediaRecord(id);
  if (!rec) return null;
  const full = path.join(MEDIA_DIR, rec.storedFileName);
  return fs.existsSync(full) ? full : null;
}

export function getMediaThumbPath(id: string): string | null {
  const rec = getMediaRecord(id);
  if (!rec || !rec.thumbFileName) return null;
  const full = path.join(THUMBS_DIR, rec.thumbFileName);
  return fs.existsSync(full) ? full : null;
}

export function listMediaAssets(projectId?: string): MediaAsset[] {
  const manifest = loadManifest();
  return Object.values(manifest)
    .filter((r) => !projectId || r.projectId === projectId)
    .map(toPublicAsset);
}

export function renameMediaRecord(id: string, name: string): MediaAsset | null {
  const manifest = loadManifest();
  const rec = manifest[id];
  if (!rec) return null;
  rec.name = name.trim() || rec.name;
  saveManifest(manifest);
  return toPublicAsset(rec);
}

export function deleteMediaRecord(id: string): boolean {
  const manifest = loadManifest();
  const rec = manifest[id];
  if (!rec) return false;
  const mediaPath = path.join(MEDIA_DIR, rec.storedFileName);
  if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
  if (rec.thumbFileName) {
    const thumbPath = path.join(THUMBS_DIR, rec.thumbFileName);
    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
  }
  delete manifest[id];
  saveManifest(manifest);
  return true;
}
