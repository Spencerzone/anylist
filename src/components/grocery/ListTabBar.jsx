// src/components/grocery/ListTabBar.jsx
import { useState } from "react";
import { COLORS } from "../../lib/theme";

// ── List Tab Bar ───────────────────────────────────────────
const LIST_EMOJIS = [
  "📋",
  "🛒",
  "🔨",
  "💊",
  "🏡",
  "👕",
  "📦",
  "🐾",
  "🌱",
  "🧹",
  "🐶",
  "🎉",
];

export function AddListModal({ onAdd, onClose }) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📋");
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 1200,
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
            marginBottom: 18,
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
            New List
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
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 16,
          }}
        >
          {LIST_EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              style={{
                fontSize: 22,
                padding: "6px 10px",
                borderRadius: 10,
                cursor: "pointer",
                border:
                  emoji === e ? `2.5px solid ${COLORS.brand}` : `2px solid ${COLORS.border}`,
                background: emoji === e ? "#e8f7fd" : "#fff",
              }}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="List name (e.g. Bunnings, Pharmacy…)"
          onKeyDown={(e) => {
            if (e.key === "Enter" && name.trim()) {
              onAdd(name.trim(), emoji);
              onClose();
            }
          }}
          style={{
            width: "100%",
            fontSize: 16,
            padding: "12px 14px",
            borderRadius: 10,
            boxSizing: "border-box",
            border: "1.5px solid #ddd",
            outline: "none",
            fontFamily: "inherit",
            marginBottom: 14,
          }}
        />
        <button
          onClick={() => {
            if (name.trim()) {
              onAdd(name.trim(), emoji);
              onClose();
            }
          }}
          disabled={!name.trim()}
          style={{
            width: "100%",
            padding: "13px",
            background: name.trim() ? COLORS.brand : "#ccc",
            color: "#fff",
            border: "none",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 15,
            cursor: name.trim() ? "pointer" : "default",
            fontFamily: "inherit",
          }}
        >
          Create List
        </button>
      </div>
    </div>
  );
}

export function EditListModal({
  list,
  onSave,
  onDelete,
  canDelete,
  onClose,
  onMoveLeft,
  onMoveRight,
  canMoveLeft,
  canMoveRight,
}) {
  const [name, setName] = useState(list.name);
  const [emoji, setEmoji] = useState(list.emoji || "📋");
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 1200,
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
            marginBottom: 18,
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
            Edit List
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
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 16,
          }}
        >
          {LIST_EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => setEmoji(e)}
              style={{
                fontSize: 22,
                padding: "6px 10px",
                borderRadius: 10,
                cursor: "pointer",
                border:
                  emoji === e ? `2.5px solid ${COLORS.brand}` : `2px solid ${COLORS.border}`,
                background: emoji === e ? "#e8f7fd" : "#fff",
              }}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && name.trim()) {
              onSave(name.trim(), emoji);
              onClose();
            }
          }}
          style={{
            width: "100%",
            fontSize: 16,
            padding: "12px 14px",
            borderRadius: 10,
            boxSizing: "border-box",
            border: "1.5px solid #ddd",
            outline: "none",
            fontFamily: "inherit",
            marginBottom: 14,
          }}
        />
        {(onMoveLeft || onMoveRight) && (
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <button
              onClick={onMoveLeft}
              disabled={!canMoveLeft}
              style={{
                flex: 1,
                padding: "11px",
                background: canMoveLeft ? "#f0f0f0" : "#f8f8f8",
                color: canMoveLeft ? COLORS.ink : "#ccc",
                border: "none",
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                cursor: canMoveLeft ? "pointer" : "default",
                fontFamily: "inherit",
              }}
            >
              ◀ Move earlier
            </button>
            <button
              onClick={onMoveRight}
              disabled={!canMoveRight}
              style={{
                flex: 1,
                padding: "11px",
                background: canMoveRight ? "#f0f0f0" : "#f8f8f8",
                color: canMoveRight ? COLORS.ink : "#ccc",
                border: "none",
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                cursor: canMoveRight ? "pointer" : "default",
                fontFamily: "inherit",
              }}
            >
              Move later ▶
            </button>
          </div>
        )}
        <button
          onClick={() => {
            if (name.trim()) {
              onSave(name.trim(), emoji);
              onClose();
            }
          }}
          disabled={!name.trim()}
          style={{
            width: "100%",
            padding: "13px",
            background: name.trim() ? COLORS.brand : "#ccc",
            color: "#fff",
            border: "none",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: 15,
            cursor: name.trim() ? "pointer" : "default",
            fontFamily: "inherit",
            marginBottom: 10,
          }}
        >
          Save
        </button>
        {canDelete && (
          <button
            onClick={() => {
              if (
                window.confirm(
                  `Delete "${list.name}"? Items on this list will be removed.`,
                )
              ) {
                onDelete();
                onClose();
              }
            }}
            style={{
              width: "100%",
              padding: "13px",
              background: "#fff5f5",
              color: COLORS.danger,
              border: "none",
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 15,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Delete List
          </button>
        )}
      </div>
    </div>
  );
}

export function ListTabBar({ lists, activeId, onSelect, onCreate, onEdit }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        overflowX: "auto",
        padding: "0 12px 12px",
        scrollbarWidth: "none",
        WebkitOverflowScrolling: "touch",
      }}
    >
      {lists.map((list) => {
        const active = list.id === activeId;
        return (
          <button
            key={list.id}
            onClick={() => (active ? onEdit(list) : onSelect(list.id))}
            style={{
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "6px 13px",
              borderRadius: 20,
              fontWeight: active ? 700 : 500,
              fontSize: 13,
              cursor: "pointer",
              fontFamily: "inherit",
              transition: "all 0.15s",
              background: active
                ? "rgba(255,255,255,0.25)"
                : "rgba(255,255,255,0.1)",
              color: "#fff",
              border: active
                ? "1.5px solid rgba(255,255,255,0.7)"
                : "1.5px solid rgba(255,255,255,0.25)",
            }}
          >
            <span>{list.emoji || "📋"}</span>
            <span>{list.name}</span>
            {active && (
              <span style={{ fontSize: 11, opacity: 0.75, marginLeft: 1 }}>
                ▾
              </span>
            )}
          </button>
        );
      })}
      <button
        onClick={onCreate}
        style={{
          flexShrink: 0,
          padding: "6px 12px",
          borderRadius: 20,
          fontSize: 13,
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: 600,
          background: "rgba(255,255,255,0.08)",
          color: "rgba(255,255,255,0.8)",
          border: "1.5px dashed rgba(255,255,255,0.4)",
        }}
      >
        + New list
      </button>
    </div>
  );
}
