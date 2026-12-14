# SeaWhale — AI Video Editor

SeaWhale is a React + TypeScript video-editing workspace with a Node.js API, local media storage, FFmpeg rendering, and a Gemini-powered editing-plan endpoint. The current codebase is an incremental engineering build: some editing operations are real, while advanced AI execution and several render effects are still under development.

## Requirements

- Node.js 22 or newer
- npm
- FFmpeg and FFprobe available on `PATH` for media probing, thumbnails, analysis, and export
- A Gemini API key for AI editing-plan generation (optional for non-AI editing)

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and add your own `GEMINI_API_KEY`. Never commit secrets.

3. Start the app (Express serves the API and Vite middleware on port 3000):

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

## Useful commands

```bash
npm run build       # Vite production build
npm run lint        # TypeScript type check
npm run test:engine # Timeline and API response unit tests
```

## Workspace layout update

The editor includes a hybrid fixed/customizable workspace: the main editing zones stay in a consistent arrangement, while the asset browser, inspector, and preview/timeline split can be resized or collapsed. Workspace presets are available (Balanced, Preview Focus, Timeline Focus), and panel preferences are stored locally. See [`docs/HYBRID_WORKSPACE_PATCH.md`](docs/HYBRID_WORKSPACE_PATCH.md).

## Current capabilities

- Public homepage, dashboard, project library, and editor UI
- Blank projects and an optional explicitly loaded demo project
- Media upload, FFprobe metadata extraction, thumbnails, and range-based playback
- Timeline clip move, trim, split, delete, duplicate, selection, and undo/redo state
- Preview playback controls and basic filter previews
- Local FFmpeg render jobs for basic multi-track video/audio compositions
- Gemini editing-plan endpoint (requires `GEMINI_API_KEY`)

## Current limitations

- The AI Director currently executes only a narrow subset of generated operations in the client. A complete tool registry and autonomous media-understanding loop remain to be implemented.
- The FFmpeg renderer does not yet reproduce every editor preview effect, transition, animated title, sticker, or keyframe.
- Storage and render-job state are local/in-memory and are not yet a production multi-user backend.
- Mobile layouts need real-device usability and performance testing.

See [`docs/OPTION_A_ENGINEERING_AUDIT.md`](docs/OPTION_A_ENGINEERING_AUDIT.md) for the engineering audit, [`docs/HYBRID_WORKSPACE_PATCH.md`](docs/HYBRID_WORKSPACE_PATCH.md) for the workspace update, and [`docs/VERIFICATION_REPORT.md`](docs/VERIFICATION_REPORT.md) for test results and remaining verification items.
