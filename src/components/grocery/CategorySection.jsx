// src/components/grocery/CategorySection.jsx
import { useState } from "react";
import { CAT_ICONS } from "../../lib/categories";
import { COLORS } from "../../lib/theme";

// ── Item Row ──────────────────────────────────────────────
function ItemRow({ item, onToggle, onEdit, toastId }) {
  const justChecked = item.id === toastId;
  return (
    <div
      onClick={() => onToggle(item.id, item.checked)}
      style={{
        display: "flex",
        alignItems: "center",
        padding: "0 16px",
        borderBottom: "1px solid #f2f2f2",
        background: "#fff",
        minHeight: 52,
        cursor: "pointer",
      }}
    >
      <div
        style={{
          width: 26,
          height: 26,
          borderRadius: "50%",
          border: item.checked ? "none" : "2px solid #d0d0d0",
          background: item.checked ? COLORS.brand : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          transition: "all 0.18s",
        }}
      >
        {item.checked && (
          <span style={{ color: "#fff", fontSize: 13, fontWeight: 800 }}>
            ✓
          </span>
        )}
      </div>
      <div style={{ flex: 1, marginLeft: 14 }}>
        <span
          style={{
            fontSize: 15.5,
            letterSpacing: 0.1,
            color: justChecked
              ? COLORS.danger
              : item.checked
                ? "#b0b0b0"
                : COLORS.ink,
            textDecorationLine: item.checked ? "line-through" : "none",
            textDecorationColor: justChecked ? COLORS.danger : undefined,
          }}
        >
          {item.name}
          {item.emoji && <span style={{ marginLeft: 6 }}>{item.emoji}</span>}
          {item.quantity && (
            <span
              style={{
                marginLeft: 6,
                fontSize: 13,
                color: item.checked ? "#c0c0c0" : COLORS.brand,
                fontWeight: 600,
              }}
            >
              ×{item.quantity}
            </span>
          )}
        </span>
        <div
          style={{ display: "flex", gap: 8, marginTop: 1, flexWrap: "wrap" }}
        >
          {item.packageSize && (
            <span style={{ fontSize: 11, color: "#aaa" }}>
              {item.packageSize}
            </span>
          )}
          {item.note && (
            <span style={{ fontSize: 11, color: "#999" }}>{item.note}</span>
          )}
        </div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onEdit(item);
        }}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          color: COLORS.brand,
          fontSize: 16,
          padding: "8px 4px 8px 12px",
          opacity: 0.65,
        }}
      >
        ✏️
      </button>
    </div>
  );
}

// ── Category Section ──────────────────────────────────────
export function CategorySection({
  category,
  items,
  onToggle,
  onEdit,
  toastId,
  categoryIcons = {},
}) {
  const [collapsed, setCollapsed] = useState(false);
  // `items` arrive already ordered by the page; this count is just for the header.
  const uncheckedCount = items.filter((i) => !i.checked).length;

  return (
    <div>
      <div
        onClick={() => setCollapsed((c) => !c)}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "8px 16px",
          background: "#f0f4f7",
          cursor: "pointer",
          borderBottom: "1px solid #e4eaee",
        }}
      >
        <span style={{ fontSize: 15, marginRight: 8 }}>
          {categoryIcons[category] || CAT_ICONS[category] || "📦"}
        </span>
        <span
          style={{
            color: COLORS.brand,
            fontWeight: 700,
            fontSize: 14,
            letterSpacing: 0.3,
          }}
        >
          {category}
        </span>
        <span style={{ marginLeft: "auto", color: "#b0b0b0", fontSize: 12 }}>
          {uncheckedCount > 0 && (
            <span style={{ marginRight: 4 }}>{uncheckedCount}</span>
          )}
          {collapsed ? "▸" : "▾"}
        </span>
      </div>
      {!collapsed &&
        items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onToggle={onToggle}
            onEdit={onEdit}
            toastId={toastId}
          />
        ))}
    </div>
  );
}
