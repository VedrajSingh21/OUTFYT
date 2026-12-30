import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  openSync,
  closeSync,
  unlinkSync,
} from "node:fs";
import path from "node:path";
import { RequestError } from "./validation.js";

const names = [
  "users",
  "wardrobe_items",
  "collections",
  "saved_looks",
  "outfit_history",
  "chat_sessions",
];
const filename = path.resolve(
  process.env.OUTFYT_DATA_FILE || ".outfyt-data/state.json",
);
const tables = new Map(names.map((name) => [name, new Map()]));
const maxFileBytes = 24 * 1024 * 1024;
// Refuse concurrent writers; after a forced crash, recovery requires verifying the old process is gone.
mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
const lockfile = `${filename}.lock`;
let lock;
try {
  lock = openSync(lockfile, "wx", 0o600);
  writeFileSync(lock, String(process.pid));
  closeSync(lock);
} catch {
  if (lock !== undefined)
    try {
      closeSync(lock);
    } catch {}
  throw new Error(
    "Local store is already locked. Stop the other instance or verify stale-lock recovery in README.",
  );
}
process.once("exit", () => {
  try {
    if (readFileSync(lockfile, "utf8") === String(process.pid))
      unlinkSync(lockfile);
  } catch {}
});

if (existsSync(filename)) {
  const raw = readFileSync(filename);
  if (raw.length > maxFileBytes)
    throw new Error(
      "Local data file is too large. Back it up before manual recovery.",
    );
  let saved;
  try {
    saved = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new Error(
      "Invalid local data file. Back it up before manual recovery.",
    );
  }
  if (
    saved.version !== 1 ||
    !saved.tables ||
    names.some((name) => !Array.isArray(saved.tables[name]))
  ) {
    throw new Error(
      "Invalid local data file. Back it up before manual recovery.",
    );
  }
  for (const name of names)
    for (const row of saved.tables[name]) {
      if (!row || typeof row.id !== "string" || tables.get(name).has(row.id))
        throw new Error("Invalid local record");
      tables.get(name).set(row.id, row);
    }
}
function snapshot() {
  return Object.fromEntries(
    names.map((name) => [name, [...tables.get(name).values()]]),
  );
}
function persist() {
  const serialized = JSON.stringify({ version: 1, tables: snapshot() });
  if (Buffer.byteLength(serialized) > maxFileBytes)
    throw new Error("Local data limit reached; remove old entries or reset.");
  mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
  const temporary = `${filename}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, serialized, { mode: 0o600, flag: "wx" });
    renameSync(temporary, filename);
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary);
  }
}
// Compound mutations are synchronous: only the outermost transaction writes to disk.
let inTransaction = false;
let resetEpoch = 0;
function transaction(action) {
  if (inTransaction) return action();
  const original = structuredClone(snapshot());
  inTransaction = true;
  try {
    const result = action();
    persist();
    return result;
  } catch (error) {
    for (const name of names)
      tables.set(name, new Map(original[name].map((row) => [row.id, row])));
    throw error;
  } finally {
    inTransaction = false;
  }
}
const table = (name) => {
  if (!tables.has(name)) throw new Error("Unknown local table");
  return tables.get(name);
};
export const demoStore = {
  // Call only with a synchronous action; do asynchronous provider work beforehand.
  batch(action) {
    return transaction(action);
  },
  epoch() {
    return resetEpoch;
  },
  assertEpoch(expected) {
    if (expected !== resetEpoch)
      throw new RequestError(
        "Local data was reset during this operation; retry from the new workspace.",
        409,
      );
  },
  list(name, userId = "demo_user") {
    return structuredClone(
      [...table(name).values()].filter((row) =>
        name === "users" ? row.id === userId : row.user_id === userId,
      ),
    );
  },
  insert(name, rows) {
    const values = Array.isArray(rows) ? rows : [rows];
    return transaction(() => {
      for (const row of values) {
        if (typeof row.id !== "string" || table(name).has(row.id))
          throw new Error("Duplicate or invalid local id");
        table(name).set(row.id, structuredClone(row));
      }
      return structuredClone(values);
    });
  },
  update(name, id, patch, userId = "demo_user") {
    const row = table(name).get(id);
    if (!row || (name === "users" ? row.id !== userId : row.user_id !== userId))
      return null;
    return transaction(() => {
      const updated = {
        ...row,
        ...structuredClone(patch),
        id: row.id,
        ...(name === "users" ? {} : { user_id: row.user_id }),
      };
      table(name).set(id, updated);
      return structuredClone(updated);
    });
  },
  remove(name, ids, userId = "demo_user") {
    return transaction(() =>
      ids.reduce((n, id) => {
        const row = table(name).get(id);
        if (
          !row ||
          (name === "users" ? row.id !== userId : row.user_id !== userId)
        )
          return n;
        return n + Number(table(name).delete(id));
      }, 0),
    );
  },
  reset() {
    if (inTransaction) throw new Error("Reset must be its own transaction");
    transaction(() => {
      for (const name of names) tables.get(name).clear();
    });
    resetEpoch++;
  },
};
