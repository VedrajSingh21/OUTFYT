import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "outfyt-store-test-"));
const dataFile = join(directory, "state.json");
process.env.OUTFYT_DATA_FILE = dataFile;
const { demoStore } = await import("../server/lib/demoStore.js");
after(() => rmSync(directory, { recursive: true, force: true }));

test("compound data changes persist together and roll back on later failures", () => {
  const original = { id: "one", user_id: "demo_user", name: "Synthetic item" };
  demoStore.insert("wardrobe_items", original);
  const saved = readFileSync(dataFile, "utf8");
  assert.throws(() => demoStore.batch(() => {
    demoStore.update("wardrobe_items", "one", { recentlyUsed: true });
    demoStore.insert("saved_looks", { id: "look", user_id: "demo_user" });
    throw new Error("simulated later mutation failure");
  }), /simulated later mutation failure/);
  assert.deepEqual(demoStore.list("wardrobe_items"), [original]);
  assert.deepEqual(demoStore.list("saved_looks"), []);
  assert.equal(readFileSync(dataFile, "utf8"), saved);

  demoStore.batch(() => {
    demoStore.update("wardrobe_items", "one", { recentlyUsed: true });
    demoStore.insert("saved_looks", { id: "look", user_id: "demo_user" });
    // While the batch is still running, neither change has reached disk.
    assert.equal(readFileSync(dataFile, "utf8"), saved);
  });
  const onDisk = JSON.parse(readFileSync(dataFile, "utf8"));
  assert.equal(onDisk.tables.wardrobe_items[0].recentlyUsed, true);
  assert.equal(onDisk.tables.saved_looks[0].id, "look");
});

test("storage-limit errors undo the entire compound mutation", () => {
  const saved = readFileSync(dataFile, "utf8");
  assert.throws(() => demoStore.batch(() => {
    demoStore.update("wardrobe_items", "one", { name: "Must roll back" });
    demoStore.insert("outfit_history", {
      id: "oversize",
      user_id: "demo_user",
      preview: "x".repeat(24 * 1024 * 1024),
    });
  }), /Local data limit reached/);
  assert.equal(demoStore.list("wardrobe_items")[0].name, "Synthetic item");
  assert.deepEqual(demoStore.list("outfit_history"), []);
  assert.equal(readFileSync(dataFile, "utf8"), saved);
});

test("reset invalidates outstanding asynchronous mutation epochs", () => {
  const epoch = demoStore.epoch();
  demoStore.assertEpoch(epoch);
  demoStore.reset();
  assert.throws(() => demoStore.assertEpoch(epoch), { status: 409 });
  demoStore.assertEpoch(demoStore.epoch());
  const onDisk = JSON.parse(readFileSync(dataFile, "utf8"));
  assert.ok(Object.values(onDisk.tables).every(rows => rows.length === 0));
});
