import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useStudio } from '../context/StudioContext';

const STYLE_PRESETS = [
  'Cinematic Documentary',
  'Fast-Paced YouTube',
  'Podcast Video',
  'Travel Montage',
  'Product Teaser',
  'Clean Minimal',
  'Social Reels',
  'Color & Audio Polish',
];

export const AiAssistantPage: React.FC = () => {
  const {
    activeProject,
    timeline,
    aiOperations,
    setAiOperations,
    navigate,
    showToast,
    integrations,
  } = useStudio();
  const [selectedStyle, setSelectedStyle] = useState(STYLE_PRESETS[0]);
  const [prompt, setPrompt] = useState(
    'Apply cinematic color grading, tighten pacing across active timeline clips, and balance dialogue loudness.'
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [analysisSteps, setAnalysisSteps] = useState<string[]>([]);

  const handleGeneratePlan = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const totalDur = timeline.clips.length
        ? Math.max(...timeline.clips.map((c) => c.startSec + c.durationSec))
        : 30;
      const projectScenes = timeline.clips.map((c) => ({
        tc: `${c.startSec.toFixed(1)}s`,
        subject: `${c.trackId}: ${c.name} (${c.durationSec.toFixed(1)}s)`,
        tag: c.kind,
      }));
      const resp = await fetch('/api/ai/editing-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          stylePreset: selectedStyle,
          projectName: activeProject.name,
          aspectRatio: activeProject.aspectRatio,
          durationSec: Math.round(totalDur),
          scenes: projectScenes,
          transcriptSnippet: `Active project "${activeProject.name}" has ${activeProject.media.length} media assets and ${timeline.clips.length} timeline clips.`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'Failed to generate AI editing plan.');
      }
      setPlanSummary(data.plan.summary);
      setAnalysisSteps(data.plan.analysisSteps || []);
      setAiOperations(
        (data.plan.operations || []).map((op: Omit<(typeof aiOperations)[number], 'accepted'>) => ({
          ...op,
          accepted: true,
        }))
      );
      showToast(`Generated ${data.plan.operations.length} Gemini editing operations`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Gemini AI endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const toggleOperation = (id: string) => {
    setAiOperations((prev) =>
      prev.map((op) => (op.id === id ? { ...op, accepted: !op.accepted } : op))
    );
  };

  const acceptedCount = aiOperations.filter((op) => op.accepted).length;

  return (
    <AppShell
      title="AI Editing Assistant"
      breadcrumbs={[activeProject.name, 'AI Editing Assistant']}
      actions={
        <button
          type="button"
          onClick={() => navigate('/editor')}
          className="px-3.5 py-1.5 rounded-lg border border-outline bg-surface hover:border-primary font-label text-label-md text-on-surface"
        >
          Back to Editor
        </button>
      }
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        <div className="p-4 rounded-xl border border-outline bg-surface flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
            </span>
            <div>
              <h2 className="font-headline text-title-md text-on-surface">
                Gemini Editing Director • {activeProject.name}
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Synced with {activeProject.media.length} media file(s) and {timeline.clips.length} timeline clip(s).
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded font-mono text-xs ${
              integrations?.geminiConfigured
                ? 'bg-success-container text-on-success-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            {integrations?.geminiConfigured ? 'Gemini Server Ready' : 'GEMINI_API_KEY Required'}
          </span>
        </div>

        <div className="rounded-xl border border-outline bg-surface p-6 flex flex-col gap-5">
          <div>
            <span className="font-label text-label-sm text-on-surface-variant block mb-2.5">
              1. Choose Direction Style
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {STYLE_PRESETS.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setSelectedStyle(style)}
                  className={`p-3 rounded-lg border text-left font-label text-label-sm transition-colors ${
                    selectedStyle === style
                      ? 'border-primary bg-primary-container text-on-primary-container font-semibold'
                      : 'border-outline bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="font-label text-label-sm text-on-surface-variant block mb-2">
              2. Editing Brief &amp; Instructions
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe cuts, pacing, LUTs, B-roll cues, or audio mixing goals..."
              className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl border border-error/50 bg-error-container text-on-error-container text-body-sm flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">error</span>
              <div>
                <p className="font-semibold">AI Plan Request Failed</p>
                <p className="mt-0.5 opacity-90">{errorMsg}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs text-on-surface-variant">
              Structured Non-Destructive Timeline Plan
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={handleGeneratePlan}
              className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary font-label text-label-md font-semibold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              <span>{loading ? 'Analyzing Timeline with Gemini...' : 'Generate AI Editing Plan'}</span>
            </button>
          </div>
        </div>

        {aiOperations.length > 0 && (
          <div className="flex flex-col gap-5">
            {planSummary && (
              <div className="p-4 rounded-xl border border-primary/40 bg-primary-container/30">
                <span className="font-mono text-[11px] text-primary uppercase">Director Summary</span>
                <p className="text-body-md text-on-surface mt-1">{planSummary}</p>
                {analysisSteps.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {analysisSteps.map((step, i) => (
                      <span
                        key={step}
                        className="px-2.5 py-1 rounded bg-surface border border-outline font-mono text-[11px] text-on-surface-variant"
                      >
                        {i + 1}. {step}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-on-surface">
                Proposed Timeline Operations ({acceptedCount}/{aiOperations.length} selected)
              </h3>
              <button
                type="button"
                onClick={() => {
                  showToast(`Synced ${acceptedCount} operations with Editor`);
                  navigate('/editor');
                }}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md font-semibold"
              >
                Open in Editor →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aiOperations.map((op) => (
                <div
                  key={op.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    op.accepted
                      ? 'border-primary/60 bg-surface'
                      : 'border-outline bg-surface-container-low opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded bg-primary-container text-on-primary-container font-mono text-[10px]">
                      {op.track} • {op.timecode}
                    </span>
                    <span className="font-mono text-[11px] text-success">{op.confidence}</span>
                  </div>
                  <h4 className="font-headline text-title-md text-on-surface">{op.title}</h4>
                  <p className="text-body-sm text-on-surface-variant mt-1">{op.details}</p>
                  <div className="mt-3 pt-3 border-t border-outline flex items-center justify-between">
                    <span className="font-mono text-[11px] text-on-surface-variant">{op.tool}</span>
                    <button
                      type="button"
                      onClick={() => toggleOperation(op.id)}
                      className={`px-3 py-1 rounded-lg font-label text-label-sm border ${
                        op.accepted
                          ? 'bg-success-container text-on-success-container border-success/40'
                          : 'bg-surface text-on-surface-variant border-outline'
                      }`}
                    >
                      {op.accepted ? 'Accepted' : 'Rejected'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};
