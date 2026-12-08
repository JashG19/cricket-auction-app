// In-memory stand-in for "firebase/database", for page tests.
//
// Tests mock "firebase/database" with this module so pages read and write a
// plain object instead of a real Firebase project. Listeners added with
// onValue fire straight away and again after every write, the way the real
// SDK does, so a page re-renders with what it just wrote.
//
// Usage in a test file:
//   vi.mock("firebase/database", () => import("../../../test/fakeRealtimeDb"));
//   import { resetDb, readDb } from "../../../test/fakeRealtimeDb";

let root = {};
const listeners = new Set();
const writeLog = [];

const clone = (value) =>
  value === undefined ? undefined : JSON.parse(JSON.stringify(value));

const splitPath = (path) => String(path || "").split("/").filter(Boolean);

const getAt = (path) => {
  let node = root;
  for (const key of splitPath(path)) {
    if (node == null || typeof node !== "object") return null;
    node = node[key];
  }
  return node === undefined ? null : node;
};

// Firebase drops empty objects and null values: mirror that so tests see
// the same shapes the app would get back
const prune = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object") return value;
  const out = Array.isArray(value) ? [] : {};
  let hasAny = false;
  for (const [key, child] of Object.entries(value)) {
    const pruned = prune(child);
    if (pruned !== null) {
      out[key] = pruned;
      hasAny = true;
    }
  }
  return hasAny ? out : null;
};

const setAt = (path, value) => {
  const keys = splitPath(path);
  if (keys.length === 0) {
    root = prune(clone(value)) || {};
    return;
  }
  let node = root;
  for (const key of keys.slice(0, -1)) {
    if (node[key] == null || typeof node[key] !== "object") node[key] = {};
    node = node[key];
  }
  const last = keys[keys.length - 1];
  const pruned = prune(clone(value));
  if (pruned === null) delete node[last];
  else node[last] = pruned;
  root = prune(root) || {};
};

const snapshot = (path) => {
  const value = clone(getAt(path));
  return {
    key: splitPath(path).pop() || null,
    exists: () => value !== null && value !== undefined,
    val: () => value,
  };
};

const notify = () => {
  for (const listener of [...listeners]) {
    listener.callback(snapshot(listener.path));
  }
};

// --- Test helpers ---

export const resetDb = (data = {}) => {
  root = prune(clone(data)) || {};
  listeners.clear();
  writeLog.length = 0;
};

export const readDb = (path = "") => clone(getAt(path));

// Every write the page made, in order: { op, path, value }
export const getWrites = () => writeLog.map((w) => ({ ...w }));

// --- The firebase/database API the app uses ---

export const getDatabase = () => ({ fake: true });

export const ref = (_db, path = "") => ({
  path: splitPath(path).join("/"),
  key: splitPath(path).pop() || null,
});

export const child = (parent, path) => ref(null, `${parent.path}/${path}`);

export const onValue = (dbRef, callback) => {
  const listener = { path: dbRef.path, callback };
  listeners.add(listener);
  callback(snapshot(dbRef.path));
  return () => listeners.delete(listener);
};

export const get = async (dbRef) => snapshot(dbRef.path);

export const set = async (dbRef, value) => {
  writeLog.push({ op: "set", path: dbRef.path, value: clone(value) });
  setAt(dbRef.path, value);
  notify();
};

// Multi-path update: keys may contain "/" ("live_state/isComplete")
export const update = async (dbRef, values) => {
  writeLog.push({ op: "update", path: dbRef.path, value: clone(values) });
  for (const [key, value] of Object.entries(values || {})) {
    setAt(`${dbRef.path}/${key}`, value);
  }
  notify();
};

export const remove = async (dbRef) => {
  writeLog.push({ op: "remove", path: dbRef.path, value: null });
  setAt(dbRef.path, null);
  notify();
};

let pushCounter = 0;
export const push = (dbRef, value) => {
  pushCounter += 1;
  const newRef = ref(null, `${dbRef.path}/fake_push_${pushCounter}`);
  const promise =
    value === undefined ? Promise.resolve() : set(newRef, value);
  return Object.assign(promise, newRef);
};

// Returning undefined from the update function aborts, as in Firebase
export const runTransaction = async (dbRef, updateFn) => {
  const current = clone(getAt(dbRef.path));
  const next = updateFn(current);
  if (next === undefined) {
    writeLog.push({ op: "transaction-aborted", path: dbRef.path, value: null });
    return { committed: false, snapshot: snapshot(dbRef.path) };
  }
  writeLog.push({ op: "transaction", path: dbRef.path, value: clone(next) });
  setAt(dbRef.path, next);
  notify();
  return { committed: true, snapshot: snapshot(dbRef.path) };
};

export const serverTimestamp = () => new Date().toISOString();
