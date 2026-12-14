# SeaWhale — Option A Engineering Notes

This patch preserves the current React application and improves selected weak internals without replacing the UI.

## Source inspected

- `src/App.tsx`
- `src/context/StudioContext.tsx`
- `src/data/assets.ts`
- `src/pages/PublicHomepage.tsx`
- `src/pages/VideoEditorPage.tsx`
- `src/types/seawhale.ts`
- `server.ts`
- `server/routes/api.ts`
- `server/services/mediaService.ts`
- `server/services/geminiService.ts`
- `server/services/renderQueueService.ts`
- `server/services/storageService.ts`
- `vite.config.ts`

## Changes in this patch

1. Restored the original homepage headline from the Stitch source of truth: **“Your footage. Your vision. AI does the editing.”** Also restored the supporting line **“Create More. Edit Smarter.”** and the Start Creating / Explore the Editor CTA wording.
2. Changed project hydration so an optional demo project is never automatically selected at startup. If persisted storage only contains a demo, a new blank project is created and selected while preserving the demo in the project library.
3. Added a shared API JSON reader that reports non-JSON responses (for example, an HTML 404 page) as actionable API/proxy errors instead of leaking `Unexpected token '<'` parsing failures.
4. Updated AI Director telemetry to report only the filter operation currently executed by the client as executed. Other generated plan operations are explicitly marked as pending engine support; the UI no longer claims that all operations ran.
5. Fixed FFmpeg cancellation so it sends a termination signal to the actual child process and removes partial output after cancellation.
6. Replaced ESM-incompatible `__dirname` usage in `vite.config.ts` with `fileURLToPath(import.meta.url)`.
7. Made media rename and delete controls visibly labelled in the media panel rather than relying on icon-only buttons.

## Known limitations still present

- The current AI plan endpoint sends timeline metadata and clip names to Gemini; it does not yet perform full multimodal video understanding of raw uploaded footage.
- The current AI client executor applies only a filter operation. Trim, text, transition, audio, motion and other operations still need validated execution handlers and export parity.
- The current FFmpeg renderer does not yet render the full visual effect stack, transitions, animated text, stickers, or keyframes.
- Project/media persistence is local JSON and local disk, and render job state is in memory. This is acceptable for a local milestone but not production multi-user hosting.
- Browser timeline interactions and full app runtime need browser testing in the user's AI Studio environment. Dependencies could not be installed in this execution environment because `npm install` timed out.

## Suggested next milestone

Build a single canonical timeline document and a command registry shared by manual editing, AI editing, preview, and render. Implement and test clip move/trim/split, track operations, text overlays, transitions, audio clips, and matching FFmpeg export operations against the same timeline model.

## Additional patch details and verification

8. Added a safe CSS-filter-to-FFmpeg mapping for the preset subset currently used by the application: brightness, contrast, saturation, grayscale, sepia, hue rotation, and blur. Clip-level `filterCss` is applied during video preparation, and non-muted visible `E1` effect clips are applied over their configured timeline interval. This is a limited supported subset, not a complete browser-CSS filter or professional LUT implementation.
9. Added focused automated tests for timeline move/trim/split/delete rules and API response parsing.
10. Added a test script (`npm run test:engine`) and clarified Node.js 22+ as the runtime requirement.

### Verification performed in this environment

- `node --experimental-strip-types --test tests/*.test.mjs`: **8/8 tests passed**.
- TypeScript/TSX syntax transpilation using the globally installed TypeScript compiler: **32 source modules checked, 0 syntax diagnostics**. This is a syntax check, not a full TypeScript type-check.
- FFmpeg integration smoke test: created a synthetic 3-second 640x360 H.264/AAC MP4, ingested it through the real media service, rendered it through the real render queue with a clip-level sepia/contrast/saturation filter and a time-ranged E1 hue effect, then verified the output with FFprobe: **3.0 seconds, 640x360, H.264 video and AAC audio**.
- Render cancellation smoke test: terminated a running FFmpeg child process and verified the job became `cancelled` and its partial output was removed.
- `npm install` previously timed out in this environment, so a full `npm run build`, full dependency-aware `tsc --noEmit`, and browser interaction suite were **not run**.

### Remaining engineering work

- Add real execution handlers for AI operations beyond the currently supported filter operation. The current AI endpoint plans from timeline metadata/clip names, not full raw-footage multimodal understanding.
- Expand the render graph for transitions, text/caption rendering, stickers/overlays, keyframe transforms, speed ramps, and richer audio processing. The new CSS filter bridge supports only the subset listed above.
- Align preview and export through one canonical effect/timeline schema; unsupported preview effects must be visibly marked as preview-only until export parity exists.
- Replace local JSON/disk and in-memory render queue state with durable project persistence and a worker queue before production multi-user deployment.
- Run full browser tests in the user's AI Studio environment, including drag/trim/split, audio playback volume, upload/delete, AI endpoint errors and a real exported project.
