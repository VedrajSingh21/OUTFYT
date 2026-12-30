<div align="center">
  <img src="public/favicon.svg" alt="OUTFYT logo" width="76" />
  <h1>OUTFYT</h1>
  <p><strong>Your wardrobe, reimagined.</strong></p>
  <p>A free, open-source, local-first fashion styling workspace that helps you make better outfit decisions from the clothes you own.</p>
  <p><a href="LICENSE">MIT license</a> · <a href="https://github.com/VedrajSingh21/OUTFYT/actions/workflows/ci.yml">CI</a> · <a href="CONTRIBUTING.md">Contribute</a> · <a href="SECURITY.md">Security</a></p>
</div>

## What OUTFYT does

OUTFYT brings wardrobe organization, outfit recommendations, conversational styling, saved collections, and a private camera mirror into one local workspace. It is free to run with no account, subscription, or external API key. The default styling engine uses deterministic wardrobe rules rather than a cloud model.

> **Release scope:** supported single-user local installation, built frontend + loopback API. Not an internet-facing service or a multi-tenant production backend. Use synthetic data while exploring; real authentication, encryption-at-rest and cloud deployment are not included.

## Screenshots & walkthrough

Actual production-build interface, captured on a clean local instance with synthetic wardrobe data. No fabricated product mockups or private photos.

<div align="center"><img src="docs/images/walkthrough.gif" width="840" alt="Silent OUTFYT walkthrough: landing, wardrobe, dashboard, studio, saved looks, stylist and history" /></div>

| Landing | Your Wardrobe |
|---|---|
| ![OUTFYT landing](docs/images/landing.jpg) | ![Wardrobe inventory with synthetic clothes](docs/images/wardrobe.jpg) |
| **Outfit Studio** | **Chat Stylist** |
| ![Outfit generation with actual wardrobe](docs/images/outfit-studio.jpg) | ![Chat stylist with local rules](docs/images/stylist.jpg) |
| **Saved Looks** | **History** |
| ![Saved looks grouped by collection](docs/images/saved-looks.jpg) | ![Searchable style history](docs/images/history.jpg) |

## Implemented features

| Feature | What works in the local release |
|---|---|
| Landing and six-step onboarding | Optional city, occasions, mood, preferred styles, color palette and initial wardrobe text. Skip sensitive personal details; no selfie analysis. |
| Wardrobe inventory | Preview keyword categories, manually correct/confirm, add small on-device clothing thumbnails, edit, favorite, archive, search, filter, mark recently used when saving and delete. Exact duplicate merging keeps compatible metadata. |
| Outfit Studio | Generate distinct combinations from active wardrobe tops + bottoms or dresses, with optional shoes/layers/accessories. Exclude blocked colors and archived garments; account for occasion, mood, style, simple notes and weather context. Compare, generate variations and save. Empty wardrobes receive explicitly labeled illustrations; incomplete wardrobes receive a prompt to add items. Scores are heuristics, not calibrated confidence or guaranteed fashion outcomes. |
| Chat Stylist | Local conversational patterns for occasion requests and common refinements (formal, casual, layers, streetwear, neutral/darker/accent palettes, etc.). Generate actual garment combinations and revisit saved conversation sessions. Optional Gemini text guidance can be enabled by the operator; it does not generate the wardrobe itself. |
| History and saved looks | Search/filter dated sessions and save looks validated against real generated results. Create collections, move saved looks, and remove them. |
| Local profile and style memory | Durable profile preferences and wardrobe statistics. Recent recommendation overlap can trigger a repeat hint; this is not a claim to know which garments were actually worn. |
| Live Mirror | Camera preview activated only by the explicit button. No microphone, recording, camera streaming, facial analysis, or real-time AI feedback. |
| Privacy and persistence | Local JSON state, atomic writes and exclusive writer lock; confirmed reset in Settings. External integrations off by default; local data is **not encrypted**. |

## Quick start (built application)

Requires [Node.js](https://nodejs.org/) 22+ and npm. No provider account or cloud database is needed.

```bash
git clone https://github.com/VedrajSingh21/OUTFYT.git
cd OUTFYT
npm ci --ignore-scripts
npm run build
npm start
```

Open **http://127.0.0.1:3001**. Both compiled frontend and API are served by the same local process. Refreshing a dashboard route works, `/api/health` reports readiness, and `Ctrl+C` stops the application. No public bind address is supported. Do not use a reverse proxy or tunnel. Any older hosted static preview linked from GitHub is not the supported v1.0 local application; it cannot establish that the current loopback API or local persistence works.

### Development

```bash
npm run dev:all  # Vite at 127.0.0.1:5173, API at 127.0.0.1:3001
npm run typecheck
npm test
npm run build
npm run test:production
```

Additional screenshot reproduction (Linux renderer): install Python Playwright + Pillow and Chromium, then `python scripts/capture-demo.py` after building. Set `CHROMIUM_PATH` if using a system/headless Chromium binary. The capture script starts its own isolated state file, blocks external browser requests, checks the actual browser flows, and writes the README artwork.

## Architecture

```text
 Browser: React + TypeScript + Vite (local assets / system fonts)
                   | same-origin JSON /api/*
 Node.js / Express bound to 127.0.0.1
   |-- Host / Origin / cross-site guard + security headers
   |-- profile / wardrobe / studio / chat / history / saved API
   |-- deterministic category parser + recommendation rules
   |-- atomic local JSON state and reset
   `-- optional server-only Gemini text and OpenWeatherMap adapters (off)
```

### Local data and recovery

By default the application writes `.outfyt-data/state.json`, ignored by Git, using restrictive file permissions on platforms that support them. Set `OUTFYT_DATA_FILE` to a different local file if you need separate synthetic workspaces. Exactly one running process may write a state file; a lock prevents simultaneous writers. Stop the server before creating an ordinary local backup. Settings → Delete all local data removes wardrobe, profile, chat, history and saved records after explicit confirmation. Compound onboarding, saved-look updates, chat and duplicate-merge changes are committed together; a storage-limit or write error rolls back the whole mutation. In-flight asynchronous writes are rejected if the workspace is reset before they finish (HTTP 409); API responses use `Cache-Control: no-store`. If a crash leaves a `.lock` file, first verify that the old server process is no longer running; only then remove that stale lock and restart. If the state file is corrupt, back it up separately and recover deliberately instead of overwriting it. Current state capacity is 24 MiB and the wardrobe limit is 150 items; files are not encrypted. Do not store real customer data or sensitive images.

### Optional integrations (operator opt-in)

Copy `.env.example` to `.env` only if needed. The normal free local workflow makes no external provider calls. The optional server-side Gemini text adapter uses `OUTFYT_ENABLE_GEMINI=true`, `GEMINI_API_KEY`, and `GEMINI_MODEL`; it sends the chat request text to the chosen provider, not wardrobe images or the stored profile. Optional OpenWeatherMap uses `OUTFYT_ENABLE_WEATHER=true` and `WEATHER_API_KEY` to obtain live weather from a city/location. Otherwise conditions are labeled samples. Verify your own provider quotas, model names and terms before enabling either; they can incur charges and live integrations are not exercised by CI. Never use `VITE_*` for private secrets.

## API surface

| Method | Paths |
|---|---|
| GET | `/api/health`, `/api/user/profile`, `/api/wardrobe`, `/api/outfits/memory`, `/api/chat/sessions`, `/api/chat/sessions/:id`, `/api/history`, `/api/saved`, `/api/weather?city=...` |
| POST | `/api/user/onboarding`, `/api/user/reset` (requires exact confirmation), `/api/wardrobe/preview`, `/api/wardrobe/confirm`, `/api/wardrobe/text`, `/api/wardrobe/merge-duplicates`, `/api/outfits/generate`, `/api/outfits/save`, `/api/chat/message`, `/api/saved/collections` |
| PATCH | `/api/user/profile`, `/api/wardrobe/:id`, `/api/saved/:id` |
| DELETE | `/api/wardrobe/:id`, `/api/saved/:id` |

The local demo has one local identity and no authentication; caller-provided owner IDs are not accepted as identity. Server-side validation protects malformed inputs and the local state boundary. It is intentionally not a public account API.

## Verification & contributing

CI installs locked dependencies, rejects tracked secret/output/state files, runs TypeScript checks and endpoint/security regressions, checks high-severity dependency advisories, builds the frontend with a fake legacy credential marker, verifies it does not appear in generated assets, and smoke-tests the built application. Build output includes generated dependency notices. The final locked dependency tree reported zero known npm audit advisories at release verification. Local testing also exercises actual browser navigation and data flows using synthetic data, no camera permission and no external network requests.

Read [CONTRIBUTING.md](CONTRIBUTING.md) for development workflow, [SECURITY.md](SECURITY.md) for responsible reporting and the previous credential incident, and [ATTRIBUTIONS.md](ATTRIBUTIONS.md) / [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for retained third-party terms. Earlier public commits contained credentials; current-source removal does not revoke them or remove history, caches, forks or old deployments. Provider-side revocation remains necessary. The included SQL is a fail-closed reference for a new isolated database only, not a live migration or production authorization policy.

## Roadmap (not part of this release)

- Secure internet-facing multi-user authentication, isolated authorization, durable encrypted production data handling and audited deployment.
- Consent-based selfie/color analysis, automated clothing recognition and secure real-time multimodal AI mirror integrations.
- Better full-wardrobe scoring, explicitly recorded worn outfits, accessibility/visual refinements, and broader cross-platform coverage.

## License

Original OUTFYT code and documentation are licensed under [MIT](LICENSE). Dependencies and any third-party materials retain their upstream terms. See the attribution and license notices above. Built output and local data are intentionally not committed.
