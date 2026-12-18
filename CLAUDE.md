# Afterglow

"Light a candle. Leave a star. Build a universe." A quiet, anonymous, shared place to leave a feeling as a candle on a lake at night. Others find it and add light; it burns down; supported candles last longer. No followers, no rankings, no engagement mechanics. It must feel meaningful with very few people.

## Current phase

Phase 1 (Candle) only. **Milestone 1 (frontend visual prototype with mock data) is implemented.** Next is M2 (backend) after the open product decisions in `docs/ROADMAP.md` are settled. Do not build later phases (stars, constellations, nebulae, galaxy) unless told to.

## Working with the owner

- Talk to the owner in **Korean**. Write source code, comments and documentation in **English**. Keep standard technical terms in English.
- Be direct, challenge assumptions, explain trade-offs, separate verified facts from assumptions.
- Discuss before: new infrastructure, significant dependencies, product decisions, architecture changes. Do not ask about minor details.
- Never claim a performance result that was not measured. Say what was and was not tested.
- Do not deploy anything or incur cloud cost without explicit approval.

## Architecture principles

- Prefer the simplest thing that meets the current requirement (YAGNI, KISS). Every technology must solve an existing, evidenced problem. Before proposing a new dependency or component say: the problem, the evidence, why the current setup cannot solve it, alternatives, trade-offs, operational cost, and the measurable condition that would justify it.
- **Do not introduce** without a demonstrated need and a discussion: Next.js, Redux, Zustand, TanStack Query, GSAP, Framer Motion, Redis, Kafka, RabbitMQ, SQS, Celery, Kubernetes, microservices, GraphQL, WebSocket, PostGIS, sharding, event sourcing, CQRS, distributed locks, Terraform, a CDN, background worker infrastructure, an i18n or CSS framework, a router.
- No speculative abstractions (repositories, factories, DI layers). Modular monolith organised by feature.
- Rendering engine (`frontend/src/engine/`) never imports React and React never updates per frame. The engine is driven through its public methods and `EngineEvents`.
- Backend (M2+): FastAPI, SQLAlchemy, Alembic, Pydantic, uv, PostgreSQL as the source of truth, REST plus SSE with an in-memory event manager in a single process. Database guarantees (constraints, transactions, atomic updates) for business rules. Publish events only after commit. See `docs/DECISIONS.md` D10.

## Product rules (configurable; defaults live in `frontend/src/engine/tokens.ts`)

A candle lasts 24 h; each unique support adds 1 h; maximum 7 days from creation; one support per guest per candle; no self-support; expired candles take no support. Stories are at most 280 user-perceived characters (grapheme clusters), counted the same way on client and server. The backend, not the client, decides expiry. Never publish a story publicly without explicit consent; "keep as a private star" is not consent to publish. Do not put story text in logs.

## Commands (run in `frontend/`)

| | |
|---|---|
| `npm run dev` | dev server (port 5173 by default) |
| `npm test` | Vitest, run once |
| `npm run typecheck` | `tsc --noEmit` (Vite does not type-check) |
| `npm run build` | type-check and production build |
| `npm run lint` | oxlint |

Query parameters (dev and production builds): `?count=N` (1 to 2000 mock candles), `?perf=1` (overlay and `[perf]` console lines), `?sim=0` (no mock other people), `?tier=low|medium|high`, `?auto=0` (no automatic tier drop), `?cam=x,y,zoom`. Dev only: `?hide=sky,water,shore,fog`, and `window.__engine`.

## Conventions

- TypeScript strict, `erasableSyntaxOnly` (no enums, no constructor parameter properties). Plain CSS in `src/styles/global.css`; colour variables there must match `tokens.ts` (a test enforces it).
- All visual and product constants live in `src/engine/tokens.ts`. All user-facing text goes through `t()` in `src/i18n`; add every key to both `en.ts` and `ko.ts`.
- Before writing PixiJS code, read the matching files in `.agents/skills/pixijs/references/` (the installed skill requires it). Blend modes do not inherit across the render-group boundary; set them on layer containers or sprites.
- Tests sit next to the module they test. Test-first for logic. Run `npm test`, `npm run typecheck` and `npm run build` before calling work done.

## Testing expectations

Meaningful tests for business logic; real PostgreSQL for concurrency-sensitive behaviour (M3+); no extra testing frameworks without discussion. Rendering and input were verified in a real headless Chrome driven over the DevTools Protocol (flags that work on macOS: `--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader` for screenshots; plain `--headless=new` for real-time frame timing). Those scripts are not in the repo.

## 3D direction

A move from PixiJS to vanilla Three.js is agreed in principle; requirements are in `docs/VISUAL-3D.md`. Until stage 1 of that document starts, do not add `three`. Before writing Three.js code, read the matching `threejs-*` skill.

## Installed skills (project scope, `.agents/skills/`)

`pixijs` (official PixiJS v8 reference), `threejs-*` (fundamentals, shaders, geometry, materials, lighting, textures, interaction, performance; community skills from cloudai-x/threejs-skills, MIT, three r186. Treat as reference only: our engine rules win, ignore the R3F, CDN import-map and WebGPU/TSL parts), `fastapi` (official; **do not follow** its `app.frontend()` and FastAPI Cloud advice, we serve static files with Caddy on EC2), `accessibility` (WCAG 2.2), `better-typography`.

## Where to read more

`docs/VISUAL.md` visual direction and as-built notes · `docs/DECISIONS.md` decision log · `docs/ROADMAP.md` status and next steps · `docs/PERF-M1.md` measurements · `docs/superpowers/plans/` implementation plans · `README.md` setup.
