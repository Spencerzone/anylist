// src/components/grocery/AddItemBar.jsx
import { useState } from "react";
import { DEFAULT_CATEGORIES, CAT_ICONS, guessCategory } from "../../lib/categories";
import { ItemModal } from "./ItemModal";
import { COLORS } from "../../lib/theme";

// ── Add Item Bar ──────────────────────────────────────────
export function AddItemBar({
  onAdd,
  items,
  user,
  learnedCategories = {},
  categories = DEFAULT_CATEGORIES,
  onUpdateCategories,
  categoryIcons = {},
  onUpdateCategoryIcons,
}) {
  const [text, setText] = useState("");
  const [modalItem, setModalItem] = useState(null);
  const [suggestions, setSuggestions] = useState([]);

  const handleChange = (val) => {
    setText(val);
    if (val.trim().length > 0) {
      setSuggestions(
        items
          .filter((i) => i.name.toLowerCase().includes(val.toLowerCase()))
          .slice(0, 4),
      );
    } else {
      setSuggestions([]);
    }
  };

  const quickAdd = (name) => {
    onAdd(
      {
        name,
        category: guessCategory(name, learnedCategories),
        note: "",
        emoji: "",
      },
      user,
    );
    setText("");
    setSuggestions([]);
  };

  return (
    <div
      style={{
        padding: "10px 14px",
        background: "#fff",
        borderBottom: "1px solid #ececec",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          background: "#f4f6f8",
          borderRadius: 24,
          padding: "9px 16px",
          gap: 8,
        }}
      >
        <span style={{ color: COLORS.brand, fontSize: 20, lineHeight: 1 }}>+</span>
        <input
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              quickAdd(text.trim());
            }
          }}
          placeholder="Add Item"
          style={{
            border: "none",
            background: "transparent",
            fontSize: 15,
            outline: "none",
            flex: 1,
            fontFamily: "inherit",
            color: "#333",
          }}
        />
        {text.trim() && (
          <button
            onClick={() =>
              setModalItem({
                name: text,
                category: guessCategory(text, learnedCategories),
                note: "",
              })
            }
            style={{
              background: "none",
              border: "none",
              color: COLORS.brand,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              padding: "2px 6px",
              borderRadius: 8,
              whiteSpace: "nowrap",
            }}
          >
            More ›
          </button>
        )}
      </div>

      {text.trim().length > 0 && (
        <div
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            top: "100%",
            background: "#fff",
            borderRadius: 12,
            boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
            zIndex: 100,
            overflow: "hidden",
            border: "1px solid #eee",
          }}
        >
          {/* "Add [typed text]" row — always first */}
          <div
            onMouseDown={() => quickAdd(text.trim())}
            style={{
              padding: "10px 16px",
              cursor: "pointer",
              fontSize: 14,
              borderBottom: "1px solid #f5f5f5",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span
              style={{
                color: COLORS.brand,
                fontSize: 18,
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              +
            </span>
            <div style={{ fontWeight: 600, color: COLORS.brand }}>
              Add {"\u201C"}
              {text.trim()}
              {"\u201D"}
            </div>
          </div>
          {/* Matching suggestions with pencil/edit icons */}
          {suggestions.map((s) => (
            <div
              key={s.id}
              style={{
                padding: "10px 16px",
                fontSize: 14,
                borderBottom: "1px solid #f5f5f5",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                onMouseDown={() => quickAdd(s.name)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flex: 1,
                  minWidth: 0,
                  cursor: "pointer",
                }}
              >
                <span>
                  {categoryIcons[s.category] || CAT_ICONS[s.category]}
                </span>
                <div>
                  <div style={{ fontWeight: 600, color: "#222" }}>{s.name}</div>
                  <div style={{ fontSize: 11, color: "#aaa" }}>
                    {s.category}
                  </div>
                </div>
              </div>
              <button
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setModalItem({
                    name: s.name,
                    category: s.category,
                    note: s.note || "",
                    quantity: s.quantity || "",
                    packageSize: s.packageSize || "",
                  });
                  setText("");
                  setSuggestions([]);
                }}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px 6px",
                  fontSize: 16,
                  color: COLORS.brand,
                  flexShrink: 0,
                  lineHeight: 1,
                }}
                aria-label="Edit before adding"
                title="Edit before adding"
              >
                ✏️
              </button>
            </div>
          ))}
        </div>
      )}

      {modalItem && (
        <ItemModal
          item={modalItem}
          onSave={(newItem, u) => {
            onAdd(newItem, u);
            setText("");
            setModalItem(null);
          }}
          onClose={() => setModalItem(null)}
          user={user}
          categories={categories}
          onUpdateCategories={onUpdateCategories}
          categoryIcons={categoryIcons}
          onUpdateCategoryIcons={onUpdateCategoryIcons}
          items={items}
        />
      )}
    </div>
  );
}
