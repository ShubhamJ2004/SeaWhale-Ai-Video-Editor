import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { RenderJobItem, StudioProject, TimelineClip, TrackConfig } from '../../src/types/seawhale.ts';
import { getMediaFilePath, getMediaRecord, RENDERS_DIR } from './mediaService.ts';

const renderJobsMap = new Map<string, RenderJobItem>();
const renderProcesses = new Map<string, ReturnType<typeof spawn>>();

function parseResolution(res: string): { width: number; height: number } {
  const m = res.match(/^(\d+)x(\d+)$/);
  if (m) return { width: Number(m[1]), height: Number(m[2]) };
  if (res === '4K') return { width: 3840, height: 2160 };
  if (res === '720p') return { width: 1280, height: 720 };
  return { width: 1920, height: 1080 };
}

function getOutputExtension(format: RenderJobItem['format']): string {
  if (format === 'MOV') return '.mov';
  if (format === 'WebM') return '.webm';
  return '.mp4';
}

/** Convert the safe CSS filter subset used by SeaWhale presets into FFmpeg filters. */
function cssFilterToFfmpeg(css: string | undefined): string[] {
  if (!css || css.trim() === '' || css.trim() === 'none') return [];

  let brightness = 1;
  let contrast = 1;
  let saturation = 1;
  let grayscale = 0;
  let sepia = 0;
  let hueDegrees = 0;
  let blurSigma = 0;

  const expression = /([a-z-]+)\(([^)]+)\)/gi;
  for (const match of css.matchAll(expression)) {
    const name = match[1].toLowerCase();
    const raw = match[2].trim();
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) continue;

    if (name === 'brightness') brightness *= value;
    else if (name === 'contrast') contrast *= value;
    else if (name === 'saturate') saturation *= value;
    else if (name === 'grayscale') grayscale = Math.max(grayscale, Math.min(1, Math.max(0, value)));
    else if (name === 'sepia') sepia = Math.max(sepia, Math.min(1, Math.max(0, value)));
    else if (name === 'hue-rotate') hueDegrees += raw.endsWith('rad') ? value * (180 / Math.PI) : value;
    else if (name === 'blur') blurSigma = Math.max(blurSigma, Math.min(20, Math.max(0, value / 2)));
  }

  const filters: string[] = [];
  const eqParts: string[] = [];
  if (Math.abs(brightness - 1) > 0.005) eqParts.push(`brightness=${Math.max(-1, Math.min(1, brightness - 1)).toFixed(3)}`);
  if (Math.abs(contrast - 1) > 0.005) eqParts.push(`contrast=${Math.max(0.4, Math.min(2, contrast)).toFixed(3)}`);
  const effectiveSaturation = saturation * (1 - grayscale);
  if (Math.abs(effectiveSaturation - 1) > 0.005) eqParts.push(`saturation=${Math.max(0, Math.min(2.5, effectiveSaturation)).toFixed(3)}`);
  if (eqParts.length > 0) filters.push(`eq=${eqParts.join(':')}`);

  if (sepia > 0.005) {
    const amount = sepia;
    const blend = (identity: number, sepiaValue: number) => (identity + (sepiaValue - identity) * amount).toFixed(4);
    filters.push(
      `colorchannelmixer=rr=${blend(1, 0.393)}:rg=${blend(0, 0.769)}:rb=${blend(0, 0.189)}:` +
      `gr=${blend(0, 0.349)}:gg=${blend(1, 0.686)}:gb=${blend(0, 0.168)}:` +
      `br=${blend(0, 0.272)}:bg=${blend(0, 0.534)}:bb=${blend(1, 0.131)}`
    );
  }
  if (Math.abs(hueDegrees) > 0.01) filters.push(`hue=h=${hueDegrees.toFixed(2)}`);
  if (blurSigma > 0.05) filters.push(`gblur=sigma=${blurSigma.toFixed(2)}`);
  return filters;
}

export function listRenderJobs(): RenderJobItem[] {
  return Array.from(renderJobsMap.values()).reverse();
}

export function getRenderJob(id: string): RenderJobItem | null {
  return renderJobsMap.get(id) || null;
}

export function getRenderOutputFilePath(id: string): string | null {
  const job = renderJobsMap.get(id);
  if (!job || job.status !== 'completed') return null;
  const ext = getOutputExtension(job.format);
  const full = path.join(RENDERS_DIR, `${id}${ext}`);
  return fs.existsSync(full) ? full : null;
}

export function cancelRenderJob(id: string): RenderJobItem | null {
  const job = renderJobsMap.get(id);
  if (!job) return null;
  if (job.status === 'completed' || job.status === 'failed') return job;

  job.status = 'cancelled';
  job.progress = Math.min(job.progress, 99);
  job.eta = 'Cancelling…';
  job.note = 'Cancellation requested; stopping the FFmpeg process.';
  renderJobsMap.set(id, { ...job });

  const child = renderProcesses.get(id);
  if (child && !child.killed) {
    child.kill('SIGTERM');
  }
  return job;
}

export function createAndRunRenderJob(params: {
  project: StudioProject;
  format: RenderJobItem['format'];
  resolution: string;
  fps: number;
  codec: string;
}): RenderJobItem {
  const id = `rnd_${crypto.randomUUID().slice(0, 8)}`;
  const job: RenderJobItem = {
    id,
    projectId: params.project.id,
    projectName: params.project.name,
    format: params.format,
    resolution: params.resolution,
    fps: params.fps || 24,
    codec: params.codec,
    status: 'queued',
    progress: 5,
    eta: 'Preparing FFmpeg pipeline...',
    note: 'Building multi-track filter graph from real timeline clips',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  renderJobsMap.set(id, job);

  void executeFfmpegRender(job, params.project);
  return job;
}

async function executeFfmpegRender(job: RenderJobItem, project: StudioProject): Promise<void> {
  const ext = getOutputExtension(job.format);
  const outPath = path.join(RENDERS_DIR, `${job.id}${ext}`);
  const { width, height } = parseResolution(job.resolution);
  const fps = job.fps || 24;

  const trackMap = new Map<string, TrackConfig>(
    project.timeline.tracks.map((t) => [t.id, t])
  );
  const anyAudioSolo = project.timeline.tracks.some(
    (t) => (t.id === 'A1' || t.id === 'A2' || t.id === 'A3') && t.solo
  );

  // Collect visual clips sorted by track layer priority V1 -> V2 -> V3 then startSec
  const layerOrder: Record<string, number> = { V1: 1, V2: 2, V3: 3 };
  const visualClips: Array<{ clip: TimelineClip; filePath: string; isImage: boolean; hasAudio: boolean }> = [];
  const audioOnlyClips: Array<{ clip: TimelineClip; filePath: string }> = [];

  for (const clip of project.timeline.clips) {
    if (!clip.sourceMediaId) continue;
    const filePath = getMediaFilePath(clip.sourceMediaId);
    const mediaRec = getMediaRecord(clip.sourceMediaId);
    if (!filePath || !mediaRec) continue;

    const tr = trackMap.get(clip.trackId);
    if (clip.trackId === 'V1' || clip.trackId === 'V2' || clip.trackId === 'V3') {
      if (tr && !tr.visible) continue;
      visualClips.push({
        clip,
        filePath,
        isImage: mediaRec.kind === 'image',
        hasAudio: mediaRec.hasAudio,
      });
    } else if (clip.trackId === 'A1' || clip.trackId === 'A2' || clip.trackId === 'A3') {
      if (clip.muted || (tr && tr.muted)) continue;
      if (anyAudioSolo && tr && !tr.solo) continue;
      if (mediaRec.hasAudio) {
        audioOnlyClips.push({ clip, filePath });
      }
    }
  }

  visualClips.sort((a, b) => {
    const la = layerOrder[a.clip.trackId] || 1;
    const lb = layerOrder[b.clip.trackId] || 1;
    if (la !== lb) return la - lb;
    return a.clip.startSec - b.clip.startSec;
  });

  if (visualClips.length === 0 && audioOnlyClips.length === 0) {
    job.status = 'failed';
    job.progress = 0;
    job.eta = 'Failed';
    job.note = 'Timeline has no imported video or audio clips with valid media files to render.';
    renderJobsMap.set(job.id, job);
    return;
  }

  const allActiveClips = [
    ...visualClips.map((v) => v.clip),
    ...audioOnlyClips.map((a) => a.clip),
  ];
  const sequenceEndSec = Math.max(
    0.5,
    ...allActiveClips.map((c) => c.startSec + c.durationSec)
  );

  const ffmpegArgs: string[] = ['-y'];
  const filterSteps: string[] = [];

  // Input 0: Black base canvas for exact sequence duration & FPS
  ffmpegArgs.push(
    '-f',
    'lavfi',
    '-i',
    `color=c=black:s=${width}x${height}:r=${fps}:d=${sequenceEndSec.toFixed(3)}`
  );
  // Input 1: Silent stereo 48kHz audio bed for sequence duration
  ffmpegArgs.push(
    '-f',
    'lavfi',
    '-i',
    `anullsrc=channel_layout=stereo:sample_rate=48000:duration=${sequenceEndSec.toFixed(3)}`
  );

  let nextInputIdx = 2;
  let currentVideoLabel = '[0:v]';
  const audioMixLabels: string[] = ['[1:a]'];

  for (let i = 0; i < visualClips.length; i++) {
    const { clip, filePath, isImage, hasAudio } = visualClips[i];
    const inIdx = nextInputIdx++;
    if (isImage) {
      ffmpegArgs.push('-loop', '1', '-t', clip.durationSec.toFixed(3), '-i', filePath);
    } else {
      ffmpegArgs.push(
        '-ss',
        Math.max(0, clip.sourceInSec).toFixed(3),
        '-t',
        Math.max(0.1, clip.durationSec).toFixed(3),
        '-i',
        filePath
      );
    }

    const scalePct = Math.max(20, Math.min(250, clip.scale ?? 100));
    const scaledW = Math.max(2, Math.round((width * scalePct) / 100 / 2) * 2);
    const scaledH = Math.max(2, Math.round((height * scalePct) / 100 / 2) * 2);
    const eqContrast = Math.max(0.4, Math.min(2.0, (clip.contrast ?? 100) / 100));
    const eqSat = Math.max(0, Math.min(2.5, (clip.saturation ?? 100) / 100));

    const vPrep = `vprep_${i}`;
    const vChain: string[] = [
      `scale=${scaledW}:${scaledH}:force_original_aspect_ratio=decrease`,
      `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`,
      'setsar=1',
      `fps=${fps}`,
    ];
    if (Math.abs(eqContrast - 1) > 0.01 || Math.abs(eqSat - 1) > 0.01) {
      vChain.push(`eq=contrast=${eqContrast.toFixed(2)}:saturation=${eqSat.toFixed(2)}`);
    }
    vChain.push(...cssFilterToFfmpeg(clip.filterCss));
    vChain.push(`setpts=PTS-STARTPTS+${clip.startSec.toFixed(3)}/TB`);
    filterSteps.push(`[${inIdx}:v]${vChain.join(',')}[${vPrep}]`);

    const vOutNext = i === visualClips.length - 1 ? '[vfinal]' : `[vstep_${i}]`;
    filterSteps.push(
      `${currentVideoLabel}[${vPrep}]overlay=0:0:enable='between(t,${clip.startSec.toFixed(3)},${(
        clip.startSec + clip.durationSec
      ).toFixed(3)})':eof_action=pass${vOutNext}`
    );
    currentVideoLabel = vOutNext;

    const tr = trackMap.get(clip.trackId);
    const videoAudioActive = hasAudio && !clip.muted && !(tr && tr.muted) && !anyAudioSolo;
    if (videoAudioActive) {
      const aLabel = `va_${i}`;
      const aChain: string[] = [
        'aformat=sample_rates=48000:channel_layouts=stereo',
        'asetpts=PTS-STARTPTS',
      ];
      if (clip.exportGainDb && Math.abs(clip.exportGainDb) > 0.05) {
        aChain.push(`volume=${clip.exportGainDb.toFixed(2)}dB`);
      }
      if (clip.fadeInSec && clip.fadeInSec > 0.01) {
        aChain.push(`afade=t=in:st=0:d=${Math.min(clip.fadeInSec, clip.durationSec).toFixed(3)}`);
      }
      if (clip.fadeOutSec && clip.fadeOutSec > 0.01) {
        const st = Math.max(0, clip.durationSec - clip.fadeOutSec);
        aChain.push(`afade=t=out:st=${st.toFixed(3)}:d=${Math.min(clip.fadeOutSec, clip.durationSec).toFixed(3)}`);
      }
      if (clip.startSec > 0.005) {
        const delayMs = Math.round(clip.startSec * 1000);
        aChain.push(`adelay=${delayMs}|${delayMs}`);
      }
      filterSteps.push(`[${inIdx}:a]${aChain.join(',')}[${aLabel}]`);
      audioMixLabels.push(`[${aLabel}]`);
    }
  }

  for (let i = 0; i < audioOnlyClips.length; i++) {
    const { clip, filePath } = audioOnlyClips[i];
    const inIdx = nextInputIdx++;
    ffmpegArgs.push(
      '-ss',
      Math.max(0, clip.sourceInSec).toFixed(3),
      '-t',
      Math.max(0.1, clip.durationSec).toFixed(3),
      '-i',
      filePath
    );
    const aLabel = `aa_${i}`;
    const aChain: string[] = [
      'aformat=sample_rates=48000:channel_layouts=stereo',
      'asetpts=PTS-STARTPTS',
    ];
    if (clip.exportGainDb && Math.abs(clip.exportGainDb) > 0.05) {
      aChain.push(`volume=${clip.exportGainDb.toFixed(2)}dB`);
    }
    if (clip.fadeInSec && clip.fadeInSec > 0.01) {
      aChain.push(`afade=t=in:st=0:d=${Math.min(clip.fadeInSec, clip.durationSec).toFixed(3)}`);
    }
    if (clip.fadeOutSec && clip.fadeOutSec > 0.01) {
      const st = Math.max(0, clip.durationSec - clip.fadeOutSec);
      aChain.push(`afade=t=out:st=${st.toFixed(3)}:d=${Math.min(clip.fadeOutSec, clip.durationSec).toFixed(3)}`);
    }
    if (clip.startSec > 0.005) {
      const delayMs = Math.round(clip.startSec * 1000);
      aChain.push(`adelay=${delayMs}|${delayMs}`);
    }
    filterSteps.push(`[${inIdx}:a]${aChain.join(',')}[${aLabel}]`);
    audioMixLabels.push(`[${aLabel}]`);
  }

  // Apply non-destructive E1 effect clips to the composited sequence at their timeline times.
  // The same CSS preset values are also used by the browser preview, within the supported subset.
  const effectTrack = trackMap.get('E1');
  const effectClips = effectTrack && effectTrack.visible && !effectTrack.muted
    ? project.timeline.clips.filter((clip) => clip.trackId === 'E1' && clip.kind === 'effect' && clip.filterCss)
    : [];
  for (let i = 0; i < effectClips.length; i++) {
    const effect = effectClips[i];
    const expressions = cssFilterToFfmpeg(effect.filterCss);
    for (let j = 0; j < expressions.length; j++) {
      const nextLabel = `[e1_${i}_${j}]`;
      const start = Math.max(0, effect.startSec).toFixed(3);
      const end = Math.max(effect.startSec, effect.startSec + effect.durationSec).toFixed(3);
      filterSteps.push(
        `${currentVideoLabel}${expressions[j]}:enable='between(t,${start},${end})'${nextLabel}`
      );
      currentVideoLabel = nextLabel;
    }
  }
  filterSteps.push(`${currentVideoLabel}format=yuv420p[vout]`);
  currentVideoLabel = '[vout]';

  if (audioMixLabels.length === 1) {
    filterSteps.push('[1:a]acopy[afinal]');
  } else {
    filterSteps.push(
      `${audioMixLabels.join('')}amix=inputs=${audioMixLabels.length}:duration=longest:normalize=0[afinal]`
    );
  }

  const videoOutMap = currentVideoLabel;
  ffmpegArgs.push('-filter_complex', filterSteps.join(';'));
  ffmpegArgs.push('-map', videoOutMap, '-map', '[afinal]');
  ffmpegArgs.push('-t', sequenceEndSec.toFixed(3));

  if (job.format === 'WebM') {
    ffmpegArgs.push('-c:v', 'libvpx-vp9', '-crf', '30', '-b:v', '0', '-c:a', 'libopus');
  } else if (job.codec.includes('ProRes')) {
    ffmpegArgs.push('-c:v', 'prores_ks', '-profile:v', '2', '-c:a', 'pcm_s16le');
  } else if (job.codec.includes('H.265')) {
    ffmpegArgs.push('-c:v', 'libx265', '-preset', 'fast', '-crf', '23', '-c:a', 'aac', '-b:a', '192k');
  } else {
    ffmpegArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart');
  }

  ffmpegArgs.push(outPath);

  job.status = 'rendering';
  job.progress = 20;
  job.eta = 'Transcoding via local FFmpeg...';
  renderJobsMap.set(job.id, job);

  let stderrBuf = '';
  await new Promise<void>((resolve) => {
    const child = spawn('ffmpeg', ffmpegArgs);
    renderProcesses.set(job.id, child);
    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      stderrBuf += text;
      const m = text.match(/time=(\d+):(\d+):(\d+\.\d+)/);
      if (m) {
        const curSec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        const pct = Math.min(95, Math.max(25, Math.round((curSec / sequenceEndSec) * 90)));
        job.progress = pct;
        job.eta = `${curSec.toFixed(1)}s / ${sequenceEndSec.toFixed(1)}s encoded`;
        renderJobsMap.set(job.id, { ...job });
      }
    });

    child.on('close', (code) => {
      renderProcesses.delete(job.id);
      if (job.status === 'cancelled') {
        try {
          if (fs.existsSync(outPath)) fs.rmSync(outPath, { force: true });
        } catch {
          // A partial render must not be exposed as a completed export.
        }
        job.eta = 'Cancelled';
        job.note = 'FFmpeg stopped; partial output removed.';
        renderJobsMap.set(job.id, { ...job });
        resolve();
        return;
      }
      if (code === 0 && fs.existsSync(outPath)) {
        const stat = fs.statSync(outPath);
        const mb = (stat.size / (1024 * 1024)).toFixed(2);
        job.status = 'completed';
        job.progress = 100;
        job.eta = 'Completed';
        job.outputUrl = `/api/render/jobs/${job.id}/file`;
        job.outputSize = stat.size < 1024 * 1024 ? `${Math.round(stat.size / 1024)} KB` : `${mb} MB`;
        job.outputDurationSec = sequenceEndSec;
        job.note = `Rendered ${visualClips.length} visual & ${audioOnlyClips.length} audio clip(s) cleanly via FFmpeg.`;
      } else {
        job.status = 'failed';
        job.eta = 'Failed';
        job.note = stderrBuf.slice(-360) || `FFmpeg exited with code ${code}`;
      }
      renderJobsMap.set(job.id, { ...job });
      resolve();
    });

    child.on('error', (err) => {
      renderProcesses.delete(job.id);
      job.status = 'failed';
      job.eta = 'Failed';
      job.note = err.message;
      renderJobsMap.set(job.id, { ...job });
      resolve();
    });
  });
}
