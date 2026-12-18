// src/lib/groceryWrites.js
// Firestore writes for grocery lists that don't need a live subscription, so
// pages that only add items (e.g. Recipes) can use them without listening to
// the whole list.
import { collection, doc, getDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";

// Firestore allows at most 500 writes in one batch.
export const BATCH_LIMIT = 500;

// Calls `apply(batch, entry)` for every entry and commits in batches of
// BATCH_LIMIT. Each batch is all-or-nothing; under 500 entries that means the
// whole operation is.
export async function commitInChunks(entries, apply) {
  for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    entries.slice(i, i + BATCH_LIMIT).forEach((entry) => apply(batch, entry));
    await batch.commit();
  }
}

// Document data for a new, unchecked grocery item.
export function newItemData(item, user) {
  return {
    name: item.name,
    category: item.category,
    note: item.note || "",
    emoji: item.emoji || "",
    checked: false,
    addedBy: user.displayName || user.email,
    addedByUid: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

// Adds several items to a list in one batched write.
export async function addItemsToList(listId, items, user) {
  const itemsCol = collection(db, "lists", listId, "items");
  await commitInChunks(items, (batch, item) => {
    batch.set(doc(itemsCol), newItemData(item, user));
  });
}

// One-time read of a list's learned item → category mappings.
export async function fetchLearnedCategories(listId) {
  const snap = await getDoc(doc(db, "lists", listId));
  return snap.data()?.learnedCategories || {};
}
