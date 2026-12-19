import { act } from "react";
import { render, click, byText } from "../testing/testUtils";
import GroceryListPage from "./GroceryListPage";

jest.mock("../hooks/useLists", () => ({
  useLists: () => ({ lists: [{ id: "l", name: "Groceries", emoji: "🛒" }],
    createList() {}, renameList() {}, deleteList() {}, moveList() {} }),
}));
// Stateful fake of the list hook: ticking flips `checked` locally.
jest.mock("../hooks/useGroceryList", () => {
  const React = require("react");
  return {
    useGroceryList: () => {
      const [items, setItems] = React.useState(global.__seedItems);
      return {
        items, loading: false, persistedLearned: {}, customCategories: null, customCategoryIcons: {},
        fetchHistory: async () => [], persistCategory() {}, addItem() {}, updateItem() {},
        clearChecked() {}, clearHistory() {}, deleteItem() {}, updateCategories() {}, updateCategoryIcons() {},
        toggleCheck: (id, cur) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, checked: !cur } : x))),
      };
    },
  };
});

const item = (id, name, checked = false) => ({ id, name, category: "Dairy", checked, addedByUid: "me" });
const ROW = "div[style*='min-height: 52px']";
const rowName = (row) => row.children[1].querySelector("span").firstChild.textContent;
// Each visible row as its name, with ✓ appended when it shows as ticked.
const rows = (c) => [...c.querySelectorAll(ROW)].map((r) => rowName(r) + (r.textContent.includes("✓") ? "✓" : ""));
const tap = (c, name) => click([...c.querySelectorAll(ROW)].find((r) => rowName(r) === name));
const wait = (ms) => act(async () => { jest.advanceTimersByTime(ms); });

async function mount(items) {
  global.__seedItems = items;
  return render(<GroceryListPage user={{ uid: "me", displayName: "Sam", photoURL: "" }}
    onNavigate={() => {}} activePage="lists" activeListId="l" onListChange={() => {}} />);
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("ticking items in quick succession", () => {
  test("ticked items stay in place, then hide once taps pause", async () => {
    const c = await mount([item("1", "Milk"), item("2", "Eggs"), item("3", "Cheese"), item("4", "Yoghurt")]);
    await tap(c, "Milk"); await wait(500);
    await tap(c, "Eggs"); await wait(500);
    await tap(c, "Cheese");
    expect(rows(c)).toEqual(["Milk✓", "Eggs✓", "Cheese✓", "Yoghurt"]);

    await wait(3900); // each tap restarts the 4s pause
    expect(rows(c)).toEqual(["Milk✓", "Eggs✓", "Cheese✓", "Yoghurt"]);
    await wait(200);
    expect(rows(c)).toEqual(["Yoghurt"]);
  });

  test("a mis-tap can be unticked in place", async () => {
    const c = await mount([item("1", "Milk"), item("2", "Eggs"), item("3", "Cheese")]);
    await tap(c, "Milk"); await tap(c, "Eggs"); await tap(c, "Eggs");
    expect(rows(c)).toEqual(["Milk✓", "Eggs", "Cheese"]);
    await wait(4000);
    expect(rows(c)).toEqual(["Eggs", "Cheese"]);
  });

  test("with checked items shown, they move to the bottom only after the pause", async () => {
    const c = await mount([item("1", "Milk"), item("2", "Eggs"), item("3", "Cheese"), item("4", "Butter", true)]);
    await click(byText(c, "⋮", "button")); // open the menu
    const toggle = [...c.querySelectorAll("button,div")].reverse()
      .find((e) => e.textContent.trim().endsWith("Show checked items"));
    await click(toggle);
    expect(rows(c)).toEqual(["Milk", "Eggs", "Cheese", "Butter✓"]);

    await tap(c, "Milk"); await tap(c, "Butter");
    expect(rows(c)).toEqual(["Milk✓", "Eggs", "Cheese", "Butter"]);
    await wait(4000);
    expect(rows(c)).toEqual(["Eggs", "Cheese", "Butter", "Milk✓"]);
  });

  test("undo keeps the item in place", async () => {
    const c = await mount([item("1", "Milk"), item("2", "Eggs")]);
    await tap(c, "Milk");
    await click(byText(c, "UNDO", "button"));
    expect(rows(c)).toEqual(["Milk", "Eggs"]);
    await wait(4000);
    expect(rows(c)).toEqual(["Milk", "Eggs"]);
  });
});
