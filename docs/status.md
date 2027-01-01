# AirWrite Status

Honest record of implemented, verified, and pending work. Updated at the end of each phase.

## Current Phase
- **Phase 1 — Foundation and design system**: Implemented and verified by agent; awaiting user manual verification and approval before Phase 2.

## Completed & Pending by Phase
| Phase | Status | Notes |
| :--- | :--- | :--- |
| 0. Bootstrap & Plan | Done | `docs/SPEC.md` and `AGENTS.md` created; environment inspected. |
| 1. Foundation & design system | Ready for review | npm workspaces, FastAPI `/api/v1/health`, Pydantic env validation, self-hosted variable fonts (Newsreader, Instrument Sans, JetBrains Mono), strict palette tokens, base UI components, lint/typecheck/tests/build green. |
| 2. Landing, dashboard, navigation | Not started | Awaiting Phase 1 approval. |
| 3. Webcam & hand tracking | Not started | |
| 4. Air writing & drawing engine | Not started | |
| 5. Gesture control | Not started | |
| 6. Handwriting recognition | Not started | |
| 7. Math Studio | Not started | |
| 8. Diagram Studio | Not started | |
| 9. Database, history, settings | Not started | |
| 10. Testing, optimisation, deployment | Not started | |

## Known Notes & Deferred Items
- **Database (PostgreSQL)**: Not configured in Phase 1; `/api/v1/health` honestly reports `"database": "not_configured"`.
- **AI models & LLM provider**: Not loaded in Phase 1; `/api/v1/health` honestly reports `"not_loaded"`.
- **npm dev dependency advisories**: `npm audit --omit=dev` reports **0** production vulnerabilities. Full `npm audit` reports 5 dev-only advisories (`@vitest/mocker`, `tinypool`, `parse5`, `jsdom`) resolved only by breaking major bumps (`vitest@5.1.2`, `jsdom@31.3.0`). Left pinned for user decision.
- **Starlette pytest deprecation warning**: `fastapi.testclient` logs a deprecation warning about `httpx` vs `httpx2` during pytest; all 4 tests pass.
- **LICENSE**: Not created yet; awaiting user's license choice.
- **Docker CLI check**: Docker Desktop app is installed; user should verify CLI availability before Phase 9.
