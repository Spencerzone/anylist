// src/testing/firestoreMock.js – a fake "firebase/firestore" for unit tests.
// Records every batch and its operations so tests can assert on writes.
// Use with: jest.mock("firebase/firestore", () => require("./firestoreMock").firestore)
// (path relative to the test file).
export const calls = { batches: [], direct: [] };

export function resetCalls() {
  calls.batches = [];
  calls.direct = [];
}

let autoId = 0;
const path = (parts) => parts.filter((p) => typeof p === "string").join("/");

export const firestore = {
  collection: (_db, ...parts) => ({ kind: "collection", path: path(parts) }),
  doc: (first, ...parts) =>
    first?.kind === "collection"
      ? { kind: "doc", path: `${first.path}/${parts[0] ?? `auto${++autoId}`}` }
      : { kind: "doc", path: path(parts) },
  writeBatch: () => {
    const batch = { ops: [], committed: false };
    batch.set = (ref, data) => batch.ops.push(["set", ref.path, data]);
    batch.update = (ref, data) => batch.ops.push(["update", ref.path, data]);
    batch.delete = (ref) => batch.ops.push(["delete", ref.path]);
    batch.commit = async () => { batch.committed = true; };
    calls.batches.push(batch);
    return batch;
  },
  serverTimestamp: () => "SERVER_TS",
  getDoc: jest.fn(async () => ({ data: () => ({}) })),
  getDocs: jest.fn(async () => ({ docs: [] })),
  addDoc: jest.fn(async (ref, data) => calls.direct.push(["add", ref.path, data])),
  updateDoc: jest.fn(async (ref, data) => calls.direct.push(["update", ref.path, data])),
  deleteDoc: jest.fn(async (ref) => calls.direct.push(["delete", ref.path])),
  setDoc: jest.fn(async () => {}),
  onSnapshot: jest.fn(() => () => {}),
  query: (ref) => ref,
  orderBy: () => null,
  where: () => null,
  Timestamp: { fromDate: (d) => d },
};
