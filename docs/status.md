# AirWrite Status

Honest record of implemented, verified, and pending work. Updated at the end of each phase.

## Current Phase
- **Phase 2 — Landing page, dashboard, navigation (+ visual excellence pass)**: Complete and verified (automated + live browser across `360px`–`1440px`); awaiting user approval before committing and planning Phase 3.

## Completed & Pending by Phase
| Phase | Status | Notes |
| :--- | :--- | :--- |
| 0. Bootstrap & Plan | Done | `docs/SPEC.md` and `AGENTS.md` created; environment inspected. |
| 1. Foundation & design system | Done (committed `f7eda33`) | npm workspaces, FastAPI `/api/v1/health`, Pydantic env validation, self-hosted variable fonts, strict palette tokens, base UI components, desktop & iPhone manual checks passed. |
| 2. Landing, dashboard, navigation + final visual excellence pass | Ready for review | Unchanged design/layout/palette elevated with: masked staggered 3-line kinetic hero headline (`aw-line-mask`), subtle ambient hero drift, milled dark `studio.canvas` chrome highlight, independent tool-rail parallax depth, synchronized `i`-dot pop (`aw-idot-pop`), desktop-only subtle magnetic primary hero CTA (`useMagnetic`), gliding header link underlines (`aw-nav-link`), subtle `BrandMark` hover scale, animated `Math` parabola & staggered `Diagrams` mini previews on `/app`, consistent `rounded-full` pill buttons on `/app/nonexistent`, staggered `rounded-2xl` diagnostic cards on `/app/settings`, and full `prefers-reduced-motion` safety. Verified with ESLint, strict TS, 12 Vitest tests, production build, and live browser across `360px`–`1440px`. |
| 3. Webcam & hand tracking | Not started | Awaiting Phase 2 approval. |
| 4. Air writing & drawing engine | Not started | |
| 5. Gesture control | Not started | |
| 6. Handwriting recognition | Not started | |
| 7. Math Studio | Not started | |
| 8. Diagram Studio | Not started | |
| 9. Database, history, settings | Not started | |
| 10. Testing, optimisation, deployment | Not started | |

## Known Notes & Deferred Items
- **Webcam tracking**: Intentionally not implemented in Phase 2. Dashboard and Settings only perform a read-only browser capability check (`isSecureContext`, `getUserMedia` presence, `permissions.query`) without calling `getUserMedia`.
- **Database (PostgreSQL)**: Not configured yet; `/api/v1/health` honestly reports `"database": "not_configured"`.
- **AI models & LLM provider**: Not loaded yet; `/api/v1/health` honestly reports `"not_loaded"`.
- **No extra animation dependencies**: Pure CSS keyframes + `IntersectionObserver` + CSS custom-property parallax/magnetic hooks; Framer Motion was not added. Full `prefers-reduced-motion` support included.
- **StrictMode double-fetch abort in dev**: Expected aborted first `GET /api/v1/health` request followed immediately by `200 OK` with zero console errors.
- **npm dev dependency advisories**: `npm audit --omit=dev` reports **0** production vulnerabilities. Full `npm audit` reports 5 dev-only advisories (`@vitest/mocker`, `tinypool`, `parse5`, `jsdom`), fixable only via breaking major upgrades (`vitest@5.1.2`, `jsdom@31.3.0`).
- **LICENSE**: Not created yet; awaiting user's license choice.
- **Docker CLI check**: Docker Desktop app is installed; user should verify CLI availability before Phase 9.
