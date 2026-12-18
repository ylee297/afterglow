# Afterglow

*Light a candle. Leave a star. Build a universe.*

Afterglow is a quiet, anonymous place to leave a feeling as a candle floating on a lake at night. Other people can find it, read it and add light. A candle burns for 24 hours; every person who adds light gives it one more hour, up to seven days. There are no follower counts, rankings or feeds.

**Status: Milestone 1, a frontend-only visual prototype with mock data.** There is no backend yet: the stories are made up and nothing you do is saved.

## Stack

- React, TypeScript, Vite, plain CSS
- PixiJS v8 for the lake (a framework-free engine in `frontend/src/engine/`)
- Vitest for unit tests
- Fonts: Newsreader and Noto Serif KR (variable, OFL-1.1), self-hosted
- Planned for later milestones: FastAPI, PostgreSQL, SQLAlchemy, Alembic, Docker Compose, Caddy (see `docs/ROADMAP.md`)

## Local development

Needs Node.js (developed on v26) and npm.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | development server |
| `npm test` | unit tests (Vitest, run once) |
| `npm run typecheck` | TypeScript check (Vite itself does not type-check) |
| `npm run lint` | oxlint |
| `npm run build` | type-check and production build into `frontend/dist` |
| `npm run preview` | serve the production build |

### Query parameters

Work in dev and production builds.

| Parameter | Effect |
|---|---|
| `?count=N` | number of mock candles, 1 to 2000 (default 100) |
| `?perf=1` | show the performance overlay and log `[perf]` lines to the console |
| `?sim=0` | turn off the mock "other people" |
| `?tier=low\|medium\|high` | force a quality tier |
| `?auto=0` | do not let the app lower the quality tier by itself |
| `?cam=x,y,zoom` | place the camera (world units; the lake is 4000 by 2400), for repeatable views |
| `?engine=3d` | use the Three.js engine (work in progress, see `docs/VISUAL-3D.md`); default is PixiJS |

Dev server only: `?hide=sky,water,shore,fog` hides layers, and `window.__engine` is exposed for scripted checks.

To try it on a phone, run `npm run dev -- --host` and open the printed network address on the same Wi-Fi.

## Environment variables

None yet. They arrive with the backend (M2).

## Database migrations

Not applicable yet (no database). Alembic arrives in M2.

## Testing

`npm test` runs the unit tests: lifetime curve, camera, flame, tier governor, i18n and the 280-character rule, mock data, the presence simulator, gestures and hit testing, colour contrast. Rendering, input and accessibility were checked in a real browser by scripts that are not in the repository. See `docs/DECISIONS.md` D4 and `docs/PERF-M1.md`.

## Deployment

Not implemented. The plan is Docker Compose with Caddy (HTTPS, static files, reverse proxy) on a single EC2 instance, with off-host database backups. Nothing is deployed and no cloud cost has been incurred.

## Documentation

- `docs/VISUAL.md`: visual direction and as-built notes
- `docs/DECISIONS.md`: decision log
- `docs/ROADMAP.md`: status, checklist, next steps
- `docs/PERF-M1.md`: measured rendering performance and its limits
- `CLAUDE.md`: instructions for Claude Code sessions
