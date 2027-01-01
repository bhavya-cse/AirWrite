import { Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { ScrollToTop } from './components/ScrollToTop';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { ModulePreviewPage } from './pages/ModulePreviewPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />

        <Route path="/app" element={<AppShell />}>
          <Route index element={<DashboardPage />} />

          <Route
            path="studio"
            element={
              <ModulePreviewPage
                routePath="/app/studio"
                title="AirWrite Studio"
                phase="Phases 3–4"
                summary="Real-time webcam hand tracking and an offline-first vector drawing canvas with mouse, touch, and pen fallback."
                deliverables={[
                  'MediaPipe HandLandmarker running in a Web Worker with GPU/CPU fallback (Phase 3).',
                  'Camera lifecycle handling: denial, missing device, busy device, unplug recovery, and tab pause (Phase 3).',
                  'Aspect-corrected coordinate mapping, active region, One Euro filter, and live debug overlay (Phase 3).',
                  'Pinch state machine with hysteresis, calibration flow, and 150 ms hand-loss gap tolerance (Phase 4).',
                  'Vector stroke engine, brush/eraser tools, undo/redo, PNG/SVG/JSON export, and IndexedDB autosave (Phase 4).',
                ]}
                boundaryNote="Webcam frames stay inside the browser and are never transmitted or stored. Drawing will work even when the FastAPI backend is offline."
              />
            }
          />

          <Route
            path="recognize"
            element={
              <ModulePreviewPage
                routePath="/app/recognize"
                title="Intelligence"
                phase="Phase 6"
                summary="Convert cropped ink strokes into editable text using line segmentation and TrOCR, with optional server-side LLM enhancement."
                deliverables={[
                  'Render only dark-ink-on-white stroke crops—never webcam frames—with optional selection box.',
                  'Geometric line segmentation before per-line TrOCR inference behind a swappable backend interface.',
                  'Side-by-side source image and editable output without invented confidence scores.',
                  'Optional server-side LLM correction, enhancement, and summarisation with before/after consent.',
                  'Graceful fallback to basic local spelling correction when no LLM API key is configured.',
                ]}
                boundaryNote="LLM API keys stay strictly server-side, and users are notified before any text leaves AirWrite."
              />
            }
          />

          <Route
            path="math"
            element={
              <ModulePreviewPage
                routePath="/app/math"
                title="Math Studio"
                phase="Phase 7"
                summary="Recognise handwritten expressions into editable LaTeX with live KaTeX preview, then solve deterministically with SymPy."
                deliverables={[
                  'Pix2Text-MFR (ONNX Runtime) handwriting-to-LaTeX recognition plus direct typing fallback.',
                  'User confirmation step with live KaTeX rendering before any solver call.',
                  'Allow-listed grammar parser running SymPy in a sandboxed subprocess with timeout and memory limits.',
                  'Rule-based step generation with substitution verification for arithmetic, algebra, and linear systems.',
                  'Discontinuity-aware SVG graphing for y = f(x) with zoom and pan.',
                ]}
                boundaryNote="User math input is never passed to eval or sympify, and an LLM never computes mathematical answers."
              />
            }
          />

          <Route
            path="diagrams"
            element={
              <ModulePreviewPage
                routePath="/app/diagrams"
                title="Diagram Studio"
                phase="Phase 8"
                summary="Editable flowcharts, mind maps, and tree diagrams with deterministic geometric conversion from rough sketches."
                deliverables={[
                  'React Flow canvas with process, decision, start/end, rectangle, ellipse, and text nodes.',
                  'Templates and auto-layout (dagre or elkjs) for flowcharts, mind maps, and trees.',
                  'Pure geometry detector for line, arrow, rectangle, ellipse, triangle, and diamond.',
                  'Preview-first conversion that preserves original ink and leaves ambiguous strokes untouched.',
                  'Export and lossless round-trip in PNG, SVG, and JSON.',
                ]}
                boundaryNote="Shape conversion runs deterministically in TypeScript without any ML model dependency."
              />
            }
          />

          <Route
            path="control"
            element={
              <ModulePreviewPage
                routePath="/app/control"
                title="Gesture Control"
                phase="Phase 5"
                summary="In-app touchless cursor, dwell-confirmed commands, contextual mappings, calibration, and PDF.js slide navigation."
                deliverables={[
                  'Rule-based finger-angle classifier supporting rotated hands (point, pinch, open palm, fist, two fingers).',
                  'Dwell hold progress ring and cooldown timer; discrete commands never fire while drawing.',
                  'Contextual mappings for Studio, Navigation, and Slides with conflict prevention.',
                  'Live gesture tester, sensitivity sliders, handedness toggle, and instant keyboard disable shortcut.',
                  'Slide mode powered by PDF.js with swipe navigation and fist-held exit.',
                ]}
                boundaryNote="Gesture control operates inside AirWrite only—it does not control your OS cursor or other applications."
              />
            }
          />

          <Route
            path="history"
            element={
              <ModulePreviewPage
                routePath="/app/history"
                title="History"
                phase="Phase 9"
                summary="Search, filter, open, duplicate, export, and delete saved writing sessions, math sheets, and diagrams."
                deliverables={[
                  'Unified repository interface backed by IndexedDB for guests and PostgreSQL for signed-in accounts.',
                  'Optional email/password auth with Argon2 hashing, HttpOnly cookies, CSRF protection, and rate limiting.',
                  'Guest-to-account import flow with owner-scoped CRUD endpoints.',
                  'Search and filter by document type (writing, math, diagram) and date.',
                  'Full data export and account/data deletion controls.',
                ]}
                boundaryNote="PostgreSQL is intentionally not configured yet; /api/v1/health reports database: not_configured."
              />
            }
          />

          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
