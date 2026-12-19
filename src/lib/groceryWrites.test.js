import { calls, resetCalls, firestore } from "../testing/firestoreMock";
import { addItemsToList, commitInChunks, fetchLearnedCategories, BATCH_LIMIT } from "./groceryWrites";

jest.mock("firebase/firestore", () => require("../testing/firestoreMock").firestore);
jest.mock("./firebase", () => ({ db: {} }));

const user = { uid: "u1", displayName: "Sam", email: "sam@example.com" };

beforeEach(resetCalls);

test("addItemsToList writes every item in one batch", async () => {
  await addItemsToList("list1", [
    { name: "Milk", category: "Dairy" },
    { name: "Soy sauce", category: "Condiments & Dressings", note: "2 tbsp" },
  ], user);

  expect(calls.batches).toHaveLength(1);
  const [batch] = calls.batches;
  expect(batch.committed).toBe(true);
  expect(batch.ops).toHaveLength(2);
  const [op, path, data] = batch.ops[1];
  expect(op).toBe("set");
  expect(path).toMatch(/^lists\/list1\/items\/auto\d+$/);
  expect(data).toMatchObject({
    name: "Soy sauce", category: "Condiments & Dressings", note: "2 tbsp", emoji: "",
    checked: false, addedBy: "Sam", addedByUid: "u1",
  });
});

test("commitInChunks splits at the Firestore batch limit", async () => {
  const entries = Array.from({ length: BATCH_LIMIT * 2 + 1 }, (_, i) => i);
  await commitInChunks(entries, (batch, i) => batch.delete({ path: `x/${i}` }));
  expect(calls.batches.map((b) => b.ops.length)).toEqual([500, 500, 1]);
  expect(calls.batches.every((b) => b.committed)).toBe(true);
});

test("commitInChunks with nothing to write makes no batches", async () => {
  await commitInChunks([], () => {});
  expect(calls.batches).toHaveLength(0);
});

test("fetchLearnedCategories reads the list document once", async () => {
  firestore.getDoc.mockResolvedValueOnce({ data: () => ({ learnedCategories: { milk: "Dairy" } }) });
  await expect(fetchLearnedCategories("list1")).resolves.toEqual({ milk: "Dairy" });
  firestore.getDoc.mockResolvedValueOnce({ data: () => undefined });
  await expect(fetchLearnedCategories("missing")).resolves.toEqual({});
});
