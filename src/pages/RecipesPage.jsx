// src/pages/RecipesPage.jsx
import { useState, useEffect } from "react";
import { useRecipes } from "../hooks/useRecipes";
import { useGroceryList } from "../hooks/useGroceryList";
import { guessCategory } from "../lib/categories";

// ── Sections ───────────────────────────────────────────────
// Ingredients and steps are stored as flat arrays. An entry shaped like
// { section: "Sauce" } is a heading: it applies to every entry after it, up to
// the next heading. Recipes without headings are unaffected.

const isSection = entry =>
  entry != null && typeof entry === "object" && typeof entry.section === "string";

// Splits a flat ingredient/step array into [{ title, entries: [{ entry, index }] }].
// `index` is the position in the original array (used for checkbox state).
function groupBySection(list) {
  const groups = [];
  (list || []).forEach((entry, index) => {
    if (isSection(entry)) {
      groups.push({ title: entry.section.trim(), entries: [] });
    } else {
      if (!groups.length) groups.push({ title: "", entries: [] });
      groups[groups.length - 1].entries.push({ entry, index });
    }
  });
  return groups;
}

// Step numbers restart at 1 after each section heading; headings get null.
function stepNumbers(steps) {
  let n = 0;
  return steps.map(s => {
    if (isSection(s)) { n = 0; return null; }
    return ++n;
  });
}

const EMPTY_INGREDIENT = { qty: "", name: "", note: "" };

// ── URL Import helpers ─────────────────────────────────────

function parseDuration(iso) {
  if (!iso) return "";
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return iso;
  const h = match[1] ? `${match[1]}h ` : "";
  const m = match[2] ? `${match[2]} min` : "";
  return (h + m).trim();
}

function findRecipeInJsonLd(data) {
  if (!data) return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const r = findRecipeInJsonLd(item);
      if (r) return r;
    }
  }
  const type = data["@type"];
  if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) return data;
  if (data["@graph"]) return findRecipeInJsonLd(data["@graph"]);
  return null;
}

function flattenInstructions(instructions) {
  const steps = [];
  for (const item of (instructions || [])) {
    if (typeof item === "string") {
      if (item.trim()) steps.push(item.trim());
    } else if (item["@type"] === "HowToStep" || (item.text && !item.itemListElement)) {
      const text = item.text || item.name || "";
      if (text.trim()) steps.push(text.trim());
    } else if (item.itemListElement) {
      // HowToSection — keep its name as a section heading, then its steps
      const name = (item.name || "").trim();
      if (name) steps.push({ section: name });
      steps.push(...flattenInstructions(item.itemListElement));
    } else {
      const text = item.text || "";
      if (text.trim()) steps.push(text.trim());
    }
  }
  return steps;
}

function parseRecipeJsonLd(recipe, sourceUrl) {
  const photos = recipe.image;
  const photoUrl = Array.isArray(photos)
    ? (typeof photos[0] === "string" ? photos[0] : photos[0]?.url || "")
    : (typeof photos === "string" ? photos : photos?.url || "");

  const ingredients = (recipe.recipeIngredient || []).map(s => {
    s = String(s).trim();
    // Some sites embed group headings as ingredient strings, e.g. "For the sauce:"
    if (s.endsWith(":") && s.length <= 40 && !/^\d/.test(s)) {
      return { section: s.slice(0, -1).trim() };
    }
    // Parse leading quantity: mixed numbers (2 1/4), fractions (1/2), decimals (1.5), integers (4)
    const m = s.match(/^(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?(?:\/\d+)?)\s*/);
    if (m) return { qty: m[1].trim(), name: s.slice(m[0].length).trim(), note: "" };
    return { qty: "", name: s, note: "" };
  });

  const steps = flattenInstructions(recipe.recipeInstructions);

  let servings = recipe.recipeYield || "";
  if (Array.isArray(servings)) servings = servings[0];

  return {
    name: recipe.name || "",
    source: sourceUrl,
    photoUrl: photoUrl || "",
    rating: 0,
    prepTime: parseDuration(recipe.prepTime),
    cookTime: parseDuration(recipe.cookTime || recipe.totalTime),
    servings: String(servings),
    ingredients: ingredients.length ? ingredients : [{ ...EMPTY_INGREDIENT }],
    steps: steps.length ? steps : [""],
    notes: recipe.description || "",
  };
}

// Parse WPRM ingredient HTML, preferring the metric (unit-system-2) container when present.
// WPRM renders both unit systems in the HTML (one hidden); we pick metric first.
// Returns null if no WPRM ingredient elements are found.
function parseWprmIngredients(doc) {
  // WPRM wraps each unit system in a block with a class like
  // "wprm-recipe-block-container-columns-unit-system-2".
  // Prefer that (metric) container; fall back to the unit-system-1 container,
  // then fall back to any ingredient list.  Scoping the query to a specific
  // container also avoids duplicates when both systems are rendered.
  const metricContainer  = doc.querySelector("[class*='unit-system-2']");
  const primaryContainer = doc.querySelector("[class*='unit-system-1']");
  const container = metricContainer ?? primaryContainer ?? doc;

  if (!container.querySelector("li.wprm-recipe-ingredient")) return null;

  // WPRM wraps each ingredient group ("Sauce", "Filling", …) in its own
  // container with an optional .wprm-recipe-group-name heading.
  const groups = container.querySelectorAll(".wprm-recipe-ingredient-group");
  if (!groups.length) {
    return Array.from(container.querySelectorAll("li.wprm-recipe-ingredient")).map(parseWprmIngredient);
  }

  const result = [];
  groups.forEach(group => {
    const items = group.querySelectorAll("li.wprm-recipe-ingredient");
    if (!items.length) return;
    const name = (group.querySelector(".wprm-recipe-group-name")?.textContent || "").trim();
    if (name) result.push({ section: name });
    items.forEach(li => result.push(parseWprmIngredient(li)));
  });
  return result;
}

function parseWprmIngredient(li) {
  const text = sel => (li.querySelector(sel)?.textContent || "").trim();
  const qty  = text(".wprm-recipe-ingredient-amount");
  const unit = text(".wprm-recipe-ingredient-unit");
  const name = text(".wprm-recipe-ingredient-name");
  const note = text(".wprm-recipe-ingredient-notes, .wprm-recipe-ingredient-comment");
  return { qty, name: [unit, name].filter(Boolean).join(" "), note };
}

// Extract WPRM recipe notes and format as a numbered list.
// Returns null when no notes block is present.
function parseWprmNotes(doc) {
  const container = doc.querySelector(".wprm-recipe-notes-container, .wprm-recipe-notes");
  if (!container) return null;

  const listItems = Array.from(container.querySelectorAll("li"))
    .map(li => li.textContent.trim()).filter(Boolean);
  if (listItems.length) {
    return listItems.map((t, i) => `${i + 1}. ${t}`).join("\n");
  }

  // Fall back to newline-separated text blocks (some WPRM templates use <p> or plain text)
  const blocks = Array.from(container.querySelectorAll("p"))
    .map(p => p.textContent.trim()).filter(Boolean);
  if (blocks.length) {
    return blocks.map((t, i) => `${i + 1}. ${t}`).join("\n");
  }

  const text = container.textContent.trim();
  return text || null;
}

async function fetchImportedHtml(url) {
  const res = await fetch(`/api/import?url=${encodeURIComponent(url)}`);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || "Could not fetch page. Try again in a bit, or copy the details manually.");
  }
  return data.html;
}

async function importRecipeFromUrl(url) {
  const html = await fetchImportedHtml(url);

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');

  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent);
      const recipe = findRecipeInJsonLd(data);
      if (recipe) {
        const parsed = parseRecipeJsonLd(recipe, url);
        // WPRM HTML gives us pre-split amount/unit/name and metric values;
        // prefer it over the combined JSON-LD ingredient strings.
        const wprmIngredients = parseWprmIngredients(doc);
        if (wprmIngredients?.length) parsed.ingredients = wprmIngredients;
        const wprmNotes = parseWprmNotes(doc);
        if (wprmNotes) parsed.notes = wprmNotes;
        return parsed;
      }
    } catch {}
  }
  throw new Error("No recipe data found on this page. Try copying the details manually.");
}

// ── Shared styles ──────────────────────────────────────────

const fieldStyle = {
  width: "100%", padding: "10px 14px", fontSize: 15, border: "1.5px solid #e8e8e8",
  borderRadius: 10, outline: "none", fontFamily: "inherit", boxSizing: "border-box",
};
const labelStyle = {
  fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: 1,
};

// ── Star Rating ────────────────────────────────────────────

function StarRating({ value, onChange, size = 20 }) {
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <span key={n}
          onClick={onChange ? () => onChange(n === value ? 0 : n) : undefined}
          style={{ fontSize: size, cursor: onChange ? "pointer" : "default",
            color: n <= value ? "#f5b100" : "#ddd", userSelect: "none" }}>★</span>
      ))}
    </div>
  );
}

// ── Recipe Card (grid) ─────────────────────────────────────

function RecipeCard({ recipe, onClick }) {
  const hostname = (() => {
    try { return new URL(recipe.source).hostname.replace("www.", ""); } catch { return recipe.source; }
  })();
  return (
    <div onClick={() => onClick(recipe)}
      style={{ background: "#fff", borderRadius: 12, overflow: "hidden",
        boxShadow: "0 2px 10px rgba(0,0,0,0.07)", cursor: "pointer" }}>
      <div style={{ height: 130, background: "#e8f4fb", display: "flex",
        alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {recipe.photoUrl
          ? <img src={recipe.photoUrl} alt={recipe.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 48 }}>🍽️</span>}
      </div>
      <div style={{ padding: "10px 12px 12px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#1a1a2e", marginBottom: 3,
          lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {recipe.name}
        </div>
        {recipe.source && (
          <div style={{ fontSize: 11, color: "#aaa", marginBottom: 4,
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {hostname}
          </div>
        )}
        {recipe.rating > 0 && <StarRating value={recipe.rating} size={12} />}
      </div>
    </div>
  );
}

// ── Recipe Detail ──────────────────────────────────────────

// Heading for an ingredient/step section ("Sauce", "Filling", …). Optional
// children (e.g. a checkbox) render before the title.
function SectionHeading({ title, onClick, children }) {
  return (
    <div onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 0 8px",
        borderBottom: "2px solid #e8f6fd", cursor: onClick ? "pointer" : "default",
        userSelect: "none", marginBottom: 4 }}>
      {children}
      <span style={{ fontSize: 13, fontWeight: 800, color: "#1aaae0",
        textTransform: "uppercase", letterSpacing: 0.8 }}>{title}</span>
    </div>
  );
}

function RecipeDetail({ recipe, onEdit, onDelete, onAddToList }) {
  const [tab, setTab] = useState("ingredients");
  const ingredients = recipe.ingredients || [];
  const steps = recipe.steps || [];
  const ingredientGroups = groupBySection(ingredients).filter(g => g.entries.length);
  const stepGroups = groupBySection(steps).filter(g => g.entries.length);
  // Positions of real ingredients (not section headings) in the stored array.
  const ingredientIdx = ingredients.flatMap((ing, i) => (isSection(ing) ? [] : [i]));

  const [checked, setChecked] = useState(() => new Set(ingredientIdx));

  // Checks every index in `idxs`, or unchecks them all if they're already all checked.
  const toggleMany = idxs => setChecked(prev => {
    const next = new Set(prev);
    const allOn = idxs.every(i => prev.has(i));
    idxs.forEach(i => (allOn ? next.delete(i) : next.add(i)));
    return next;
  });
  const toggleIngredient = i => toggleMany([i]);
  const allChecked = checked.size === ingredientIdx.length;
  const toggleAll = () => toggleMany(ingredientIdx);

  // The row's onClick handles toggling; the checkbox itself ignores pointer
  // events so a tap on it doesn't toggle twice (onChange + bubbled click).
  const checkboxStyle = { width: 17, height: 17, flexShrink: 0, accentColor: "#1aaae0", pointerEvents: "none" };

  const tabBtn = (t, label) => (
    <button onClick={() => setTab(t)} style={{ flex: 1, padding: "11px 4px", background: "none",
      border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit",
      color: tab === t ? "#1aaae0" : "#888",
      borderBottom: tab === t ? "2px solid #1aaae0" : "2px solid transparent" }}>
      {label}
    </button>
  );

  const hostname = (() => {
    try { return new URL(recipe.source).hostname.replace("www.", ""); } catch { return recipe.source; }
  })();

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {/* Photo */}
      {recipe.photoUrl
        ? <div style={{ height: 220, overflow: "hidden" }}>
            <img src={recipe.photoUrl} alt={recipe.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        : <div style={{ height: 100, background: "linear-gradient(135deg,#e8f4fb,#c8e8f5)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56 }}>🍽️</div>
      }

      <div style={{ background: "#fff", padding: "16px 20px 0" }}>
        {/* Title */}
        <div style={{ fontSize: 21, fontWeight: 800, color: "#1a1a2e", lineHeight: 1.3, marginBottom: 4 }}>
          {recipe.name}
        </div>
        {recipe.source && (
          <div style={{ fontSize: 12, color: "#aaa", marginBottom: 10 }}>
            {recipe.source.startsWith("http")
              ? <a href={recipe.source} target="_blank" rel="noreferrer"
                  style={{ color: "#1aaae0" }}>{hostname}</a>
              : recipe.source}
          </div>
        )}
        {recipe.rating > 0 && <div style={{ marginBottom: 12 }}><StarRating value={recipe.rating} size={20} /></div>}

        {/* Meta */}
        {(recipe.prepTime || recipe.cookTime || recipe.servings) && (
          <div style={{ display: "flex", borderTop: "1px solid #f0f0f0",
            borderBottom: "1px solid #f0f0f0", padding: "10px 0", marginBottom: 0 }}>
            {[["PREP", recipe.prepTime], ["COOK", recipe.cookTime], ["SERVES", recipe.servings]]
              .filter(([, v]) => v)
              .map(([label, val]) => (
                <div key={label} style={{ flex: 1, textAlign: "center" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", letterSpacing: 0.5 }}>{label}</div>
                  <div style={{ fontSize: 14, color: "#333", marginTop: 3 }}>{val}</div>
                </div>
              ))}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: 8, padding: "10px 0" }}>
          <button onClick={onEdit}
            style={{ flex: 1, padding: "9px", background: "none", border: "1.5px solid #1aaae0",
              color: "#1aaae0", borderRadius: 10, fontWeight: 700, fontSize: 13,
              cursor: "pointer", fontFamily: "inherit" }}>✏️ Edit</button>
          <button onClick={() => { if (window.confirm(`Delete "${recipe.name}"?`)) onDelete(recipe.id); }}
            style={{ flex: 1, padding: "9px", background: "none", border: "1.5px solid #e53935",
              color: "#e53935", borderRadius: 10, fontWeight: 700, fontSize: 13,
              cursor: "pointer", fontFamily: "inherit" }}>🗑️ Delete</button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid #f0f0f0", marginTop: 4 }}>
          {tabBtn("ingredients", "Ingredients")}
          {tabBtn("steps", "Steps")}
          {tabBtn("notes", "Notes")}
        </div>
      </div>

      {/* Tab content */}
      <div style={{ background: "#fff", padding: "16px 20px", minHeight: 160 }}>
        {tab === "ingredients" && (
          <>
            {/* Select-all toggle */}
            {ingredientIdx.length > 0 && (
              <div onClick={toggleAll}
                style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 10,
                  borderBottom: "1px solid #ececec", cursor: "pointer", userSelect: "none" }}>
                <input type="checkbox" checked={allChecked} readOnly tabIndex={-1} style={checkboxStyle} />
                <span style={{ fontSize: 12, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: 0.8 }}>
                  {allChecked ? "Deselect all" : "Select all"}
                </span>
              </div>
            )}

            {ingredientGroups.map((group, gi) => {
              const groupIdx = group.entries.map(e => e.index);
              const groupOn = groupIdx.every(i => checked.has(i));
              return (
                <div key={gi}>
                  {group.title && (
                    <SectionHeading title={group.title} onClick={() => toggleMany(groupIdx)}>
                      <input type="checkbox" checked={groupOn} readOnly tabIndex={-1} style={checkboxStyle} />
                    </SectionHeading>
                  )}
                  {group.entries.map(({ entry: ing, index: i }) => (
                    <div key={i} onClick={() => toggleIngredient(i)}
                      style={{ padding: "10px 0", borderBottom: "1px solid #f5f5f5",
                        display: "flex", gap: 12, alignItems: "center", cursor: "pointer",
                        opacity: checked.has(i) ? 1 : 0.38 }}>
                      <input type="checkbox" checked={checked.has(i)} readOnly tabIndex={-1} style={checkboxStyle} />
                      <div style={{ width: 40, textAlign: "right", fontSize: 14, fontWeight: 700,
                        color: "#333", flexShrink: 0 }}>{ing.qty || "–"}</div>
                      <div>
                        <div style={{ fontSize: 15, color: "#1a1a2e" }}>{ing.name}</div>
                        {ing.note && <div style={{ fontSize: 12, color: "#999", fontStyle: "italic" }}>{ing.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}

            {ingredientIdx.length > 0 && (
              <button
                onClick={() => onAddToList(ingredients.filter((_, i) => checked.has(i)))}
                disabled={checked.size === 0}
                style={{ width: "100%", marginTop: 16, padding: "12px", background: checked.size === 0 ? "#f0f0f0" : "#e8f6fd",
                  color: checked.size === 0 ? "#bbb" : "#1aaae0", border: "none", borderRadius: 10, fontWeight: 700,
                  fontSize: 14, cursor: checked.size === 0 ? "default" : "pointer", fontFamily: "inherit" }}>
                {checked.size === 0
                  ? "Select ingredients to add"
                  : `+ Add ${allChecked ? "all" : checked.size} ingredient${checked.size !== 1 ? "s" : ""} to grocery list`}
              </button>
            )}
          </>
        )}

        {tab === "steps" && (
          stepGroups.length === 0
            ? <div style={{ color: "#ccc" }}>No steps added.</div>
            : stepGroups.map((group, gi) => (
                <div key={gi}>
                  {group.title && <SectionHeading title={group.title} />}
                  {group.entries.map(({ entry: step, index }, n) => (
                    <div key={index} style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#1a1a2e", marginBottom: 6 }}>
                        Step {n + 1}
                      </div>
                      <div style={{ fontSize: 15, color: "#333", lineHeight: 1.6 }}>{step}</div>
                    </div>
                  ))}
                </div>
              ))
        )}

        {tab === "notes" && (
          <div style={{ fontSize: 15, color: "#333", lineHeight: 1.7 }}>
            {recipe.notes
              ? recipe.notes.split("\n").map((line, i) => (
                  <div key={i} style={{ marginBottom: line.trim() ? 8 : 2 }}>{line}</div>
                ))
              : <span style={{ color: "#ccc" }}>No notes.</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Recipe Form ────────────────────────────────────────────

const DEFAULT_FORM = {
  name: "", source: "", photoUrl: "", rating: 0,
  prepTime: "", cookTime: "", servings: "",
  ingredients: [{ ...EMPTY_INGREDIENT }],
  steps: [""],
  notes: "",
};

const smallBtn = {
  background: "#e8f6fd", border: "none", color: "#1aaae0", borderRadius: 14,
  padding: "5px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
};

const iconBtn = disabled => ({
  background: "none", border: "none", color: disabled ? "#e4e4e4" : "#aaa",
  fontSize: 16, cursor: disabled ? "default" : "pointer", padding: "0 3px", flexShrink: 0,
});

// Editable section heading row used in both the ingredients and steps lists.
function SectionEditRow({ value, onChange, onMove, canMoveUp, canMoveDown, onRemove }) {
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center", margin: "16px 0 8px" }}>
      <input value={value} onChange={e => onChange(e.target.value)}
        placeholder="Section name, e.g. Sauce"
        style={{ ...fieldStyle, flex: 1, fontWeight: 700, color: "#1aaae0",
          background: "#f8fcfe", borderColor: "#c8e8f5" }} />
      <button onClick={() => onMove(-1)} disabled={!canMoveUp} style={iconBtn(!canMoveUp)}
        title="Move section up">↑</button>
      <button onClick={() => onMove(1)} disabled={!canMoveDown} style={iconBtn(!canMoveDown)}
        title="Move section down">↓</button>
      <button onClick={onRemove} style={{ ...iconBtn(false), color: "#ccc", fontSize: 20 }}
        title="Remove section">×</button>
    </div>
  );
}

// Drop section headings left blank so they don't save as empty groups.
const stripBlankSections = list =>
  (list || []).filter(entry => !isSection(entry) || entry.section.trim());

function RecipeForm({ initial, onSave, user }) {
  const [form, setForm] = useState(initial || DEFAULT_FORM);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }));

  // Generic helpers for the "ingredients" and "steps" arrays.
  const updateList = (field, fn) => setForm(f => ({ ...f, [field]: fn(f[field]) }));
  const setEntry = (field, i, val) => updateList(field, list => list.map((e, j) => (j === i ? val : e)));
  const appendEntries = (field, ...entries) => updateList(field, list => [...list, ...entries]);
  const removeEntry = (field, i) => updateList(field, list => list.filter((_, j) => j !== i));
  const moveEntry = (field, i, dir) => updateList(field, list => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const setIngredient = (i, field, val) =>
    updateList("ingredients", list => list.map((ing, j) => (j === i ? { ...ing, [field]: val } : ing)));
  const addIngredient = () => appendEntries("ingredients", { ...EMPTY_INGREDIENT });
  const addIngredientSection = () => appendEntries("ingredients", { section: "" }, { ...EMPTY_INGREDIENT });

  const addStep = () => appendEntries("steps", "");
  const addStepSection = () => appendEntries("steps", { section: "" }, "");
  const stepNums = stepNumbers(form.steps);

  const sectionRow = (field, list, entry, i) => (
    <SectionEditRow key={i}
      value={entry.section}
      onChange={val => setEntry(field, i, { section: val })}
      onMove={dir => moveEntry(field, i, dir)}
      canMoveUp={i > 0}
      canMoveDown={i < list.length - 1}
      onRemove={() => removeEntry(field, i)} />
  );

  const handleImport = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    setImportError("");
    try {
      const data = await importRecipeFromUrl(importUrl.trim());
      setForm(data);
      setShowImport(false);
      setImportUrl("");
    } catch (e) {
      setImportError(e.message);
    } finally {
      setImporting(false);
    }
  };

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        ...form,
        ingredients: stripBlankSections(form.ingredients),
        steps: stripBlankSections(form.steps),
      });
    } finally { setSaving(false); }
  };

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      <div style={{ background: "#fff", padding: "16px 20px" }}>

        {/* Import */}
        <button onClick={() => setShowImport(s => !s)}
          style={{ width: "100%", padding: "11px", background: "#e8f6fd", color: "#1aaae0",
            border: "1.5px dashed #1aaae0", borderRadius: 10, fontWeight: 700, fontSize: 14,
            cursor: "pointer", fontFamily: "inherit", marginBottom: 20 }}>
          🔗 Import from website URL
        </button>

        {showImport && (
          <div style={{ background: "#f8fcfe", border: "1.5px solid #c8e8f5", borderRadius: 12,
            padding: "14px", marginBottom: 20 }}>
            <div style={{ fontSize: 12, color: "#555", marginBottom: 8, lineHeight: 1.5 }}>
              Paste a recipe URL — works with RecipeTinEats, Taste, AllRecipes, and most recipe sites that use schema.org markup.
            </div>
            <input value={importUrl} onChange={e => setImportUrl(e.target.value)}
              placeholder="https://www.recipetineats.com/..."
              onKeyDown={e => e.key === "Enter" && handleImport()}
              style={{ ...fieldStyle, marginBottom: 8 }} />
            {importError && (
              <div style={{ fontSize: 12, color: "#e53935", marginBottom: 8, lineHeight: 1.4 }}>{importError}</div>
            )}
            <button onClick={handleImport} disabled={importing || !importUrl.trim()}
              style={{ width: "100%", padding: "10px", background: importing ? "#c8e8f5" : "#1aaae0",
                color: "#fff", border: "none", borderRadius: 10, fontWeight: 700,
                fontSize: 14, cursor: importing ? "default" : "pointer", fontFamily: "inherit" }}>
              {importing ? "Importing…" : "Import Recipe"}
            </button>
          </div>
        )}

        {/* Name */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Recipe Name *</label>
          <input value={form.name} onChange={e => set("name", e.target.value)}
            placeholder="e.g. Cast Iron Skillet Salmon"
            style={{ ...fieldStyle, marginTop: 5 }} />
        </div>

        {/* Source */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Source / URL</label>
          <input value={form.source} onChange={e => set("source", e.target.value)}
            placeholder="e.g. RecipeTinEats or https://..."
            style={{ ...fieldStyle, marginTop: 5 }} />
        </div>

        {/* Photo URL */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Photo URL</label>
          <input value={form.photoUrl} onChange={e => set("photoUrl", e.target.value)}
            placeholder="https://..."
            style={{ ...fieldStyle, marginTop: 5 }} />
          {form.photoUrl && (
            <img src={form.photoUrl} alt="" onError={e => { e.target.style.display = "none"; }}
              style={{ width: "100%", height: 140, objectFit: "cover", borderRadius: 8, marginTop: 8 }} />
          )}
        </div>

        {/* Rating */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Rating</label>
          <div style={{ marginTop: 8 }}>
            <StarRating value={form.rating} onChange={v => set("rating", v)} size={28} />
          </div>
        </div>

        {/* Timing + Servings */}
        <div style={{ display: "flex", gap: 10, marginBottom: 4 }}>
          {[["Prep Time", "prepTime", "20 mins"], ["Cook Time", "cookTime", "30 mins"], ["Servings", "servings", "4"]].map(([label, field, ph]) => (
            <div key={field} style={{ flex: 1 }}>
              <label style={labelStyle}>{label}</label>
              <input value={form[field]} onChange={e => set(field, e.target.value)}
                placeholder={ph}
                style={{ ...fieldStyle, marginTop: 5, padding: "10px 8px", fontSize: 13 }} />
            </div>
          ))}
        </div>
      </div>

      {/* Ingredients */}
      <div style={{ background: "#fff", padding: "16px 20px", marginTop: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={labelStyle}>Ingredients</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={addIngredientSection} style={smallBtn}>+ Section</button>
            <button onClick={addIngredient} style={smallBtn}>+ Ingredient</button>
          </div>
        </div>
        {form.ingredients.map((ing, i) => isSection(ing) ? sectionRow("ingredients", form.ingredients, ing, i) : (
          <div key={i} style={{ display: "flex", gap: 6, marginBottom: 8, alignItems: "center" }}>
            <input value={ing.qty} onChange={e => setIngredient(i, "qty", e.target.value)}
              placeholder="Qty"
              style={{ ...fieldStyle, width: 56, flexShrink: 0, padding: "10px 6px",
                fontSize: 13, textAlign: "center" }} />
            <input value={ing.name} onChange={e => setIngredient(i, "name", e.target.value)}
              placeholder="Ingredient"
              style={{ ...fieldStyle, flex: 1, fontSize: 14 }} />
            <input value={ing.note} onChange={e => setIngredient(i, "note", e.target.value)}
              placeholder="Note"
              style={{ ...fieldStyle, width: 72, flexShrink: 0, padding: "10px 6px",
                fontSize: 12, color: "#888" }} />
            {form.ingredients.length > 1 && (
              <button onClick={() => removeEntry("ingredients", i)}
                style={{ background: "none", border: "none", color: "#ccc",
                  fontSize: 20, cursor: "pointer", padding: "0 2px", flexShrink: 0 }}>×</button>
            )}
          </div>
        ))}
      </div>

      {/* Steps */}
      <div style={{ background: "#fff", padding: "16px 20px", marginTop: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={labelStyle}>Steps</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={addStepSection} style={smallBtn}>+ Section</button>
            <button onClick={addStep} style={smallBtn}>+ Step</button>
          </div>
        </div>
        {form.steps.map((step, i) => isSection(step) ? sectionRow("steps", form.steps, step, i) : (
          <div key={i} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#1aaae0" }}>Step {stepNums[i]}</span>
              {form.steps.length > 1 && (
                <button onClick={() => removeEntry("steps", i)}
                  style={{ background: "none", border: "none", color: "#bbb",
                    fontSize: 12, cursor: "pointer", padding: 0, fontFamily: "inherit" }}>Remove</button>
              )}
            </div>
            <textarea value={step} onChange={e => setEntry("steps", i, e.target.value)}
              placeholder={`Describe step ${stepNums[i]}…`} rows={2}
              style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.5 }} />
          </div>
        ))}
      </div>

      {/* Notes */}
      <div style={{ background: "#fff", padding: "16px 20px", marginTop: 10 }}>
        <label style={labelStyle}>Notes</label>
        <textarea value={form.notes} onChange={e => set("notes", e.target.value)}
          placeholder="Any tips, variations, or extra notes…" rows={3}
          style={{ ...fieldStyle, marginTop: 8, resize: "vertical", lineHeight: 1.5 }} />
      </div>

      {/* Save */}
      <div style={{ padding: "16px 20px 40px" }}>
        <button onClick={handleSave} disabled={saving || !form.name.trim()}
          style={{ width: "100%", padding: "14px",
            background: form.name.trim() ? "#1aaae0" : "#c8e8f5", color: "#fff",
            border: "none", borderRadius: 12, fontWeight: 700, fontSize: 16,
            cursor: form.name.trim() ? "pointer" : "default", fontFamily: "inherit" }}>
          {saving ? "Saving…" : initial?.id ? "Save Changes" : "Add Recipe"}
        </button>
      </div>
    </div>
  );
}

// ── Pantry Search ───────────────────────────────────────────

function scorePantry(recipe, items) {
  const ingText = (recipe.ingredients || [])
    .filter(i => !isSection(i))
    .map(i => (i.name || "").toLowerCase())
    .join("\n");
  const matched = items.filter(p => ingText.includes(p));
  return { count: matched.length, matched };
}

function PantrySearch({ recipes, pantryItems, setPantryItems, onSelectRecipe }) {
  const [input, setInput] = useState("");

  const addItem = () => {
    const v = input.trim().toLowerCase();
    if (v && !pantryItems.includes(v)) setPantryItems(prev => [...prev, v]);
    setInput("");
  };

  const scored = recipes
    .map(r => ({ recipe: r, ...scorePantry(r, pantryItems) }))
    .sort((a, b) => b.count - a.count);

  const withMatch    = scored.filter(s => s.count > 0);
  const withoutMatch = scored.filter(s => s.count === 0);

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {/* Ingredient input */}
      <div style={{ background: "#fff", padding: "14px 16px 16px", marginBottom: 2 }}>
        <div style={labelStyle}>Ingredients you have</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addItem(); } }}
            placeholder="e.g. chicken, spinach, lemon…"
            style={{ ...fieldStyle, flex: 1 }} />
          <button onClick={addItem} disabled={!input.trim()}
            style={{ padding: "10px 16px", background: input.trim() ? "#1aaae0" : "#c8e8f5",
              color: "#fff", border: "none", borderRadius: 10, fontWeight: 700,
              cursor: input.trim() ? "pointer" : "default", fontFamily: "inherit", flexShrink: 0 }}>
            Add
          </button>
        </div>

        {pantryItems.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
            {pantryItems.map(item => (
              <span key={item}
                style={{ background: "#e8f6fd", color: "#1aaae0", borderRadius: 20,
                  padding: "4px 8px 4px 12px", fontSize: 13, fontWeight: 600,
                  display: "inline-flex", alignItems: "center", gap: 5 }}>
                {item}
                <button onClick={() => setPantryItems(prev => prev.filter(i => i !== item))}
                  style={{ background: "none", border: "none", color: "#1aaae0",
                    cursor: "pointer", padding: 0, fontSize: 16, lineHeight: 1, fontFamily: "inherit" }}>×</button>
              </span>
            ))}
            <button onClick={() => setPantryItems([])}
              style={{ background: "none", border: "none", color: "#bbb",
                fontSize: 12, cursor: "pointer", padding: "4px 6px", fontFamily: "inherit" }}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {pantryItems.length === 0 ? (
        <div style={{ textAlign: "center", padding: "50px 24px", color: "#bbb", fontSize: 14, lineHeight: 1.6 }}>
          Add ingredients above to find recipes that use them.
        </div>
      ) : withMatch.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 24px", color: "#bbb", fontSize: 14, lineHeight: 1.6 }}>
          None of your recipes use those ingredients.<br />Try different keywords.
        </div>
      ) : (
        <div style={{ padding: "8px 14px 16px" }}>
          {withMatch.map(({ recipe, count, matched }) => (
            <div key={recipe.id} onClick={() => onSelectRecipe(recipe)}
              style={{ background: "#fff", borderRadius: 12, marginBottom: 10,
                boxShadow: "0 1px 5px rgba(0,0,0,0.06)", cursor: "pointer",
                display: "flex", gap: 12, padding: "12px 14px", alignItems: "center" }}>
              {recipe.photoUrl
                ? <img src={recipe.photoUrl} alt=""
                    style={{ width: 56, height: 56, borderRadius: 8, objectFit: "cover", flexShrink: 0 }} />
                : <div style={{ width: 56, height: 56, borderRadius: 8, background: "#e8f4fb",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 28, flexShrink: 0 }}>🍽️</div>
              }
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1a1a2e", marginBottom: 5,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {recipe.name}
                </div>
                <div style={{ display: "inline-flex", alignItems: "center",
                  background: count >= 3 ? "#e6f9f0" : count >= 2 ? "#e8f6fd" : "#f5f5f5",
                  color: count >= 3 ? "#1a9e5c" : count >= 2 ? "#1aaae0" : "#888",
                  borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 700, marginBottom: 5 }}>
                  {count} {count === 1 ? "ingredient" : "ingredients"} matched
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {matched.map(m => (
                    <span key={m} style={{ fontSize: 11, color: "#666", background: "#f0f0f0",
                      borderRadius: 10, padding: "2px 7px" }}>{m}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}

          {withoutMatch.length > 0 && (
            <div style={{ marginTop: 4, paddingTop: 14, borderTop: "1px solid #ececec" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#ccc",
                textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>
                No matching ingredients
              </div>
              {withoutMatch.map(({ recipe }) => (
                <div key={recipe.id} onClick={() => onSelectRecipe(recipe)}
                  style={{ background: "#fff", borderRadius: 10, marginBottom: 8,
                    boxShadow: "0 1px 4px rgba(0,0,0,0.04)", cursor: "pointer", opacity: 0.45,
                    display: "flex", gap: 10, padding: "10px 12px", alignItems: "center" }}>
                  {recipe.photoUrl
                    ? <img src={recipe.photoUrl} alt=""
                        style={{ width: 40, height: 40, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />
                    : <div style={{ width: 40, height: 40, borderRadius: 6, background: "#e8f4fb",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 22, flexShrink: 0 }}>🍽️</div>
                  }
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#1a1a2e",
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {recipe.name}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Bottom Nav ─────────────────────────────────────────────

function BottomNav({ activePage, onNavigate }) {
  return (
    <div style={{ display: "flex", background: "#fff", borderTop: "1px solid #e8e8e8",
      position: "sticky", bottom: 0, padding: "6px 8px 8px" }}>
      {[["Lists", "☰"], ["Recipes", "🍴"], ["Meal Plan", "📅"], ["Settings", "⚙️"]].map(([tab, icon]) => {
        const isActive = activePage === tab.toLowerCase();
        return (
          <button key={tab} onClick={() => onNavigate(tab.toLowerCase())}
            style={{ flex: 1, background: "none", border: "none", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              padding: 0, opacity: isActive ? 1 : 0.35 }}>
            <div style={{ background: isActive ? "#e8f6fd" : "transparent",
              borderRadius: 12, padding: "5px 18px", transition: "background 0.15s" }}>
              <span style={{ fontSize: 20, display: "block" }}>{icon}</span>
            </div>
            <span style={{ fontSize: 10, fontWeight: 700,
              color: isActive ? "#1aaae0" : "#888" }}>{tab}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────

export default function RecipesPage({ user, onNavigate, activePage, activeListId,
  initialRecipeId, onInitialRecipeHandled }) {
  const { recipes, loading, addRecipe, updateRecipe, deleteRecipe } = useRecipes();
  const { addItem, persistedLearned } = useGroceryList(activeListId);

  const [view, setView] = useState("list"); // "list" | "detail" | "form" | "pantry"
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [fromView, setFromView] = useState("list");
  const [pantryItems, setPantryItems] = useState([]);

  // Deep-link: open a specific recipe (e.g. tapped from the Meal Plan tab).
  useEffect(() => {
    if (!initialRecipeId || loading) return;
    const recipe = recipes.find(r => r.id === initialRecipeId);
    if (recipe) { setFromView("list"); setSelected(recipe); setView("detail"); }
    onInitialRecipeHandled?.();
  }, [initialRecipeId, loading, recipes, onInitialRecipeHandled]);

  const filtered = recipes.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase())
  );

  const openDetail = recipe => { setFromView(view); setSelected(recipe); setView("detail"); };
  const openEdit = () => setView("form");
  const openNew = () => { setSelected(null); setView("form"); };

  const handleBack = () => {
    if (view === "pantry") { setView("list"); return; }
    if (view === "form" && selected?.id) { setView("detail"); return; }
    if (view === "detail") { setView(fromView); return; }
    setView("list");
  };

  const handleDelete = async id => {
    await deleteRecipe(id);
    setView("list");
  };

  const handleSave = async form => {
    if (selected?.id) {
      await updateRecipe(selected.id, form);
      setSelected({ ...selected, ...form });
      setView("detail");
    } else {
      await addRecipe(form, user);
      setView("list");
    }
  };

  const handleAddToList = ingredients => {
    ingredients.forEach(ing => {
      if (isSection(ing) || !ing.name?.trim()) return;
      addItem({
        name: ing.name.trim(),
        category: guessCategory(ing.name, persistedLearned),
        note: ing.qty
          ? `${ing.qty}${ing.note ? ", " + ing.note : ""}`
          : ing.note || "",
        emoji: "",
      }, user);
    });
    onNavigate("lists");
  };

  const title = view === "form"
    ? (selected?.id ? "Edit Recipe" : "New Recipe")
    : view === "detail" ? "Recipe Details"
    : view === "pantry" ? "Find by Ingredients"
    : "Recipes";

  return (
    <div style={{ width: "100%", margin: "0 auto", minHeight: "100vh", background: "#f0f2f5",
      fontFamily: "'Helvetica Neue',Arial,sans-serif", display: "flex", flexDirection: "column",
      boxShadow: "0 0 40px rgba(0,0,0,0.08)" }}>

      {/* Header */}
      <div style={{ background: "linear-gradient(135deg,#1aaae0 0%,#0e8ab8 100%)",
        padding: "16px 16px 14px", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {view !== "list" && (
            <button onClick={handleBack}
              style={{ background: "none", border: "none", color: "#fff",
                fontSize: 22, cursor: "pointer", padding: "0 6px 0 0", lineHeight: 1 }}>←</button>
          )}
          <div style={{ flex: 1, fontSize: 17, fontWeight: 700 }}>{title}</div>
          {view === "list" && (
            <>
              <button onClick={() => { setShowSearch(s => !s); if (showSearch) setSearch(""); }}
                style={{ background: "none", border: "none", color: "#fff",
                  fontSize: 20, cursor: "pointer", padding: 4 }}>🔍</button>
              <button onClick={openNew}
                style={{ background: "none", border: "none", color: "#fff",
                  fontSize: 26, cursor: "pointer", padding: 4, lineHeight: 1 }}>+</button>
              <button onClick={() => setView("pantry")}
                style={{ background: "none", border: "none", color: "#fff",
                  fontSize: 20, cursor: "pointer", padding: 4 }} title="Find by ingredients">🥦</button>
            </>
          )}
        </div>
        {view === "list" && showSearch && (
          <input value={search} onChange={e => setSearch(e.target.value)} autoFocus
            placeholder="Search recipes…"
            style={{ marginTop: 10, width: "100%", padding: "9px 14px", borderRadius: 20,
              border: "none", fontSize: 14, outline: "none", fontFamily: "inherit",
              boxSizing: "border-box" }} />
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
        {view === "list" && (
          loading
            ? <div style={{ textAlign: "center", padding: 60, color: "#aaa", fontSize: 15 }}>Loading…</div>
            : filtered.length === 0
              ? <div style={{ textAlign: "center", padding: 60 }}>
                  <div style={{ fontSize: 52, marginBottom: 14 }}>🍽️</div>
                  <div style={{ color: "#aaa", fontSize: 15 }}>
                    {search ? "No recipes match your search." : "No recipes yet — tap + to add one!"}
                  </div>
                </div>
              : <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, padding: 14 }}>
                  {filtered.map(r => <RecipeCard key={r.id} recipe={r} onClick={openDetail} />)}
                </div>
        )}

        {view === "pantry" && (
          <PantrySearch
            recipes={recipes}
            pantryItems={pantryItems}
            setPantryItems={setPantryItems}
            onSelectRecipe={openDetail}
          />
        )}

        {view === "detail" && selected && (
          <RecipeDetail
            recipe={selected}
            onEdit={openEdit}
            onDelete={handleDelete}
            onAddToList={handleAddToList}
          />
        )}

        {view === "form" && (
          <RecipeForm
            initial={selected?.id ? selected : null}
            onSave={handleSave}
            user={user}
          />
        )}
      </div>

      <BottomNav activePage={activePage} onNavigate={onNavigate} />
    </div>
  );
}
