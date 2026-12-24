# Contributing to OUTFYT

1. Fork the repository, create a focused branch, and install Node.js 22+.
2. Run `npm ci --ignore-scripts`, `npm run dev:all`, and use synthetic wardrobe data only.
3. Add or update regressions when changing parsing, scoring, persistence, API responses or UI. Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:production` before opening a PR.
4. Keep external providers opt-in, use server-only variables, never commit secrets, user data, `node_modules`, or `dist`. Do not add automatic microphone/camera capture or personal-data transmission.
5. Include concise reproduction steps, expected behavior, test evidence, and applicable attribution. Be respectful and avoid presenting roadmap work as implemented features.

Keep security issues private; see [SECURITY.md](SECURITY.md). Contributions are accepted under the repository's MIT license unless otherwise noted for third-party material.
