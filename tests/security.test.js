import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import {
  readFileSync,
  readdirSync,
  mkdtempSync,
  rmSync,
  existsSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
let child,
  base,
  port,
  logs = "",
  directory,
  dataFile;
async function openServer() {
  const temporary = createServer();
  await new Promise((resolve) => temporary.listen(0, "127.0.0.1", resolve));
  port = temporary.address().port;
  await new Promise((resolve) => temporary.close(resolve));
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      OUTFYT_DATA_FILE: dataFile,
      OUTFYT_ENABLE_GEMINI: "false",
      OUTFYT_ENABLE_WEATHER: "false",
      GEMINI_API_KEY: "not-a-real-key",
      WEATHER_API_KEY: "not-a-real-key",
      SUPABASE_URL: "https://invalid.invalid",
      SUPABASE_KEY: "not-a-real-key",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (x) => (logs += x));
  child.stderr.on("data", (x) => (logs += x));
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null)
      throw new Error("Demo API exited before readiness");
    try {
      if ((await fetch(`${base}/api/health`)).ok) return;
    } catch {}
    await delay(100);
  }
  throw new Error("Local API failed readiness");
}
async function closeServer() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise((resolve) => child.once("exit", resolve));
    child.kill("SIGTERM");
    await exited;
  }
}
before(async () => {
  directory = mkdtempSync(join(tmpdir(), "outfyt-test-"));
  dataFile = join(directory, "state.json");
  await openServer();
});
after(async () => {
  await closeServer();
  rmSync(directory, { recursive: true, force: true });
});
async function call(path, body, method, headers = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}
let itemIds, looks, sessionId, collectionId;
test("offline startup, request headers, and all ambient cloud credentials ignored", async () => {
  const health = await call("/health");
  assert.equal(health.data.mode, "local-demo");
  assert.match(logs, /listening on 127\.0\.0\.1:/);
  assert.doesNotMatch(logs, /not-a-real-key|invalid\.invalid/);
  const raw = await fetch(`${base}/api/health`);
  assert.match(
    raw.headers.get("content-security-policy"),
    /connect-src 'self'/,
  );
  assert.match(raw.headers.get("permissions-policy"), /microphone=\(\)/);
  assert.equal((await call("/nonexistent")).status, 404);
  assert.equal(
    (await call("/health", undefined, "GET", { Origin: base })).status,
    200,
  );
});
test("rejects untrusted browser origins, cross-site requests and Host headers", async () => {
  for (const headers of [
    { Origin: "https://untrusted.example" },
    { "Sec-Fetch-Site": "cross-site" },
  ])
    assert.equal((await fetch(`${base}/api/health`, { headers })).status, 403);
  const status = await new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port,
        path: "/api/health",
        headers: { Host: "rebind.example" },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on("error", reject);
    req.end();
  });
  assert.equal(status, 403);
});
test("empty wardrobe returns clearly marked sample, not claimed personalized output", async () => {
  const result = await call("/outfits/generate", { count: 2 });
  assert.equal(result.status, 200);
  assert.equal(result.data.outfits.length, 2);
  assert.ok(
    result.data.outfits.every(
      (o) => o.sample && o.itemIds.length === 0 && o.confidence === 0,
    ),
  );
});
test("onboarding persists validated profile and wardrobe text with recognized categories", async () => {
  const result = await call("/user/onboarding", {
    location: "Jaipur",
    occasions: ["work"],
    mood: "confident",
    styles: ["smart-casual"],
    favoriteColors: ["white"],
    wardrobeText:
      "White shirt, navy blazer, black trousers, white sneakers, beige trousers, red heels",
  });
  assert.equal(result.status, 200);
  assert.equal(result.data.user.onboardingComplete, true);
  assert.equal(result.data.user.email, "demo@example.invalid");
  assert.deepEqual(result.data.user.profile.favoriteColors, ["white"]);
  const ward = await call("/wardrobe");
  assert.equal(ward.data.items.length, 6);
  assert.deepEqual(
    new Set(ward.data.items.map((x) => x.category)),
    new Set(["tops", "bottoms", "outerwear", "shoes"]),
  );
  itemIds = ward.data.items.map((x) => x.id);
  assert.equal(
    (await call("/user/profile", { name: "Synthetic Stylist" }, "PATCH"))
      .status,
    200,
  );
  assert.equal(
    (await call("/user/profile")).data.user.name,
    "Synthetic Stylist",
  );
});
test("wardrobe preview, confirm, edit, merge, archive and delete; dangerous values rejected", async () => {
  const p = await call("/wardrobe/preview", {
    text: "black hoodie, white sneakers",
  });
  assert.equal(p.status, 200);
  assert.deepEqual(
    p.data.items.map((x) => x.category),
    ["tops", "shoes"],
  );
  const added = await call("/wardrobe/confirm", { items: p.data.items });
  assert.equal(added.status, 201);
  const [hoodie, duplicate] = added.data.items;
  assert.equal(
    (
      await call(
        `/wardrobe/${hoodie.id}`,
        { favorite: true, user_id: "forged" },
        "PATCH",
      )
    ).data.item.user_id,
    "demo_user",
  );
  assert.equal((await call("/wardrobe/merge-duplicates", {})).data.merged, 1);
  const black = (await call("/wardrobe")).data.items.find(
    (x) => x.name === "black hoodie",
  );
  assert.equal(black.favorite, true);
  assert.equal(
    (await call(`/wardrobe/${black.id}`, { archived: true }, "PATCH")).data.item
      .archived,
    true,
  );
  assert.equal(
    (
      await call("/wardrobe/confirm", {
        items: [
          {
            name: "x",
            category: "tops",
            color: "white",
            imageUrl: "https://untrusted.invalid/image.jpg",
          },
        ],
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("/wardrobe/confirm", {
        items: [{ name: "x", category: "bad-category", color: "white" }],
      })
    ).status,
    400,
  );
  assert.equal(
    (await call(`/wardrobe/${black.id}`, undefined, "DELETE")).status,
    200,
  );
  assert.equal(
    (await call(`/wardrobe/${black.id}`, undefined, "DELETE")).status,
    404,
  );
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yjioAAAAASUVORK5CYII=";
  const photo = await call("/wardrobe/confirm", {
    items: [
      {
        name: "Synthetic thumbnail",
        category: "other",
        color: "white",
        imageUrl: png,
      },
    ],
  });
  assert.equal(photo.status, 201);
  assert.equal(photo.data.items[0].imageUrl, png);
  assert.equal(
    (await call(`/wardrobe/${photo.data.items[0].id}`, undefined, "DELETE"))
      .status,
    200,
  );
});
test("wardrobe-only recommendations exclude blocked colors and unsupported categories", async () => {
  await call("/user/profile", { blockedColors: ["red"] }, "PATCH");
  const a = await call("/outfits/generate", {
    count: 3,
    occasion: "Office",
    stylePreference: "formal",
    seed: 42,
    notes: "no heels",
  });
  assert.equal(a.status, 200);
  assert.ok(a.data.outfits.length > 0);
  looks = a.data.outfits;
  assert.ok(
    looks.every(
      (x) =>
        !x.sample &&
        x.itemIds.length >= 2 &&
        x.itemIds.every((id) => itemIds.includes(id)) &&
        !x.items.some((name) => /red|heels/i.test(name)),
    ),
  );
  const b = await call("/outfits/generate", {
    count: 3,
    occasion: "Office",
    stylePreference: "formal",
    seed: 42,
    notes: "no heels",
  });
  assert.deepEqual(
    b.data.outfits.map((o) => o.itemIds),
    looks.map((o) => o.itemIds),
  );
});
test("saved looks use server-owned generated records, collections and history work", async () => {
  const c = await call("/saved/collections", { name: "Synthetic work" });
  assert.equal(c.status, 201);
  collectionId = c.data.collection.id;
  const forged = await call("/outfits/save", {
    outfit: { id: "forged", name: "not-generated" },
  });
  assert.equal(forged.status, 404);
  const saved = await call("/outfits/save", {
    outfit: { ...looks[0], user_id: "forged", name: "malicious" },
    collectionId,
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.data.saved.name, looks[0].name);
  assert.equal(saved.data.saved.collectionId, collectionId);
  assert.equal(saved.data.saved.user_id, "demo_user");
  assert.equal(
    (await call("/outfits/save", { outfit: looks[0], collectionId })).status,
    200,
  );
  assert.equal((await call("/saved")).data.looks.length, 1);
  const moved = await call(
    `/saved/${saved.data.saved.id}`,
    { collectionId: null },
    "PATCH",
  );
  assert.equal(moved.data.saved.collectionId, null);
  assert.ok((await call("/history?type=saved")).data.history.length === 1);
  assert.ok((await call("/wardrobe")).data.items.some((x) => x.recentlyUsed));
});
test("chat sessions, generated looks, search and sample weather", async () => {
  const chat = await call("/chat/message", {
    message: "Generate an outfit for work",
  });
  assert.equal(chat.status, 200);
  assert.equal(chat.data.messages.length, 2);
  assert.match(chat.data.messages[1].content, /local, rule-based/);
  sessionId = chat.data.sessionId;
  assert.ok(chat.data.messages[1].outfits.length);
  const follow = await call("/chat/message", {
    sessionId,
    message: "Make more formal",
  });
  assert.equal(follow.status, 200);
  const session = await call(`/chat/sessions/${sessionId}`);
  assert.equal(session.data.session.messages.length, 4);
  assert.equal(
    (await call("/chat/message", { sessionId: "missing", message: "hello" }))
      .status,
    404,
  );
  assert.ok((await call("/history?q=work")).data.history.length);
  assert.match(
    (await call("/weather?city=ExampleTown")).data.weather.impact,
    /sample/i,
  );
});
test("local state survives a graceful restart and reset requires exact confirmation", async () => {
  assert.ok(existsSync(dataFile));
  if (process.platform !== "win32")
    assert.equal(statSync(dataFile).mode & 0o077, 0);
  await closeServer();
  assert.equal(existsSync(`${dataFile}.lock`), false);
  await openServer();
  assert.equal(
    (await call("/user/profile")).data.user.name,
    "Synthetic Stylist",
  );
  assert.equal((await call("/saved")).data.looks.length, 1);
  assert.equal(
    (await call(`/chat/sessions/${sessionId}`)).data.session.messages.length,
    4,
  );
  assert.equal((await call("/user/reset", {})).status, 400);
  assert.equal(
    (await call("/user/reset", { confirm: "RESET LOCAL DATA" })).status,
    200,
  );
  assert.deepEqual((await call("/saved")).data.looks, []);
  assert.deepEqual((await call("/wardrobe")).data.items, []);
  assert.equal(
    (await call("/user/profile")).data.user.onboardingComplete,
    false,
  );
});
test("exclusive local lock prevents a second writer", async () => {
  const result = spawnSync(process.execPath, ["server/index.js"], {
    env: { ...process.env, OUTFYT_DATA_FILE: dataFile, PORT: String(port), OUTFYT_ENABLE_GEMINI: "false", OUTFYT_ENABLE_WEATHER: "false" },
    encoding: "utf8", timeout: 5000,
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Local store is already locked/);
  assert.ok(existsSync(`${dataFile}.lock`));
  assert.equal((await call("/health")).status, 200);
});

test("frontend contains no direct provider key/network camera or external fonts", () => {
  const source = readdirSync("src", { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.[jt]sx?$/.test(entry.name))
    .map((entry) =>
      readFileSync(join(entry.parentPath ?? entry.path, entry.name), "utf8"),
    )
    .join("\n");
  assert.doesNotMatch(
    source,
    /VITE_GEMINI_API_KEY|generativelanguage\.googleapis\.com/,
  );
  const mirror = readFileSync("src/app/pages/LiveMirror.tsx", "utf8");
  assert.match(mirror, /getUserMedia\(\{ video: true, audio: false \}\)/);
  assert.match(mirror, /onClick=\{toggleCamera\}/);
  assert.doesNotMatch(mirror, /WebSocket|sendVideoFrame|fetch\(/);
  assert.doesNotMatch(
    readFileSync("index.html", "utf8") +
      readFileSync("src/styles/fonts.css", "utf8"),
    /fonts\.googleapis|fonts\.gstatic/,
  );
});
