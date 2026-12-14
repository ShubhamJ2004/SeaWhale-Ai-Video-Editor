import { GoogleGenAI, Type } from '@google/genai';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateEditingPlan(params: {
  prompt: string;
  stylePreset: string;
  projectName: string;
  aspectRatio: string;
  durationSec: number;
  scenes?: Array<{ tc: string; subject: string; tag?: string }>;
  transcriptSnippet?: string;
}) {
  const ai = getClient();
  const sceneContext =
    params.scenes && params.scenes.length > 0
      ? params.scenes.map((s) => `- [${s.tc}] ${s.subject}`).join('\n')
      : 'No timeline clips placed yet.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are SeaWhale Studio's AI Editing Director. Create a structured non-destructive timeline editing plan.
Project: ${params.projectName} (${params.aspectRatio}, ${params.durationSec}s)
Style Preset: ${params.stylePreset}
Editorial Prompt: ${params.prompt}
Timeline Clips:
${sceneContext}
Notes: ${params.transcriptSnippet || 'None'}

Return concrete, actionable timeline operations using tools like apply_filter, trim_clip, add_title, mix_audio, or add_transition.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          analysisSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          operations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                track: { type: Type.STRING },
                timecode: { type: Type.STRING },
                title: { type: Type.STRING },
                details: { type: Type.STRING },
                tool: { type: Type.STRING },
                confidence: { type: Type.STRING },
                filterName: { type: Type.STRING },
              },
              required: ['id', 'track', 'timecode', 'title', 'details', 'tool', 'confidence'],
            },
          },
        },
        required: ['summary', 'analysisSteps', 'operations'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    summary: parsed.summary || 'Generated non-destructive timeline plan.',
    analysisSteps: Array.isArray(parsed.analysisSteps) ? parsed.analysisSteps : [],
    operations: Array.isArray(parsed.operations)
      ? parsed.operations.map((op: Record<string, unknown>, idx: number) => ({
          id: String(op.id || `op_${idx + 1}`),
          track: String(op.track || 'V1'),
          timecode: String(op.timecode || '00:00'),
          title: String(op.title || 'Timeline Edit'),
          details: String(op.details || ''),
          tool: String(op.tool || 'apply_filter'),
          confidence: String(op.confidence || '94%'),
          args: op.filterName ? { filterName: op.filterName } : undefined,
        }))
      : [],
  };
}

export async function analyzeTranscriptWithGemini(params: {
  action: 'highlights' | 'speakers' | 'chapters';
  projectName: string;
  transcriptText: string;
  scenes?: Array<{ tc: string; subject: string }>;
}) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze this video project transcript/timeline for "${params.action}" in project "${params.projectName}".
Transcript / Notes:
${params.transcriptText}

Detected Scenes:
${(params.scenes || []).map((s) => `[${s.tc}] ${s.subject}`).join('\n') || 'None'}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timecode: { type: Type.STRING },
                label: { type: Type.STRING },
                detail: { type: Type.STRING },
                tag: { type: Type.STRING },
              },
              required: ['timecode', 'label', 'detail', 'tag'],
            },
          },
        },
        required: ['summary', 'items'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    action: params.action,
    summary: parsed.summary || `Completed ${params.action} extraction.`,
    items: Array.isArray(parsed.items) ? parsed.items : [],
  };
}
