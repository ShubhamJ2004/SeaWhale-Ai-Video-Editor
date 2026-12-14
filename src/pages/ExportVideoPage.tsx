import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

export const ExportVideoPage: React.FC = () => {
  const { activeProject, timeline, integrations, dispatchRenderJob, navigate, showToast } =
    useStudio();
  const [format, setFormat] = useState<'MP4' | 'MOV' | 'WebM'>('MP4');
  const [resolution, setResolution] = useState<'1280x720' | '1920x1080' | '3840x2160'>(
    activeProject.resolution === '4K'
      ? '3840x2160'
      : activeProject.resolution === '720p'
        ? '1280x720'
        : '1920x1080'
  );
  const [fps, setFps] = useState<24 | 30 | 60>(activeProject.fps || 24);
  const [codec, setCodec] = useState<'H.264 / AVC' | 'H.265 / HEVC' | 'Apple ProRes 422'>(
    'H.264 / AVC'
  );
  const [audioFormat, setAudioFormat] = useState('AAC 192 kbps (48kHz)');
  const [burnCaptions, setBurnCaptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const playableClipCount = useMemo(
    () => timeline.clips.filter((c) => Boolean(c.sourceMediaId)).length,
    [timeline.clips]
  );

  const estimatedDurationSec = useMemo(() => {
    if (timeline.clips.length === 0) return 0;
    return Math.max(...timeline.clips.map((c) => c.startSec + c.durationSec));
  }, [timeline.clips]);

  const estimatedSizeMb = useMemo(() => {
    const dur = Math.max(1, estimatedDurationSec);
    const mbPerSec =
      resolution === '3840x2160' ? 4.5 : resolution === '1920x1080' ? 1.8 : 0.9;
    const codecMult = codec.includes('ProRes') ? 4.2 : codec.includes('H.265') ? 0.78 : 1;
    return Math.max(1, Math.round(dur * mbPerSec * codecMult));
  }, [resolution, codec, estimatedDurationSec]);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await dispatchRenderJob({
        projectName: activeProject.name,
        format,
        resolution,
        fps,
        codec,
      });
      showToast(result.reason);
      navigate('/render-queue');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Export Video" breadcrumbs={[activeProject.name, 'Export Master']}>
      <form onSubmit={handleDispatch} className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 flex flex-col gap-5">
          {playableClipCount === 0 && (
            <div className="p-4 rounded-xl border border-warning/50 bg-warning-container/30 flex items-center justify-between gap-3">
              <div>
                <p className="font-label text-label-md text-on-surface font-semibold">
                  Timeline has no imported video or audio clips yet
                </p>
                <p className="text-body-sm text-on-surface-variant">
                  Import media and place clips on the timeline first to render edited video frames.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/editor')}
                className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-sm font-semibold shrink-0"
              >
                Return to Editor
              </button>
            </div>
          )}

          <div className="rounded-xl border border-outline bg-surface p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Container Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
              >
                <option value="MP4">MP4 (.mp4)</option>
                <option value="MOV">QuickTime (.mov)</option>
                <option value="WebM">WebM (.webm)</option>
              </select>
            </div>

            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Resolution
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as typeof resolution)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
              >
                <option value="1280x720">720p HD (1280×720)</option>
                <option value="1920x1080">1080p Full HD (1920×1080)</option>
                <option value="3840x2160">4K UHD (3840×2160)</option>
              </select>
            </div>

            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Frame Rate
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([24, 30, 60] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setFps(rate)}
                    className={`py-2 rounded-lg border font-mono text-xs ${
                      fps === rate
                        ? 'bg-primary-container text-on-primary-container border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-outline'
                    }`}
                  >
                    {rate} fps
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Video Codec
              </label>
              <select
                value={codec}
                onChange={(e) => setCodec(e.target.value as typeof codec)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
              >
                <option value="H.264 / AVC">H.264 / AVC (Broadest Compatibility)</option>
                <option value="H.265 / HEVC">H.265 / HEVC (High Efficiency)</option>
                <option value="Apple ProRes 422">Apple ProRes 422 (Mezzanine)</option>
              </select>
            </div>

            <div>
              <label className="block font-label text-label-sm text-on-surface-variant mb-1.5">
                Audio Mastering
              </label>
              <select
                value={audioFormat}
                onChange={(e) => setAudioFormat(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-md text-on-surface"
              >
                <option>AAC 192 kbps (48kHz)</option>
                <option>Linear PCM 48kHz</option>
                <option>Opus 192 kbps</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2.5 font-label text-label-md text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={burnCaptions}
                  onChange={(e) => setBurnCaptions(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                <span>Include T2 title burn-in where present</span>
              </label>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 rounded-xl border border-outline bg-surface p-6 h-fit flex flex-col gap-4">
          <h2 className="font-headline text-title-lg text-on-surface">Render Summary</h2>
          <div className="flex flex-col gap-2.5 text-body-sm">
            {[
              { label: 'Sequence', val: activeProject.name },
              { label: 'Timeline Clips', val: `${timeline.clips.length} (${playableClipCount} media)` },
              { label: 'Sequence Length', val: `${estimatedDurationSec.toFixed(2)}s` },
              { label: 'Output', val: `${format} (${codec})` },
              { label: 'Dimensions', val: `${resolution} @ ${fps}fps` },
              { label: 'Est. Size', val: `~${estimatedSizeMb} MB` },
            ].map((row) => (
              <div key={row.label} className="flex justify-between py-1.5 border-b border-outline/60">
                <span className="text-on-surface-variant">{row.label}</span>
                <span className="font-mono text-xs text-on-surface text-right">{row.val}</span>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-secondary text-on-secondary font-label text-label-lg font-semibold hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? 'Starting FFmpeg Render...'
              : integrations?.ffmpegAvailable
                ? 'Render with FFmpeg →'
                : 'Queue Export Job →'}
          </button>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            Applies timeline clip in/out trims, track visibility/mute/solo, color adjustments, and exported audio gain (dB) &amp; fades.
          </p>
        </aside>
      </form>
    </AppShell>
  );
};
