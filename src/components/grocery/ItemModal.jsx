// src/components/grocery/ItemModal.jsx
import { useState, useRef, useEffect } from "react";
import { DEFAULT_CATEGORIES, CAT_ICONS, guessCategory } from "../../lib/categories";
import { ManageCategoriesModal } from "./ManageCategoriesModal";
import { COLORS, fieldStyle as baseFieldStyle, labelStyle } from "../../lib/theme";

// ── Edit / Add Modal ──────────────────────────────────────
export function ItemModal({
  item,
  onSave,
  onDelete,
  onClose,
  user,
  learnedCategories = {},
  categories = DEFAULT_CATEGORIES,
  onUpdateCategories,
  onUpdateCategoryIcons,
  categoryIcons = {},
  items = [],
}) {
  const [name, setName] = useState(item?.name || "");
  const [category, setCategory] = useState(item?.category || "Other");
  const [note, setNote] = useState(item?.note || "");
  const [quantity, setQuantity] = useState(item?.quantity || "");
  const [packageSize, setPackageSize] = useState(item?.packageSize || "");
  const [showManage, setShowManage] = useState(false);
  const nameRef = useRef();
  const isNew = !item?.id;

  useEffect(() => {
    nameRef.current?.focus();
    if (item?.name && !item?.id)
      setCategory(guessCategory(item.name, learnedCategories));
  }, []);

  const save = () =>
    name.trim() &&
    onSave(
      { ...item, name: name.trim(), category, note, quantity, packageSize },
      user,
    );
  const fieldStyle = { ...baseFieldStyle, padding: "11px 14px", marginTop: 5 };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        zIndex: 1000,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff",
          width: "100%",
          maxWidth: 480,
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px 36px",
          boxShadow: "0 -4px 40px rgba(0,0,0,0.18)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
            {isNew ? "Add Item" : "Edit Item"}
          </span>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: 22,
              cursor: "pointer",
              color: "#aaa",
            }}
          >
            ✕
          </button>
        </div>

        {/* Name */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Item Name</label>
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder="e.g. Milk, Bread..."
            style={fieldStyle}
          />
        </div>

        {/* Category */}
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <label style={labelStyle}>Category</label>
            {onUpdateCategories && (
              <button
                onClick={() => setShowManage(true)}
                title="Edit categories"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "2px 4px",
                  fontSize: 14,
                  opacity: 0.55,
                  lineHeight: 1,
                }}
              >
                ✏️
              </button>
            )}
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ ...fieldStyle, background: "#fff", cursor: "pointer" }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {categoryIcons[c] || CAT_ICONS[c] || "🏷️"} {c}
              </option>
            ))}
          </select>
        </div>

        {showManage && onUpdateCategories && (
          <ManageCategoriesModal
            categories={categories}
            items={items}
            categoryIcons={categoryIcons}
            onSave={async (cats) => {
              await onUpdateCategories(cats);
              setShowManage(false);
            }}
            onSaveIcons={onUpdateCategoryIcons}
            onClose={() => setShowManage(false)}
          />
        )}

        {/* Quantity + Package Size side by side */}
        <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={labelStyle}>Quantity</label>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginTop: 5,
              }}
            >
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  setQuantity((q) =>
                    String(Math.max(0, (parseInt(q) || 0) - 1) || ""),
                  );
                }}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  border: `1.5px solid ${COLORS.border}`,
                  background: "#f4f6f8",
                  fontSize: 18,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                −
              </button>
              <input
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="—"
                style={{
                  ...fieldStyle,
                  marginTop: 0,
                  textAlign: "center",
                  padding: "8px 6px",
                  flex: 1,
                  minWidth: 0,
                }}
              />
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  setQuantity((q) => String((parseInt(q) || 0) + 1));
                }}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  border: `1.5px solid ${COLORS.border}`,
                  background: "#f4f6f8",
                  fontSize: 18,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                +
              </button>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <label style={labelStyle}>Package Size</label>
            <input
              value={packageSize}
              onChange={(e) => setPackageSize(e.target.value)}
              placeholder="e.g. 500g, 2L"
              style={{ ...fieldStyle, marginTop: 5 }}
            />
          </div>
        </div>

        {/* Note */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelStyle}>Note</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note..."
            style={fieldStyle}
          />
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          {!isNew && (
            <button
              onClick={() => onDelete(item)}
              style={{
                flex: 1,
                padding: "13px",
                background: "#fff",
                color: COLORS.danger,
                border: `1.5px solid ${COLORS.danger}`,
                borderRadius: 12,
                fontWeight: 700,
                fontSize: 15,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Delete
            </button>
          )}
          <button
            onClick={save}
            disabled={!name.trim()}
            style={{
              flex: 2,
              padding: "13px",
              background: name.trim() ? COLORS.brand : COLORS.brandBorder,
              color: "#fff",
              border: "none",
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 15,
              cursor: name.trim() ? "pointer" : "default",
              fontFamily: "inherit",
            }}
          >
            {isNew ? "Add to List" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
