// src/testing/testUtils.js – small helpers for component tests (no extra libraries).
import { act } from "react";
import { createRoot } from "react-dom/client";

export const mountedRoots = [];

// Renders `element` into a fresh container attached to the document.
export async function render(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => root.render(element));
  return container;
}

export async function click(el) {
  if (!el) throw new Error("click(): element not found");
  await act(async () => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

// Sets a controlled input's value the way a user typing would.
export async function type(input, value) {
  const proto = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

// First element matching `selector` whose trimmed text is exactly `text`.
export function byText(container, text, selector = "*") {
  return [...container.querySelectorAll(selector)].find((el) => el.textContent.trim() === text);
}

// Lets pending promises (e.g. an awaited fetch) settle inside act().
export const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
