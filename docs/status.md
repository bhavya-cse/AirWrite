# AirWrite Status

Honest record of implemented, verified, and pending work. Updated at the end of each phase.

## Current Phase
- **Phase 2 — Landing page, dashboard, navigation (+ visual redesign, polish & dark mode)**: Complete and verified (automated + live browser across `390px`–`1440px` in both light and dark modes); awaiting user review and approval before committing and planning Phase 3.

## Completed & Pending by Phase
| Phase | Status | Notes |
| :--- | :--- | :--- |
| 0. Bootstrap & Plan | Done | `docs/SPEC.md` and `AGENTS.md` created; environment inspected. |
| 1. Foundation & design system | Done (committed `f7eda33`) | npm workspaces, FastAPI `/api/v1/health`, Pydantic env validation, self-hosted variable fonts, strict palette tokens, base UI components, desktop & iPhone manual checks passed. |
| 2. Landing, dashboard, navigation + dark mode | Ready for review | Complete visual editorial landing page (`/`), layered animated `HeroStage`, `Detect → Gesture → Create`, asymmetric workspace bento, deep-forest Gesture showcase, creative dashboard (`/app`), collapsible sidebar + mobile slide-in drawer + bottom nav, live API diagnostics (`/app/settings`), 404 page, and full **Light / Dark mode** with `Sun`/`Moon` toggle, `ThemeProvider`, `localStorage` persistence (`airwrite:theme`), pre-paint FOUC prevention script in `index.html`, semantic CSS variable tokens (`--aw-*` and `--aw-svg-*`), and smooth `prefers-reduced-motion`-aware transitions. Verified with ESLint, strict TS, 14 Vitest tests, production build, and live browser across all routes in both themes. |
| 3. Webcam & hand tracking | Not started | Awaiting Phase 2 approval. |
| 4. Air writing & drawing engine | Not started | |
| 5. Gesture control | Not started | |
| 6. Handwriting recognition | Not started | |
| 7. Math Studio | Not started | |
| 8. Diagram Studio | Not started | |
| 9. Database, history, settings | Not started | |
| 10. Testing, optimisation, deployment | Not started | |

## Dark Mode Palette Summary
- Main background: `#151A17` (light: `#F7F7F2`)
- Secondary / card surface: `#1D241F` (light: `#FFFFFF`)
- Elevated surface: `#252D27` (light: `#FFFFFF`)
- Primary text: `#F2F3EC` (light: `#202522`)
- Secondary text: `#B4BDB3` (light: `#666C65`)
- Primary accent: `#A7B9A5` with `#151A17` ink (`--aw-on-primary`) (light: `#244B3B` with `#FFFFFF`)
- Highlight: `#C3C99B` with `#151A17` / `#202522` ink (`--aw-on-highlight`)
- Borders: `#343E36` / `#465348` (light: `#E8E9E2` / `#D2D4C9`)
- Error: `#E18A7D` (light: `#9A3B2E`)
- Zero blue, purple, violet, indigo, cyan, or neon hues in either mode.

## Known Notes & Deferred Items
- **Webcam tracking**: Intentionally not implemented in Phase 2. Dashboard and Settings only perform a read-only browser capability check (`isSecureContext`, `getUserMedia` presence, `permissions.query`) without calling `getUserMedia`.
- **Database (PostgreSQL)**: Not configured yet; `/api/v1/health` honestly reports `"database": "not_configured"`.
- **AI models & LLM provider**: Not loaded yet; `/api/v1/health` honestly reports `"not_loaded"`.
- **No extra dependencies**: Pure CSS variables, React Context, Lucide `Sun`/`Moon` icons, and a tiny inline `<head>` bootstrap script.
- **StrictMode double-fetch abort in dev**: Expected aborted first `GET /api/v1/health` request followed immediately by `200 OK` with zero console errors.
- **npm dev dependency advisories**: `npm audit --omit=dev` reports **0** production vulnerabilities. Full `npm audit` reports 5 dev-only advisories (`@vitest/mocker`, `tinypool`, `parse5`, `jsdom`), fixable only via breaking major upgrades (`vitest@5.1.2`, `jsdom@31.3.0`).
- **LICENSE**: Not created yet; awaiting user's license choice.
- **Docker CLI check**: Docker Desktop app is installed; user should verify CLI availability before Phase 9.
