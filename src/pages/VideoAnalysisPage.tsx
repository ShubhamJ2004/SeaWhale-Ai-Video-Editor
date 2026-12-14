import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { SAMPLE_TRANSCRIPT_SEGMENTS } from '../data/assets';
import { useStudio } from '../context/StudioContext';

export const VideoAnalysisPage: React.FC = () => {
  const { activeProject, mediaAssets, timeline, navigate, showToast } = useStudio();
  const [search, setSearch] = useState('');
  const [customTranscript, setCustomTranscript] = useState(
    activeProject.isDemo
      ? SAMPLE_TRANSCRIPT_SEGMENTS.map((s) => `[${s.tc}] (${s.speaker}) ${s.text}`).join('\n')
      : ''
  );
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<{
    action: string;
    summary: string;
    items: Array<{ timecode: string; label: string; detail: string; tag: string }>;
  } | null>(null);

  const primaryMedia = mediaAssets.find((m) => m.kind === 'video') || mediaAssets[0] || null;

  const detectedTimelineScenes = useMemo(() => {
    return timeline.clips
      .filter((c) => c.kind === 'video' || c.kind === 'image')
      .map((c, idx) => ({
        id: c.id,
        tc: `00:${String(Math.floor(c.startSec / 60)).padStart(2, '0')}:${String(Math.floor(c.startSec % 60)).padStart(2, '0')}:00`,
        sec: c.startSec,
        clip: c.name,
        subject: `${c.trackId} Clip #${idx + 1}`,
        lighting: `${c.durationSec.toFixed(1)}s trimmed`,
        tag: c.trackId,
      }));
  }, [timeline.clips]);

  const parsedTranscriptLines = useMemo(() => {
    const lines = customTranscript
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const q = search.toLowerCase().trim();
    return lines
      .map((line, idx) => ({ id: `ln_${idx}`, text: line }))
      .filter((l) => !q || l.text.toLowerCase().includes(q));
  }, [customTranscript, search]);

  const runGeminiTranscriptAction = async (action: 'highlights' | 'speakers' | 'chapters') => {
    const textToAnalyze =
      customTranscript.trim() ||
      `Project "${activeProject.name}" timeline clips:\n${timeline.clips
        .map((c) => `[${c.startSec.toFixed(1)}s - ${(c.startSec + c.durationSec).toFixed(1)}s] ${c.trackId}: ${c.name}`)
        .join('\n')}`;

    if (!textToAnalyze.trim()) {
      showToast('Import media or enter transcript notes to analyze');
      return;
    }

    setAiLoading(action);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/analyze-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          projectName: activeProject.name,
          transcriptText: textToAnalyze,
          scenes: detectedTimelineScenes.map((s) => ({ tc: s.tc, subject: s.subject })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'Transcript analysis failed');
      }
      setAiAnalysis(data.analysis);
      showToast(`Completed Gemini ${action} analysis`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze transcript');
    } finally {
      setAiLoading(null);
    }
  };

  return (
    <AppShell
      title="Video Analysis & Transcript"
      breadcrumbs={[activeProject.name, 'Analysis & Transcript']}
      actions={
        <button
          type="button"
          onClick={() => navigate('/editor')}
          className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold"
        >
          Open in Editor
        </button>
      }
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-xl border border-outline bg-surface overflow-hidden">
            <div className="aspect-video bg-studio-bg relative flex items-center justify-center">
              {primaryMedia?.localUrl && primaryMedia.kind === 'video' ? (
                <video src={primaryMedia.localUrl} controls className="w-full h-full object-contain" />
              ) : primaryMedia?.thumbnail ? (
                <ImageWithFallback
                  src={primaryMedia.thumbnail}
                  alt={primaryMedia.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center text-on-surface-variant flex flex-col items-center gap-2">
                  <span className="material-symbols-outlined text-[32px] text-primary">perm_media</span>
                  <span className="text-body-sm">No video media imported in this project yet</span>
                </div>
              )}
            </div>
            <div className="p-4 flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="font-headline text-title-md text-on-surface truncate">
                  {primaryMedia ? primaryMedia.name : activeProject.name}
                </h2>
                <p className="font-mono text-xs text-on-surface-variant">
                  {primaryMedia
                    ? `${primaryMedia.resolution} • ${primaryMedia.fps} • ${primaryMedia.duration}`
                    : `${activeProject.resolution} • ${activeProject.fps}fps`}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container font-mono text-[10px]">
                {detectedTimelineScenes.length} Timeline Clips
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-2.5">
            <h3 className="font-headline text-title-md text-on-surface">Timeline Video Clips</h3>
            {detectedTimelineScenes.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant py-3">
                No video clips placed on the timeline yet.
              </p>
            ) : (
              detectedTimelineScenes.map((sc) => (
                <div
                  key={sc.id}
                  className="p-3 rounded-lg border border-outline bg-surface-container-low flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[10px] text-primary">
                      <span>{sc.tc}</span>
                      <span>•</span>
                      <span>{sc.tag}</span>
                    </div>
                    <p className="font-label text-label-md text-on-surface truncate mt-0.5">{sc.clip}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{sc.lighting}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="rounded-xl border border-outline bg-surface p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-title-lg text-on-surface">Timecoded Transcript</h2>
              <div className="flex flex-wrap gap-2">
                {(['highlights', 'speakers', 'chapters'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    disabled={aiLoading !== null}
                    onClick={() => runGeminiTranscriptAction(action)}
                    className="px-3 py-1.5 rounded-lg bg-primary-container border border-primary/40 text-on-primary-container font-label text-label-sm font-semibold hover:opacity-90 disabled:opacity-50 capitalize"
                  >
                    {aiLoading === action ? 'Analyzing...' : action}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={5}
              value={customTranscript}
              onChange={(e) => setCustomTranscript(e.target.value)}
              placeholder="Paste or type spoken dialogue / script lines with optional [00:00:10] timecodes..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface focus:outline-none focus:border-primary"
            />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter transcript lines..."
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline text-body-sm text-on-surface focus:outline-none focus:border-primary"
            />

            {aiError && (
              <div className="p-3.5 rounded-lg border border-error/50 bg-error-container text-on-error-container text-body-sm">
                {aiError}
              </div>
            )}

            {parsedTranscriptLines.length > 0 && (
              <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                {parsedTranscriptLines.map((ln) => (
                  <div
                    key={ln.id}
                    className="p-3 rounded-lg border border-outline bg-surface-container-low text-body-sm text-on-surface"
                  >
                    {ln.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {aiAnalysis && (
            <div className="rounded-xl border border-primary/50 bg-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase text-primary font-semibold">
                  Gemini {aiAnalysis.action} Output
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant">Non-destructive markers</span>
              </div>
              <p className="text-body-md text-on-surface">{aiAnalysis.summary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {aiAnalysis.items.map((item, i) => (
                  <div
                    key={`${item.timecode}-${i}`}
                    className="p-3 rounded-lg border border-outline bg-surface-container-low"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-primary mb-1">
                      <span>{item.timecode}</span>
                      <span>{item.tag}</span>
                    </div>
                    <p className="font-label text-label-md text-on-surface">{item.label}</p>
                    <p className="text-body-sm text-on-surface-variant mt-1">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
