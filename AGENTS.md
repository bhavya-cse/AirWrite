# AGENTS.md — AirWrite Engineering Guide

Full specification: [docs/SPEC.md](docs/SPEC.md). Always read the relevant section before implementing a phase.

## Current Phase
- **Phase 1 implemented (Foundation and design system)** — awaiting user verification and approval before **Phase 2: Landing, dashboard, navigation**.
- Do not write application code for a phase until the user approves its plan.

## Non-Negotiable Rules
1. **Real computer vision only**: Real webcam + MediaPipe `HandLandmarker`. No prerecorded video, random coordinates, scripted movement, or simulated gestures in the app. Recorded landmark fixtures are allowed only in automated tests.
2. **No fake data or mock AI**: No hardcoded recognition results or placeholder statistics presented as real. Empty states must be honest.
3. **No dead buttons**: Unimplemented controls must not be rendered (including sidebar nav links for unfinished phases).
4. **Honest async states**: Every async operation has loading, success, empty, and error states.
5. **Graceful unavailability**: If a model, API key, or dependency is unavailable, report it clearly in the UI and report, with an honest fallback.
6. **Privacy boundary**: Webcam frames never leave the browser and are never stored. Only rendered strokes (image or vector data) are sent to the backend on explicit user request.
7. **Offline-first boundary**: Hand tracking, gestures, and drawing must work when the backend is offline.
8. **Security (later phases)**: Never pass math input to `eval`, `sympify`, or unrestricted parsers. Keep LLM API keys server-side. Never commit secrets, model weights, or `.env` files.
9. **Design palette strictly enforced**:
   - Background `#F7F7F2`, Text `#202522`, Primary `#244B3B`, Secondary `#A7B9A5`, Highlight `#C3C99B`, Cards `#FFFFFF`, Borders `#E8E9E2`, Secondary text `#777D76` (`#666C65` for small text to pass WCAG AA), Error `#9A3B2E`.
   - Never use `#A7B9A5` or `#C3C99B` as text on light backgrounds.
   - **Forbidden colours**: blue, purple, violet, indigo, cyan, neon, or gradients in those hues (including focus rings, links, React Flow handles, and MediaPipe overlays).
   - Default Tailwind colour palette is disabled in `apps/web/src/styles/tokens.css` (`--color-*: initial`).
   - Typography (self-hosted via `@fontsource-variable`): Newsreader (large headings), Instrument Sans (UI), JetBrains Mono (technical readouts).
   - Respect `prefers-reduced-motion`, full keyboard access, visible focus in `#244B3B`, labelled icon buttons, status never conveyed by colour alone.

## Architecture & Stack
- **Monorepo** (`~/Downloads/airwrite`, **npm workspaces** — no pnpm):
  - `apps/web`: React 19, Vite 6, TypeScript (strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`), Tailwind CSS v4, Lucide React, Vitest. (React Router, Zustand, TanStack Query, Framer Motion added when needed in later phases.)
  - `apps/api`: Python 3.12 (pinned via `uv`), FastAPI, Pydantic v2, `pydantic-settings`, Uvicorn, Ruff, mypy (strict), pytest. (SQLAlchemy 2, Alembic added in Phase 9.)
  - `docs/`: `SPEC.md`, `status.md` (`models.md`, `evaluation.md` added in later phases).
  - Root: `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `AGENTS.md`.
- **Browser CV & Canvas (Phases 3–8)**: MediaPipe Tasks Vision (`HandLandmarker`) in a Web Worker, `getUserMedia`, Canvas API, `perfect-freehand`, `@xyflow/react`, KaTeX, PDF.js, IndexedDB. No WebRTC.
- **Backend AI (Phases 6–7)**: TrOCR (handwritten), Pix2Text-MFR via ONNX Runtime, SymPy (sandboxed subprocess), Pillow, NumPy, `opencv-python-headless`. Behind swappable interfaces.
- **API**: REST under `/api/v1` (no WebSockets unless measured need appears).

## Working Protocol
- Build one phase at a time. End each phase by running lint, type check, tests, and production build; report actual outputs; separate **verified by me (agent)** from **needs verification by user**; list short numbered manual checks; STOP and wait for approval.
- Check current official docs before adopting library or model APIs; pin versions with lockfiles.
- macOS / zsh at `~/Downloads/airwrite`. Terminal commands for the user start with `cd`. Quote globs. Give complete replacement files when the user must edit a file.
- Commit after each accepted phase with a descriptive message.
- Ask before adding paid services, large dependencies, or architectural changes.

## Verified Commands
- **Root (web workspace)**: `cd ~/Downloads/airwrite && npm run lint && npm run typecheck && npm run test && npm run build`
- **Web dev server**: `cd ~/Downloads/airwrite && npm run dev` (proxies `/api` → `http://127.0.0.1:8000`)
- **API dev server**: `cd ~/Downloads/airwrite/apps/api && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`
- **API checks**: `cd ~/Downloads/airwrite/apps/api && uv run ruff check . && uv run mypy . && uv run pytest`
