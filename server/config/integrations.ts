import { execFileSync } from 'child_process';

function hasBinary(cmd: string): boolean {
  try {
    execFileSync(cmd, ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function getIntegrationStatus() {
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  return {
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    ffmpegAvailable: hasBinary('ffmpeg'),
    ffprobeAvailable: hasBinary('ffprobe'),
    storageMode: 'Local Disk JSON (.seawhale-storage)',
    renderWorkerMode: 'Local FFmpeg Multi-Track Renderer',
  };
}
