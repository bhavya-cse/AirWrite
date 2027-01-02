# AirWrite Status

Honest record of implemented, verified, and pending work. Updated at the end of each phase.

## Current Phase
- **Phase 3 — Real-time webcam & hand tracking**: Implemented and verified automatically and in-browser (UI, controls, themes, self-hosted assets, mobile layout); **awaiting user's real-webcam verification** before Phase 3 can be marked done or Phase 4 started.

## Completed & Pending by Phase
| Phase | Status | Notes |
| :--- | :--- | :--- |
| 0. Bootstrap & Plan | Done | `docs/SPEC.md` and `AGENTS.md` created; environment inspected. |
| 1. Foundation & design system | Done (committed `f7eda33`) | npm workspaces, FastAPI `/api/v1/health`, Pydantic env validation, self-hosted variable fonts, strict palette tokens, base UI components, desktop & iPhone manual checks passed. |
| 2. Landing, dashboard, navigation + dark mode | Complete (uncommitted) | Editorial landing page (`/`), dashboard (`/app`), collapsible sidebar + mobile drawer + bottom nav, `/app/settings` diagnostics, 404 page, Light/Dark mode (`Sun`/`Moon` opposite-action icon, `localStorage` persistence, pre-paint FOUC script). |
| 3. Webcam & hand tracking | Awaiting real-webcam check | `@mediapipe/tasks-vision@1.5.0` self-hosted under `apps/web/public/mediapipe/` (`hand_landmarker.task` float16 v1 + WASM module/classic files). Framework-independent pipeline under `apps/web/src/vision/`, dedicated ES module Web Worker with GPU→CPU and lazy main-thread fallbacks, StrictMode-safe `CameraManager`, DPR-scaled Canvas 2D overlay (palette-only), One Euro 2D filter, gesture state machine foundation, `StudioPage` (`/app/studio`) with collapsible Diagnostics panel. 29/29 Vitest tests passing. |
| 4. Air writing & drawing engine | Not started | Awaiting Phase 3 real-webcam verification & approval. |
| 5. Gesture control | Not started | |
| 6. Handwriting recognition | Not started | |
| 7. Math Studio | Not started | |
| 8. Diagram Studio | Not started | |
| 9. Database, history, settings | Not started | |
| 10. Testing, optimisation, deployment | Not started | |

## Phase 3 Architecture & Privacy
- **Pipeline**: `getUserMedia` → `ImageBitmap` transfer (latest-frame only, drop while busy) → `handTracking.worker.ts` (MediaPipe `HandLandmarker`, `VIDEO` mode, monotonic timestamps, 1 hand, 21 landmarks, GPU→CPU delegate fallback) → `coordinateMapper.ts` (mirroring once, cover/contain fit, active region, clamp) → `oneEuroFilter.ts` (independent X/Y) → `gestureStateMachine.ts` (joint-angle index check, pinch hysteresis, confirm frames, cooldown, 150 ms hand-loss grace) → Canvas 2D overlay via `requestAnimationFrame` + throttled diagnostics snapshot (~6 Hz).
- **Self-hosted assets**:
  - `apps/web/public/mediapipe/hand_landmarker.task` (7.5 MB float16 v1)
  - `apps/web/public/mediapipe/wasm/vision_wasm_module_internal.{js,wasm}` (module worker)
  - `apps/web/public/mediapipe/wasm/vision_wasm_internal.{js,wasm}` (main-thread fallback)
  - Zero third-party runtime CDNs. Model & WASM load only after clicking **Enable Camera**.
- **Privacy guarantees**:
  - Webcam frames never leave the browser and are never recorded or uploaded.
  - Permission is requested only on explicit user click (**Enable Camera**).
  - Visible **"Camera active · Local only"** badge appears while streaming.
  - All MediaStream tracks stop and the worker terminates on Stop Camera or navigating away.
  - Inference pauses automatically when the browser tab is hidden.

## Known Limitations (Phase 3)
- **Real webcam accuracy & FPS**: Not yet measured with a live human hand by the agent (requires user manual checklist below).
- **No drawing yet**: Phase 3 renders the 21-landmark skeleton and smoothed virtual cursor only; vector ink strokes, brush/eraser, undo/redo, and export belong to Phase 4.
- **Single hand only**: `numHands: 1` initially per specification.
- **Model file size**: `hand_landmarker.task` (7.5 MB) and WASM binaries (~27 MB uncompressed total across both module and classic builds) are stored locally under `apps/web/public/mediapipe/`. Check git commit policy before committing binary assets.
- **Backend / Database / AI**: PostgreSQL (`not_configured`) and OCR/LLM models (`not_loaded`) remain intentionally deferred to Phases 6–9.
- **npm dev dependency advisories**: `npm audit --omit=dev` reports **0** production vulnerabilities. Full `npm audit` reports 5 dev-only advisories (`@vitest/mocker`, `tinypool`, `parse5`, `jsdom`).
- **LICENSE**: Not created yet; awaiting user's license choice.
