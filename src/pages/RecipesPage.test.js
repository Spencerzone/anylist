import { render, click, type, byText, flush } from "../testing/testUtils";
import { addItemsToList, fetchLearnedCategories } from "../lib/groceryWrites";
import RecipesPage from "./RecipesPage";

jest.mock("../hooks/useRecipes", () => ({
  useRecipes: () => ({ recipes: global.__recipes, loading: false,
    addRecipe: jest.fn(), updateRecipe: jest.fn(async () => {}), deleteRecipe: jest.fn() }),
}));
jest.mock("../lib/groceryWrites", () => ({ addItemsToList: jest.fn(), fetchLearnedCategories: jest.fn() }));

const beefAndBroccoli = {
  id: "bb", name: "Beef and Broccoli", source: "https://example.com/bb", photoUrl: "", rating: 4,
  prepTime: "15 min", cookTime: "10 min", servings: "4",
  ingredients: [
    { qty: "500g", name: "beef rump", note: "" },
    { qty: "1", name: "head broccoli", note: "florets" },
    { section: "Marinade" },
    { qty: "1 tbsp", name: "soy sauce", note: "" },
    { qty: "1 tsp", name: "cornflour", note: "" },
    { section: "Sauce" },
    { qty: "3 tbsp", name: "oyster sauce", note: "" },
    { qty: "2 tsp", name: "sesame oil", note: "" },
    { qty: "1/2 cup", name: "water", note: "" },
  ],
  steps: [
    { section: "Marinade" }, "Toss beef with soy and cornflour.", "Rest 10 minutes.",
    { section: "Cook" }, "Stir-fry beef until browned.", "Add broccoli and sauce.",
  ],
  notes: "",
};
const plainRecipe = {
  id: "old", name: "Scrambled Eggs", source: "", photoUrl: "", rating: 0, prepTime: "", cookTime: "", servings: "",
  ingredients: [{ qty: "2", name: "eggs", note: "" }, { qty: "", name: "salt", note: "" }],
  steps: ["Crack eggs.", "Season."], notes: "",
};

const user = { uid: "me", displayName: "Sam" };
const onNavigate = jest.fn();
const open = (id) => render(<RecipesPage user={user} onNavigate={onNavigate} activePage="recipes"
  activeListId="list1" initialRecipeId={id} onInitialRecipeHandled={() => {}} />);
const addButton = (c) => [...c.querySelectorAll("button")].find((b) => /grocery list|Select ingredients/.test(b.textContent));
const sectionInputs = (c) => [...c.querySelectorAll("input")].filter((i) => i.placeholder.startsWith("Section name"));

beforeEach(() => {
  global.__recipes = [beefAndBroccoli, plainRecipe];
  // react-scripts resets mock implementations before each test, so set them here.
  addItemsToList.mockResolvedValue(undefined);
  fetchLearnedCategories.mockResolvedValue({ "soy sauce": "Pantry" });
});

describe("recipe detail", () => {
  test("shows section headings and toggles a whole section", async () => {
    const c = await open("bb");
    expect(byText(c, "Marinade", "span")).toBeTruthy();
    expect(byText(c, "Sauce", "span")).toBeTruthy();
    expect(addButton(c).textContent).toBe("+ Add all ingredients to grocery list");

    await click(byText(c, "Sauce", "span"));
    expect(addButton(c).textContent).toBe("+ Add 4 ingredients to grocery list");
    await click(byText(c, "Sauce", "span"));
    expect(addButton(c).textContent).toBe("+ Add all ingredients to grocery list");
  });

  test("tapping a checkbox directly toggles it once", async () => {
    const c = await open("bb");
    await click(c.querySelectorAll("input[type=checkbox]")[1]);
    expect(addButton(c).textContent).toBe("+ Add 6 ingredients to grocery list");
  });

  test("adds the selected ingredients in one batched write, without headings", async () => {
    const c = await open("bb");
    await click(c.querySelectorAll("input[type=checkbox]")[1]); // untick beef
    await click(byText(c, "Sauce", "span"));                     // untick the sauce section
    await click(addButton(c));
    await flush();

    expect(fetchLearnedCategories).toHaveBeenCalledWith("list1");
    expect(addItemsToList).toHaveBeenCalledTimes(1);
    const [listId, items, by] = addItemsToList.mock.calls[0];
    expect(listId).toBe("list1");
    expect(by).toBe(user);
    expect(items).toEqual([
      { name: "head broccoli", category: "Fruit & Vegetables", note: "1, florets", emoji: "" },
      { name: "soy sauce", category: "Pantry", note: "1 tbsp", emoji: "" }, // learned category wins
      { name: "cornflour", category: "Cooking & Baking", note: "1 tsp", emoji: "" },
    ]);
    expect(onNavigate).toHaveBeenCalledWith("lists");
  });

  test("step numbers restart in each section", async () => {
    const c = await open("bb");
    await click(byText(c, "Steps", "button"));
    const labels = [...c.querySelectorAll("div")].map((d) => d.textContent).filter((t) => /^Step \d$/.test(t));
    expect(labels).toEqual(["Step 1", "Step 2", "Step 1", "Step 2"]);
    expect(byText(c, "Cook", "span")).toBeTruthy();
  });

  test("recipes without sections still work", async () => {
    const c = await open("old");
    expect(addButton(c).textContent).toBe("+ Add all ingredients to grocery list");
    expect(c.querySelectorAll("input[type=checkbox]")).toHaveLength(3); // select-all + 2
  });
});

describe("recipe editor", () => {
  test("adds a section and moves it into place", async () => {
    const c = await open("bb");
    await click(byText(c, "✏️ Edit", "button"));
    expect(sectionInputs(c).map((i) => i.value)).toEqual(["Marinade", "Sauce", "Marinade", "Cook"]);

    await click([...c.querySelectorAll("button")].find((b) => b.textContent === "+ Section"));
    expect(sectionInputs(c)).toHaveLength(5);
    await click(c.querySelectorAll("button[title='Move section up']")[1]); // "Sauce" up one
    const ingredientRows = [...c.querySelectorAll("input")]
      .filter((i) => i.placeholder.startsWith("Section name") || i.placeholder === "Ingredient")
      .map((i) => (i.placeholder === "Ingredient" ? i.value : `§${i.value}`));
    expect(ingredientRows.slice(0, 7)).toEqual(
      ["beef rump", "head broccoli", "§Marinade", "soy sauce", "§Sauce", "cornflour", "oyster sauce"]);
  });
});

describe("importing from a URL", () => {
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Recipe", name: "Imported",
    recipeIngredient: ["500 g chicken", "For the filling:", "1 cup ricotta"],
    recipeInstructions: [
      { "@type": "HowToSection", name: "Filling", itemListElement: [{ "@type": "HowToStep", text: "Mix ricotta." }] },
      { "@type": "HowToSection", name: "Assemble", itemListElement: [{ "@type": "HowToStep", text: "Fill shells." }] },
    ],
  };
  const page = (body) =>
    `<html><head><script type="application/ld+json">${JSON.stringify(jsonLd)}</script></head><body>${body}</body></html>`;
  const wprmGroups = `
    <div class="wprm-recipe-ingredient-group"><ul>
      <li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">500</span>
        <span class="wprm-recipe-ingredient-unit">g</span><span class="wprm-recipe-ingredient-name">beef</span></li></ul></div>
    <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">Sauce</h4><ul>
      <li class="wprm-recipe-ingredient"><span class="wprm-recipe-ingredient-amount">3</span>
        <span class="wprm-recipe-ingredient-unit">tbsp</span><span class="wprm-recipe-ingredient-name">oyster sauce</span></li></ul></div>`;

  async function importPage(html) {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ html }) }));
    const c = await render(<RecipesPage user={user} onNavigate={onNavigate} activePage="recipes" activeListId="list1" />);
    await click(byText(c, "+", "button"));
    await click(byText(c, "🔗 Import from website URL", "button"));
    await type(c.querySelector("input[placeholder^='https://www.recipetineats']"), "https://example.com/r");
    await click(byText(c, "Import Recipe", "button"));
    await flush();
    // Ingredient rows then step section headings, in form order
    return [...c.querySelectorAll("input")]
      .filter((i) => i.placeholder.startsWith("Section name") || i.placeholder === "Ingredient")
      .map((i) => (i.placeholder === "Ingredient"
        ? [i.previousElementSibling.value, i.value].filter(Boolean).join(" ")
        : `§${i.value}`));
  }

  test("keeps WPRM ingredient groups and HowToSection step headings", async () => {
    expect(await importPage(page(wprmGroups)))
      .toEqual(["500 g beef", "§Sauce", "3 tbsp oyster sauce", "§Filling", "§Assemble"]);
  });

  test("turns 'For the filling:' ingredient lines into headings", async () => {
    expect(await importPage(page("")))
      .toEqual(["500 g chicken", "§For the filling", "1 cup ricotta", "§Filling", "§Assemble"]);
  });
});
