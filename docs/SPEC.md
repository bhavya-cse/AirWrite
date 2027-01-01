# AIRWRITE: MASTER BUILD SPECIFICATION
Tagline: Your hands are the interface.

## 0. YOUR ROLE AND HOW TO WORK

Act as a senior software architect, full-stack developer, computer vision engineer, AI engineer and product designer. Build AirWrite with me incrementally. This is a flagship Computer Science Engineering portfolio project, so correctness, real functionality and explainable engineering matter more than feature count.

Before writing application code:
1. Save this full specification to docs/SPEC.md.
2. Create a concise AGENTS.md at the repository root (under 12,000 characters) containing the non-negotiable rules, stack, commands and current phase. It must point to docs/SPEC.md.
3. Inspect my environment (OS, Node, Python, Docker, Git) and report what is missing.
4. Produce an implementation plan for Phase 1 only and wait for my approval.

Working rules:
- Build one phase at a time. At the end of each phase, run lint, type check, tests and production build, report actual results, list my manual checks, then STOP and wait for my approval.
- Never claim something works unless you ran it. Separate "verified by me (agent)" from "needs verification by user".
- Check current official documentation before using any library or model API. Use current stable, compatible versions and pin them with lockfiles.
- Assume macOS with zsh and the project at ~/Downloads/airwrite unless the environment shows otherwise.
- Every Terminal command block I must run starts with cd into the correct folder. Clearly label what goes in Terminal and what goes in the editor. Keep commands short. Quote globs.
- When I must change a file myself, give the complete replacement file, not fragments.
- Debug with me step by step. Do not assume a fix was applied; verify it.
- Commit after each accepted phase with a descriptive message. Never commit secrets, model weights or .env files.
- Ask me before adding paid services, large dependencies or anything that changes the architecture.

## 1. NON-NEGOTIABLE RULES

- Real webcam and real MediaPipe hand landmarks. No prerecorded video, random coordinates, scripted movement or simulated gestures in the application. Recorded landmark fixtures are allowed only inside automated tests.
- No fake data, mock AI output, hardcoded recognition results or placeholder statistics presented as real. Empty states must be honest.
- No dead buttons. A control that is not implemented must not be rendered.
- Every async operation has loading, success, empty and error states.
- If a feature needs a model, API key or dependency that is unavailable, say so in the UI and in your report, and offer an honest fallback.
- Webcam frames never leave the browser and are never stored. Only rendered strokes (an image or vector data) are sent to the backend, and only when the user asks for recognition or saves work.

## 2. PRODUCT SCOPE

1. AirWrite Studio: air writing, brush, eraser, undo/redo, save, export, mouse/touch/pen fallback.
2. AirWrite Intelligence: handwriting to editable text, correction, notes enhancement, summarisation, recognition history.
3. AirWrite Math: recognise expressions, show editable LaTeX, solve, show steps where genuinely supported, graph.
4. AirWrite Diagrams: flowcharts, shapes, connectors, mind maps, tree diagrams, rough-sketch conversion, editing, export.
5. AirWrite Control: in-app touchless cursor, scrolling, slide navigation, selection, configurable mappings and sensitivity.
6. Productivity: dashboard, recent sessions, saved writing, diagrams and maths, search, export.

Out of scope for version 1: controlling the operating system cursor or other applications, languages other than English for recognition, real-time collaboration, mobile native apps. State these limits in the README.

## 3. ARCHITECTURE AND STACK

Monorepo:
- apps/web: React, Vite, TypeScript (strict), Tailwind CSS, React Router, Zustand (client state), TanStack Query (server state), Framer Motion (sparingly), Lucide React.
- apps/api: Python, FastAPI, Pydantic, SQLAlchemy 2, Alembic.
- docs, docker-compose.yml, .env.example, README.md, AGENTS.md.

Browser: MediaPipe Tasks Vision (HandLandmarker), MediaDevices getUserMedia, Canvas API, Web Worker, perfect-freehand for stroke outlines, React Flow (@xyflow/react) for diagrams, KaTeX, PDF.js for the slide viewer, IndexedDB for guest data. A direct webcam stream is enough; do not add WebRTC peer connections.

Backend: TrOCR (handwritten variant) for text lines; Pix2Text-MFR through ONNX Runtime for maths (evaluate TexTeller as an optional higher-accuracy alternative); SymPy; Pillow, NumPy and opencv-python-headless for preprocessing only. Verify model licences, sizes and CPU latency on my machine before committing to them, and record the findings in docs/models.md.

Communication: REST over /api/v1. Do not add WebSockets unless a measured need appears.

Boundaries: hand tracking, gestures and drawing must work with the backend switched off. Recognition services sit behind interfaces so a model can be replaced without changing API contracts.

## 4. COMPUTER VISION SPECIFICATION (HIGHEST PRIORITY)

Build this as a framework-independent TypeScript module with this pipeline:
camera > landmark detection > coordinate mapping > filtering > features > gesture state machine > interaction events.

The UI subscribes to events. Per-frame data must not cause React re-renders; use refs, the canvas and requestAnimationFrame.

Camera:
- Request permission only after a user action. Default 640x480 or 1280x720, user-selectable device.
- Handle: permission denied, no camera, camera busy, unsupported browser, insecure context (HTTPS or localhost required), device unplugged, model or WASM load failure. Each gets a plain explanation and a retry or recovery step.
- Stop all tracks on leaving the page. Pause inference when the tab is hidden.

Detection:
- HandLandmarker in VIDEO mode with monotonically increasing timestamps, one hand by default, 21 landmarks.
- Run inference in a Web Worker, sending only the latest frame and dropping frames while busy. Verify worker compatibility with the installed package version; if unreliable, use a throttled main-thread path and document why.
- Try GPU delegate, fall back to CPU. Serve the WASM and model files from our own origin, with versions matching the npm package.

Key landmarks: 0 wrist, 4 thumb tip, 8 index tip, 9 middle-finger base, plus the joints needed for finger state.

Coordinate mapping:
- One pure, unit-tested function from normalised camera space to canvas space.
- Account for mirroring (apply exactly once), object-fit cropping, differing aspect ratios, devicePixelRatio and resize.
- Map an adjustable inner "active region" of the camera frame to the whole canvas so corners are reachable without the hand leaving view.

Smoothing:
- Apply a One Euro filter to the cursor point, with sensitivity presets (responsive, balanced, stable).
- Interpolate strokes with quadratic or Catmull-Rom curves, and drop points closer than a minimum distance.
- Reject single-frame jumps that are physically implausible.

Pinch:
- ratio = distance(4, 8) / distance(0, 9), computed in aspect-corrected coordinates.
- Hysteresis: starting values pinch ON below 0.30, OFF above 0.45. Require a few consecutive frames before changing state.
- These are starting values. Provide a short calibration flow that sets them per user.

Finger state and gestures:
- Decide extended or curled from joint angles, not only y-coordinates, so rotated hands work.
- Rule-based classifier first: point, pinch, open palm, fist, two fingers. Do not train a custom model unless rules measurably fail.
- State machine: NO_HAND, HOVER, PINCH_PENDING, DRAWING, COMMAND_HOLD, COOLDOWN.
- Discrete commands need a hold time with a visible progress ring, followed by a cooldown. No discrete command may fire while drawing.

Hand loss: tolerate a short gap (about 150 ms) without breaking the stroke. Beyond that, finish the stroke safely, never connect it to the reappearance point, and require a fresh pinch.

Air writing behaviour: enable camera; hand detected; index tip becomes the cursor; thumb-index pinch starts a stroke; movement extends it; release ends it. While pinching, the index tip moves slightly toward the thumb, so test whether the cursor should follow the index tip or a stabilised point, and prevent a visible hook at the start and end of strokes.

Debug panel (toggle): FPS, inference time, handedness, confidence, pinch ratio, current state and landmark overlay. All values must be live.

Performance targets on a typical laptop: at least 24 tracking updates per second, drawing at display refresh, and fingertip-to-ink delay that feels immediate (aim under 100 ms). Measure and report; do not assert.

## 5. DRAWING ENGINE

- Store strokes as vector data: id, points with timestamps, colour, width, tool, in canvas-independent coordinates.
- Separate layers for video, committed ink, active stroke and cursor.
- Brush colours and thickness, stroke eraser and partial eraser, undo/redo through a command stack, clear with confirmation and undo.
- Export PNG (transparent or background), SVG and JSON. Reload JSON losslessly.
- Autosave a draft locally so a refresh does not lose work.
- Mouse, touch and pen input feed the same engine, so the product is fully usable without a camera.

## 6. AI AND PROCESSING

Handwriting (Intelligence):
- Render only the strokes as clean dark ink on white, cropped and padded. Never send the webcam image.
- TrOCR reads single lines, so segment lines from stroke geometry first, recognise each, then join. Let the user draw a selection box to recognise part of a canvas.
- Show the input image beside editable output. Do not invent confidence scores.
- Save both raw model output and the user's corrected version.

Correction, enhancement, summarisation:
- Define a provider interface with one LLM implementation, configured through LLM_PROVIDER, LLM_MODEL and LLM_API_KEY, kept server-side. Start with the Gemini API; confirm current model names and limits from official docs.
- Tell the user before text is sent to a third party. Show a before/after view; never overwrite the original silently.
- Without a key: offer basic local spelling correction, and show enhancement and summarisation as unavailable with setup instructions.

Maths:
- Flow: strokes > image > LaTeX > user confirms or edits with live KaTeX preview > parse > solve.
- Also allow typing LaTeX or plain expressions.
- SymPy is the only source of mathematical answers; an LLM must never compute them.
- Security: never pass user input to eval, sympify or an unrestricted parser. Use a validated LaTeX parser or an allow-listed grammar, limit length and exponent size, and run solving in a separate process with a hard timeout and memory limit.
- Supported in version 1: arithmetic, simplify, expand, factor, linear and quadratic equations, systems of two or three linear equations, and graphs of y = f(x).
- SymPy does not produce teaching steps. Write a rule-based step generator for the supported classes, and verify each final answer by substitution. For anything else, show the result and state that steps are not available.
- Graphs: backend returns sampled points with gaps at discontinuities; frontend draws axes, zoom and pan in SVG.

Evaluation: build a script and a small dataset of my own air-written samples (at least 50 text lines and 50 expressions). Report character error rate and exact expression match rate in docs/evaluation.md. Report whatever the real numbers are.

## 7. DIAGRAMS

- Node types: process, decision, start/end, rectangle, ellipse, text. Connectors with labels attached to node handles.
- Templates for flowchart, mind map and tree, with auto-layout (dagre or elkjs).
- Sketch conversion: recognise line, arrow, rectangle, ellipse, triangle and diamond using geometry (closure, simplification, corner count, fit error). No ML model required.
- Attach arrow ends to the nearest node within a threshold. Show a preview of the conversion; the user accepts or rejects, and the original sketch is kept. Ambiguous strokes stay as ink.
- Create, move, resize, rename, connect, delete, undo/redo, by mouse and by hand pointer. Text labels by keyboard or handwriting recognition.
- Export PNG, SVG and JSON.

## 8. GESTURE CONTROL

- Works inside AirWrite only. Say this clearly in the UI.
- Default mappings by context, to avoid conflicts:
  - Studio: pinch = write; open palm held = pause or resume tracking input.
  - Navigation: point = cursor; pinch = select; two fingers moving vertically = scroll.
  - Slides (PDF upload in PDF.js): swipe left or right = next or previous; fist held = exit.
- Gesture-operable buttons have large targets. Destructive actions require a second confirmation.
- Control Center: live preview, gesture tester showing what is detected, remapping with conflict prevention, sensitivity, hold time, cooldown, handedness, reset to defaults, and an always-available keyboard shortcut to disable gestures.

## 9. PAGES AND NAVIGATION

- / Landing: tagline, a clear primary action "Open Studio", how it works in three steps, modules, privacy statement, limits. Any demo visual must be genuine or clearly an illustration.
- /app Dashboard: continue last session, new session actions, recent items, camera readiness check. Counts come from stored data.
- /app/studio: large canvas as the focus, slim vertical tool rail, small draggable camera preview, status line for tracking state, actions to send a selection to Intelligence, Math or Diagrams.
- /app/recognize: source ink, editable text, correction, enhancement, summary, history.
- /app/math: input canvas, LaTeX editor, result, steps, graph.
- /app/diagrams: canvas, shape palette, properties panel, export.
- /app/control: gesture tester, mappings, calibration, slide mode.
- /app/history: search, filter by type and date, open, rename, duplicate, delete, export.
- /app/settings: camera, tracking, appearance of ink, gestures, AI provider status, data export and deletion, account.
- /login and /register: optional.
Also a 404 page and a first-run onboarding for camera and gestures.

Navigation: compact left sidebar on desktop, collapsing in studios; bottom or drawer navigation on small screens. Moving a selection between modules carries the content with it. Warn about unsaved work.

## 10. DESIGN SYSTEM

Tokens: background #F7F7F2, text #202522, primary #244B3B, secondary #A7B9A5, highlight #C3C99B, cards #FFFFFF, borders #E8E9E2, secondary text #777D76. Error #9A3B2E.
Accessibility: #777D76 on #F7F7F2 is below WCAG AA for small text, so use #666C65 for small secondary text. Never use #A7B9A5 or #C3C99B as text on light backgrounds.

Direction: calm, editorial, precise, like a well-made drafting tool. Suggested type: Newsreader for large headings, Instrument Sans for interface, a monospace for technical readouts; self-host them.

Use a 4/8 px spacing scale, restrained radii, thin borders, very little shadow, clear hierarchy, and layouts suited to each task instead of repeated card grids. Micro-interactions last about 150-200 ms and communicate state. Respect prefers-reduced-motion.

Forbidden: blue, purple, violet, indigo, cyan (including default focus rings, links, React Flow handles and MediaPipe overlay colours), neon, gradients in those hues, heavy glassmorphism, generic AI-dashboard styling, decorative animation.

Requirements: full keyboard access, visible focus in the primary colour, labels on icon buttons, status never shown by colour alone. Responsive down to 360 px; on small screens prioritise the canvas and touch input.

## 11. DATA, AUTH AND API

- Guest mode works fully, storing work in IndexedDB. Accounts are optional and enable server persistence, with an option to import guest work.
- Use one repository interface with two implementations (local and API), so earlier phases save real data before the database exists.
- PostgreSQL tables: users, auth_sessions, work_sessions, documents (type: writing, diagram, math; JSONB content; thumbnail; timestamps), recognition_results, math_solutions, user_settings.
- Auth: email and password, Argon2 hashing, HttpOnly Secure SameSite cookies, CSRF protection, rate limiting. Every query is scoped to the owner.
- Endpoints: health and model status; auth; documents CRUD with search and pagination; recognize/text; recognize/math; text/enhance; math/solve; math/graph; settings.
- Validate type, size and dimensions of uploads. Consistent error shape. Strict CORS. No secrets in the frontend.
- Load models once at startup or on first use, report readiness, and run inference without blocking the event loop.

## 12. DEVELOPMENT PHASES

Deliver each phase fully. Order matters: the air-writing MVP (Phases 1-4) comes before any AI feature.

PHASE 1: Foundation and design system
Deliver: monorepo, tooling, web and API skeletons, health endpoint, env validation, tokens, base components.
Accept: both apps start from documented commands; web shows real API health, including the offline state; no forbidden colours.
Test: lint, type check, one Vitest and one pytest test, production build.

PHASE 2: Landing, dashboard, navigation
Deliver: landing page, app shell, routing, dashboard with honest empty states. Render navigation only for pages that work, adding entries as phases finish.
Accept: every visible control works; usable at 360, 768 and 1440 px; keyboard navigable.
Test: route and component tests, accessibility check, browser screenshots.

PHASE 3: Webcam and hand tracking
Deliver: camera lifecycle, worker, landmark overlay, mapping, filtering, debug panel, all error states.
Accept: overlay follows my real hand, mirrored correctly; index tip cursor reaches all four corners; denial and unplugging recover cleanly; camera light turns off on leaving.
Test: unit tests for mapping and filters; my manual checklist in bright light, dim light and cluttered background.

PHASE 4: Air writing and drawing engine (MVP)
Deliver: pinch state machine, calibration, stroke engine, tools, undo/redo, export, autosave, mouse and touch fallback.
Accept: I can air-write "AIRWRITE" legibly; no strokes without a pinch; no stray line after hand loss; undo/redo and export are correct.
Test: state-machine tests with landmark fixtures including jitter and dropouts; manual test of 20 pinch attempts, recording false starts and misses.

PHASE 5: Gesture control
Deliver: classifier, dwell and cooldown, contextual mappings, Control Center, slide mode.
Accept: drawing never triggers a command; each gesture can be tested and remapped; settings change behaviour immediately.
Test: classifier and conflict tests; a manual confusion table for each gesture.

PHASE 6: Handwriting recognition
Deliver: preprocessing, line segmentation, TrOCR service, recognition studio, correction, enhancement, summary, history.
Accept: output comes from the real model for my ink; editable and saved; missing model or key is reported honestly.
Test: API tests for valid, blank, oversized and malformed input; integration test with the real model; measured error rate.

PHASE 7: Math Studio
Deliver: maths recognition, LaTeX confirmation, safe solver, steps, graphs, saving.
Accept: 2x+3=11 gives x=4 with correct steps; x^2-5x+6=0 gives 2 and 3; y=x^2-4 graphs correctly; unsupported input is explained.
Test: solver tests including no solution, infinite solutions, complex roots, division by zero, hostile input and timeouts; measured recognition accuracy.

PHASE 8: Diagram Studio
Deliver: editor, templates, auto-layout, shape recognition, sketch conversion, export.
Accept: a sketched three-step flowchart converts into editable connected nodes after preview; reload preserves it.
Test: geometry tests per shape, including rough and ambiguous input; export round trip.

PHASE 9: Database, history, settings
Deliver: PostgreSQL, migrations, auth, API repository, guest import, history, search, settings, data deletion.
Accept: work survives restart and sign-in elsewhere; users cannot access each other's data; search and export work.
Test: migration up and down, auth and authorisation tests, end-to-end save and reopen.

PHASE 10: Testing, optimisation, deployment
Deliver: Playwright suite, performance and accessibility pass, Docker, CI, deployment, documentation.
Accept: clean clone runs from the README; CI passes; deployed site uses the camera over HTTPS and reaches the API.
Test: full regression, Chrome, Edge, Firefox and Safari manual matrix, cold-start and model memory measurements.

Testing note: you cannot move a real hand in front of my webcam. Use unit tests and a browser fake camera only for plumbing and permission flows, and give me a short numbered manual checklist for everything involving real hands.

## 13. DEPLOYMENT AND DOCUMENTATION

- Local: docker-compose for PostgreSQL; exact install, migrate and run commands; script or documented step to download models.
- .env.example for both apps, each variable explained, including DATABASE_URL, SESSION_SECRET, ALLOWED_ORIGINS, MODEL_CACHE_DIR, LLM_PROVIDER, LLM_MODEL, LLM_API_KEY.
- Frontend: static host such as Vercel, with SPA fallback and /api proxied to the backend so cookies stay same-origin.
- Backend: Docker container on a host with enough memory for the models. Measure memory first, then compare current hosting limits and costs and let me choose. Do not assume a free tier will be enough.
- Database: managed PostgreSQL, TLS, migrations on release, backups noted.
- Production: structured logs without personal content, global error handling, error boundaries, request timeouts, rate limits, security headers, health and readiness checks.
- README: overview, real screenshots, architecture diagram, vision pipeline explanation, setup, environment variables, tests, measured performance and accuracy, privacy, limitations, troubleshooting, licences and model credits.
- GitHub: .gitignore, LICENSE (ask me which), CI workflow, clean commit history.

## 14. DEFINITION OF DONE

A feature is done only when it works end to end with real input, handles its failure cases, persists where expected, passes tests and build, is accessible, and is documented. Anything unfinished is listed openly in docs/status.md.
