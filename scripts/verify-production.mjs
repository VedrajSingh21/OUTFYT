import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
assert.ok(existsSync("dist/index.html"), "Build first");
const directory = mkdtempSync(join(tmpdir(), "outfyt-production-"));
const data = join(directory, "state.json");
const socket = createServer();
await new Promise((r) => socket.listen(0, "127.0.0.1", r));
const port = socket.address().port;
await new Promise((r) => socket.close(r));
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server/index.js"], {
  env: {
    ...process.env,
    PORT: String(port),
    OUTFYT_DATA_FILE: data,
    OUTFYT_ENABLE_GEMINI: "false",
    OUTFYT_ENABLE_WEATHER: "false",
  },
  stdio: "ignore",
});
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error("Production server stopped");
    try {
      ready = (await fetch(`${base}/api/health`)).ok;
      if (ready) break;
    } catch {}
    await delay(100);
  }
  assert.ok(ready);
  const h = await fetch(`${base}/api/health`);
  assert.equal((await h.json()).frontend, true);
  assert.match(
    h.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
  const root = await fetch(base);
  assert.equal(root.status, 200);
  const html = await root.text();
  assert.match(html, /id="root"/);
  const asset = html.match(/src="(\/assets\/[^" ]+\.js)"/)?.[1];
  assert.ok(asset);
  assert.equal((await fetch(base + asset)).status, 200);
  assert.equal((await fetch(`${base}/app/wardrobe`)).status, 200);
  assert.equal((await fetch(`${base}/THIRD_PARTY_NOTICES.txt`)).status, 200);
  const profile = await fetch(`${base}/api/user/profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ name: "Synthetic Production Test" }),
  });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).user.name, "Synthetic Production Test");
  console.log(
    "Verified built frontend, frontend assets, SPA route, notices, health, same-origin API mutation and CSP.",
  );
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = new Promise((r) => child.once("exit", r));
    child.kill("SIGTERM");
    await exited;
  }
  rmSync(directory, { recursive: true, force: true });
}
