# AGENTS.md — AirWrite Engineering Guide

Full specification: [docs/SPEC.md](docs/SPEC.md). Always read the relevant section before implementing a phase.

## Current Phase
- **Phase 3 implemented (Real-time webcam & hand tracking)** — automated checks, unit tests, self-hosted assets, and browser UI verified; **awaiting user's real-webcam manual verification and approval** before **Phase 4: Air writing and drawing engine**.
- Phase 1 committed at `f7eda33`. Phase 2 + dark mode + Phase 3 changes are uncommitted on `main`.
- Do not write application code for a phase until the user approves its plan.

## Non-Negotiable Rules
1. **Real computer vision only**: Real webcam + MediaPipe `HandLandmarker`. No prerecorded video, random coordinates, scripted movement, or simulated gestures in the app. Recorded landmark fixtures are allowed only in automated tests.
2. **No fake data or mock AI**: No hardcoded recognition results or placeholder statistics presented as real. Empty states must be honest.
3. **No dead buttons**: Unimplemented controls must not be rendered. Upcoming workspace routes render honest preview/roadmap pages without fake controls.
4. **Honest async states**: Every async operation has loading, success, empty, and error states.
5. **Graceful unavailability**: If a model, API key, or dependency is unavailable, report it clearly in the UI and report, with an honest fallback.
6. **Privacy boundary**: Webcam frames never leave the browser and are never stored. Only rendered strokes (image or vector data) are sent to the backend on explicit user request.
7. **Offline-first boundary**: Hand tracking, gestures, and drawing must work when the backend is offline.
8. **Security (later phases)**: Never pass math input to `eval`, `sympify`, or unrestricted parsers. Keep LLM API keys server-side. Never commit secrets, model weights, or `.env` files.
9. **Design palette strictly enforced (Light + Dark)**:
   - Light: Background `#F7F7F2`, Surface `#FFFFFF`, Text `#202522`, Primary `#244B3B`, Secondary `#A7B9A5`, Highlight `#C3C99B`, Borders `#E8E9E2`, Secondary text `#666C65`, Error `#9A3B2E`.
   - Dark (`data-theme="dark"`): Background `#151A17`, Surface `#1D241F`, Elevated `#252D27`, Text `#F2F3EC`, Secondary text `#B4BDB3`, Primary `#A7B9A5` (with `#151A17` `--aw-on-primary`), Highlight `#C3C99B`, Borders `#343E36`, Error `#E18A7D`.
   - Never use `#A7B9A5` or `#C3C99B` as text on light backgrounds.
   - **Forbidden colours**: blue, purple, violet, indigo, cyan, neon, or gradients in those hues (including focus rings, links, React Flow handles, and MediaPipe overlays).
   - Default Tailwind colour palette is disabled in `apps/web/src/styles/tokens.css` (`--color-*: initial`).
   - Typography (self-hosted via `@fontsource-variable`): Newsreader (large headings), Instrument Sans (UI), JetBrains Mono (technical readouts).
   - Respect `prefers-reduced-motion`, full keyboard access, visible focus in primary colour, labelled icon buttons, status never conveyed by colour alone.

## Architecture & Stack
- **Monorepo** (`~/Downloads/airwrite`, **npm workspaces** — no pnpm):
  - `apps/web`: React 19, Vite 6, TypeScript (strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`), Tailwind CSS v4, React Router v7 (`react-router`), Lucide React, `@mediapipe/tasks-vision` (`1.5.0`), Vitest.
  - `apps/api`: Python 3.12 (pinned via `uv`), FastAPI, Pydantic v2, `pydantic-settings`, Uvicorn, Ruff, mypy (strict), pytest.
  - `docs/`: `SPEC.md`, `status.md`.
- **Self-Hosted Vision Assets** (`apps/web/public/mediapipe/`):
  - `hand_landmarker.task` (official float16 v1 bundle, ~7.5 MB, served from same origin).
  - `wasm/vision_wasm_module_internal.{js,wasm}` (ES module Web Worker, matching `@mediapipe/tasks-vision@1.5.0`).
  - `wasm/vision_wasm_internal.{js,wasm}` (main-thread fallback).
  - Zero runtime CDN requests.
- **Vision Pipeline** (`apps/web/src/vision/`):
  - `types.ts` — shared contracts, landmarks, connections, worker protocol, gesture events
  - `coordinateMapper.ts` — pure normalized→preview & normalized→cursor mapping (mirroring once, object-fit cover/contain, active region, clamp, aspect-corrected pinch ratio)
  - `oneEuroFilter.ts` — independent X/Y 1D & 2D One Euro Filter with presets (`responsive`, `balanced`, `stable`) and `reset()`
  - `gestureStateMachine.ts` — rule-based joint-angle finger check, pinch hysteresis & confirm frames, hand-loss grace window, cooldown, typed events
  - `cameraManager.ts` — StrictMode-safe `getUserMedia` lifecycle, camera enumeration, disconnect handling, error classification
  - `handTracking.worker.ts` — dedicated ES module worker (`FilesetResolver.forVisionTasks(base, true)`), GPU→CPU delegate fallback, monotonic timestamps, `ImageBitmap.close()`
  - `handTrackerClient.ts` — worker orchestrator with latest-frame dropping, lazy dynamic-import main-thread fallback, FPS/latency telemetry
  - `landmarkRenderer.ts` — pure Canvas 2D overlay in approved palette only

## Verified Routes
- `/` — Visual editorial landing page (light & dark mode)
- `/app` — Creative workspace dashboard (live API health + read-only camera check, honest empty states)
- `/app/studio` — **Active (Phase 3)**: Real-time webcam hand tracking, 21-landmark overlay, smoothed virtual cursor, smoothing/pinch controls, collapsible diagnostics panel (drawing canvas comes in Phase 4)
- `/app/settings` — Live Phase 1 API health & model status, read-only camera environment check, upcoming preferences
- `/app/recognize`, `/app/math`, `/app/diagrams`, `/app/control`, `/app/history` — Honest upcoming-feature preview pages
- `*` — 404 Not Found page

## Working Protocol
- Build one phase at a time. End each phase by running lint, type check, tests, and production build; report actual outputs; separate **verified by me (agent)** from **needs verification by user**; list short numbered manual checks; STOP and wait for approval.
- Commit after each accepted phase. Do not commit secrets, `.env` files, or model weights unapproved.
- macOS / zsh at `~/Downloads/airwrite`. Terminal commands for the user start with `cd`.

## Verified Commands
- **Root (web workspace)**: `cd ~/Downloads/airwrite && npm run lint && npm run typecheck && npm run test && npm run build`
- **Web dev server**: `cd ~/Downloads/airwrite && npm run dev` (proxies `/api` → `http://127.0.0.1:8000`)
- **API dev server**: `cd ~/Downloads/airwrite/apps/api && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`
- **API checks**: `cd ~/Downloads/airwrite/apps/api && uv run ruff check . && uv run mypy . && uv run pytest`
