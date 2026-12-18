import { act } from "react";
import { calls, resetCalls, firestore } from "../testing/firestoreMock";
import { render } from "../testing/testUtils";
import { useGroceryList } from "./useGroceryList";

jest.mock("firebase/firestore", () => require("../testing/firestoreMock").firestore);
jest.mock("../lib/firebase", () => ({ db: {} }));

const ITEMS = [
  { id: "a", name: "Milk", category: "Dairy", checked: false, note: "2L", quantity: "2" },
  { id: "b", name: "Bread", category: "Bread", checked: true },
  { id: "c", name: "Eggs", category: "Dairy", checked: true },
];

// Renders the hook with ITEMS delivered by the (fake) items snapshot.
async function setup() {
  firestore.onSnapshot.mockImplementation((ref, cb) => {
    if (ref.kind === "collection") cb({ docs: ITEMS.map(({ id, ...data }) => ({ id, data: () => data })) });
    else cb({ data: () => ({}) });
    return () => {};
  });
  let api;
  function Probe() { api = useGroceryList("list1"); return null; }
  await render(<Probe />);
  return () => api;
}

beforeEach(resetCalls);

test("ticking saves the tick and its history entry in one batch", async () => {
  const api = await setup();
  await act(() => api().toggleCheck("a", false));

  expect(calls.direct).toEqual([]);
  expect(calls.batches).toHaveLength(1);
  const { ops, committed } = calls.batches[0];
  expect(committed).toBe(true);
  expect(ops[0]).toEqual(["update", "lists/list1/items/a", { checked: true, updatedAt: "SERVER_TS" }]);
  expect(ops[1][0]).toBe("set");
  expect(ops[1][1]).toMatch(/^lists\/list1\/history\//);
  expect(ops[1][2]).toMatchObject({ name: "Milk", category: "Dairy", note: "2L", quantity: "2", checkedAt: "SERVER_TS" });
});

test("unticking only updates the item", async () => {
  const api = await setup();
  await act(() => api().toggleCheck("b", true));
  expect(calls.batches).toHaveLength(1);
  expect(calls.batches[0].ops).toEqual([["update", "lists/list1/items/b", { checked: false, updatedAt: "SERVER_TS" }]]);
});

test("clear checked deletes all checked items in one batch", async () => {
  const api = await setup();
  await act(() => api().clearChecked());
  expect(calls.direct).toEqual([]);
  expect(calls.batches).toHaveLength(1);
  expect(calls.batches[0].ops).toEqual([
    ["delete", "lists/list1/items/b"],
    ["delete", "lists/list1/items/c"],
  ]);
});

test("clear history deletes every history entry in batches", async () => {
  const api = await setup();
  firestore.getDocs.mockResolvedValueOnce({
    docs: Array.from({ length: 501 }, (_, i) => ({ ref: { path: `lists/list1/history/h${i}` } })),
  });
  await act(() => api().clearHistory());
  expect(calls.batches.map((b) => b.ops.length)).toEqual([500, 1]);
});
