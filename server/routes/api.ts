import express from 'express';
import fs from 'fs';
import { getIntegrationStatus } from '../config/integrations.ts';
import { analyzeTranscriptWithGemini, generateEditingPlan } from '../services/geminiService.ts';
import {
  deleteMediaRecord,
  getMediaFilePath,
  getMediaRecord,
  getMediaThumbPath,
  ingestUploadedMedia,
  listMediaAssets,
  renameMediaRecord,
} from '../services/mediaService.ts';
import {
  cancelRenderJob,
  createAndRunRenderJob,
  getRenderJob,
  getRenderOutputFilePath,
  listRenderJobs,
} from '../services/renderQueueService.ts';
import {
  createBlankProject,
  deleteStoredProject,
  listStoredProjects,
  upsertStoredProject,
} from '../services/storageService.ts';

export const apiRouter = express.Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, integrations: getIntegrationStatus() });
});

apiRouter.get('/integrations', (_req, res) => {
  res.json({ ok: true, integrations: getIntegrationStatus() });
});

// Projects persistence
apiRouter.get('/projects', (_req, res) => {
  res.json({ ok: true, projects: listStoredProjects() });
});

apiRouter.post('/projects', express.json({ limit: '10mb' }), (req, res) => {
  const body = req.body || {};
  const project = body.id && body.timeline
    ? upsertStoredProject(body)
    : upsertStoredProject(createBlankProject(body));
  res.json({ ok: true, project });
});

apiRouter.put('/projects/:id', express.json({ limit: '10mb' }), (req, res) => {
  const body = req.body || {};
  const existing = listStoredProjects().find((p) => p.id === req.params.id);
  const merged = {
    ...(existing || createBlankProject({ id: req.params.id })),
    ...body,
    id: req.params.id,
    updatedAt: 'Just now',
  };
  const saved = upsertStoredProject(merged);
  res.json({ ok: true, project: saved });
});

apiRouter.delete('/projects/:id', (req, res) => {
  deleteStoredProject(req.params.id);
  res.json({ ok: true });
});

// Real Media Upload, Probe, Stream (HTTP 206 Seeking), Thumb, Rename, Delete
apiRouter.get('/media', (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
  res.json({ ok: true, media: listMediaAssets(projectId) });
});

apiRouter.post(
  '/media/upload',
  express.raw({ type: '*/*', limit: '500mb' }),
  async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      if (buffer.length === 0) {
        return res.status(400).json({ ok: false, error: 'Empty upload payload' });
      }
      const rawName = String(req.headers['x-file-name'] || req.query.fileName || 'media.mp4');
      let fileName = rawName;
      try {
        fileName = decodeURIComponent(rawName);
      } catch {
        fileName = rawName;
      }
      const projectId = String(req.headers['x-project-id'] || req.query.projectId || 'proj_blank_default');
      const mimeType = String(req.headers['x-mime-type'] || req.headers['content-type'] || 'video/mp4');

      const asset = await ingestUploadedMedia({
        projectId,
        fileName,
        mimeType,
        buffer,
      });

      const projects = listStoredProjects();
      const proj = projects.find((p) => p.id === projectId);
      if (proj) {
        proj.media = [...proj.media, asset];
        if (!proj.thumbnail && asset.thumbnail) proj.thumbnail = asset.thumbnail;
        upsertStoredProject(proj);
      }

      res.json({ ok: true, asset });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Media upload failed',
      });
    }
  }
);

apiRouter.get('/media/:id/thumb', (req, res) => {
  const thumbPath = getMediaThumbPath(req.params.id);
  if (!thumbPath) {
    return res.status(404).json({ ok: false, error: 'Thumbnail not found' });
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  fs.createReadStream(thumbPath).pipe(res);
});

apiRouter.get('/media/:id/file', (req, res) => {
  const filePath = getMediaFilePath(req.params.id);
  const rec = getMediaRecord(req.params.id);
  if (!filePath || !rec) {
    return res.status(404).json({ ok: false, error: 'Media file not found' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const contentType = rec.mimeType && rec.mimeType !== 'application/octet-stream'
    ? rec.mimeType
    : rec.kind === 'audio'
      ? 'audio/mpeg'
      : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(fileSize - 1, parseInt(parts[1], 10)) : fileSize - 1;
    if (Number.isNaN(start) || start >= fileSize || end < start) {
      return res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

apiRouter.patch('/media/:id', express.json(), (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ ok: false, error: 'Name required' });
  const updated = renameMediaRecord(req.params.id, name);
  if (!updated) return res.status(404).json({ ok: false, error: 'Media not found' });
  res.json({ ok: true, asset: updated });
});

apiRouter.delete('/media/:id', (req, res) => {
  const removed = deleteMediaRecord(req.params.id);
  if (!removed) return res.status(404).json({ ok: false, error: 'Media not found' });
  res.json({ ok: true });
});

// FFmpeg Render Queue
apiRouter.get('/render/jobs', (_req, res) => {
  res.json({ ok: true, jobs: listRenderJobs() });
});

apiRouter.post('/render/jobs', express.json({ limit: '10mb' }), (req, res) => {
  try {
    const body = req.body || {};
    const project = body.project || listStoredProjects().find((p) => p.id === body.projectId);
    if (!project) {
      return res.status(404).json({ ok: false, error: 'Project not found for render job' });
    }
    const job = createAndRunRenderJob({
      project,
      format: body.format || 'MP4',
      resolution: body.resolution || '1920x1080',
      fps: Number(body.fps) || project.fps || 24,
      codec: body.codec || 'H.264 / AVC',
    });
    res.json({ ok: true, job });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to create render job',
    });
  }
});

apiRouter.get('/render/jobs/:id/file', (req, res) => {
  const job = getRenderJob(req.params.id);
  const filePath = getRenderOutputFilePath(req.params.id);
  if (!job || !filePath) {
    return res.status(404).json({ ok: false, error: 'Rendered output file not available' });
  }
  const safeBase = job.projectName.replace(/[^\w\-]+/g, '_') || 'seawhale_export';
  const ext = job.format === 'MOV' ? 'mov' : job.format === 'WebM' ? 'webm' : 'mp4';
  const mime =
    job.format === 'WebM' ? 'video/webm' : job.format === 'MOV' ? 'video/quicktime' : 'video/mp4';

  const stat = fs.statSync(filePath);
  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(stat.size - 1, parseInt(parts[1], 10)) : stat.size - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': mime,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': stat.size,
      'Content-Type': mime,
      'Content-Disposition': `inline; filename="${safeBase}.${ext}"`,
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

apiRouter.post('/render/jobs/:id/cancel', (req, res) => {
  const job = cancelRenderJob(req.params.id);
  if (!job) return res.status(404).json({ ok: false, error: 'Render job not found' });
  res.json({ ok: true, job });
});

// Gemini AI Endpoints
apiRouter.post('/ai/editing-plan', express.json({ limit: '4mb' }), async (req, res) => {
  try {
    const body = req.body || {};
    const plan = await generateEditingPlan({
      prompt: String(body.prompt || ''),
      stylePreset: String(body.stylePreset || 'Cinematic'),
      projectName: String(body.projectName || 'Untitled Studio Project'),
      aspectRatio: String(body.aspectRatio || '16:9'),
      durationSec: Number(body.durationSec) || 10,
      scenes: Array.isArray(body.scenes) ? body.scenes : [],
      transcriptSnippet: body.transcriptSnippet ? String(body.transcriptSnippet) : undefined,
    });
    res.json({ ok: true, plan });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gemini editing plan error',
    });
  }
});

apiRouter.post('/ai/analyze-transcript', express.json({ limit: '4mb' }), async (req, res) => {
  try {
    const body = req.body || {};
    const action = (body.action === 'speakers' || body.action === 'chapters' ? body.action : 'highlights') as
      | 'highlights'
      | 'speakers'
      | 'chapters';
    const analysis = await analyzeTranscriptWithGemini({
      action,
      projectName: String(body.projectName || 'Untitled Studio Project'),
      transcriptText: String(body.transcriptText || ''),
      scenes: Array.isArray(body.scenes) ? body.scenes : [],
    });
    res.json({ ok: true, analysis });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gemini transcript analysis error',
    });
  }
});
