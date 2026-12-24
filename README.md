# OUTFYT

A conversational fashion-stylist **local demo**, with sample outfit generation, local profile/settings, chat, saved looks, history, and a private camera mirror. React/Vite frontend and Node/Express backend; default setup requires no account or paid API.

## Run the local demo

Requires Node.js 22+ and npm. Do not expose this demo through a tunnel, reverse proxy, or public web host.

```sh
npm ci --ignore-scripts
npm run dev:all
```

Open http://127.0.0.1:5173. The API listens on `127.0.0.1:3001`. The frontend is not a stand-alone public service.

```sh
npm test
npm run build
```

Use only synthetic data. The current API deliberately has **no real authentication**: all requests represent one local demo user. The former shared Supabase connection and permissive schema have been removed from runtime. Profiles, history, saved looks and chat use an in-memory store that resets when the server restarts; the frontend also has browser-local state. No production storage or multi-user guarantees are provided. Weather and outfits are sample/default output unless explicitly configured. Wardrobe upload and real account registration are not implemented in the current demo.

## Optional server-side integrations

Copy `.env.example` to `.env` only when needed. Default settings require no secrets or external calls. To opt into the Gemini text integration, set `OUTFYT_ENABLE_GEMINI=true`, a newly issued `GEMINI_API_KEY`, and `GEMINI_MODEL` to a model verified for your account. To opt into live OpenWeatherMap data, use `OUTFYT_ENABLE_WEATHER=true` and a newly issued `WEATHER_API_KEY`. Check provider terms and free quota yourself; neither integration is tested against a live provider by CI, and costs may apply. Do not put private credentials in `VITE_*` variables, which are public in browser bundles.

Live Mirror now offers only an explicitly enabled camera preview on your device, without microphone, streaming or Gemini analysis. Direct browser API keys and the previous automatic camera/microphone streaming path have been removed.

## Credential incident and production boundary

Earlier public commits included credentials, including a browser-side Gemini key and a Supabase secret key. Removing `.env`, `node_modules/`, and `dist/` from the current source tree does **not** invalidate those credentials or remove previous Git history, forks, caches, or old deployments. Revoke/rotate the exposed keys at their providers, check billing/usage and database access logs, and withdraw old builds. Never reuse those keys or store new secrets in Git. No live account or database was modified by this remediation.

The checked-in `schema.sql` is a reference for a **new isolated disposable database**, with RLS enabled and public client-role table privileges revoked. It is not a complete multi-user authorization policy or migration; do not apply it to a live project. Before any public rollout, implement verified identity and per-user authorization, database policy tests, safe persisted storage, consent and data deletion workflows, resource/rate limits, and a new independent security review. Until then, keep the application local and avoid real customer data.
