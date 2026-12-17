// src/components/grocery/ManageCategoriesModal.jsx
import { useState } from "react";
import { CAT_ICONS } from "../../lib/categories";
import { COLORS } from "../../lib/theme";

// ── Emoji picker options ──────────────────────────────────
const ICON_PICKER_EMOJIS = [
  "🥦",
  "🥕",
  "🍎",
  "🍋",
  "🥑",
  "🌽",
  "🍅",
  "🧅",
  "🧄",
  "🫑",
  "🍞",
  "🥐",
  "🥖",
  "🥨",
  "🧁",
  "🎂",
  "🍰",
  "🥯",
  "🫓",
  "🧀",
  "🥛",
  "🥚",
  "🧈",
  "🍦",
  "🚀",
  "🥩",
  "🍗",
  "🌭",
  "🥓",
  "☀️",
  "🐟",
  "🦐",
  "🦑",
  "🔍",
  "🦀",
  "🍜",
  "🥫",
  "🫙",
  "🧂",
  "🍯",
  "🥜",
  "🌰",
  "🍿",
  "🍫",
  "🍬",
  "🍭",
  "🍪",
  "👖",
  "👕",
  "🍣",
  "🥤",
  "☕",
  "🫖",
  "🍷",
  "🍺",
  "🧃",
  "🧊",
  "🧴",
  "⛱️",
  "🪥",
  "💊",
  "💉",
  "🩺",
  "🧹",
  "🌻",
  "💰",
  "🌏",
  "🪴",
  "🐾",
  "🐕",
  "🐈",
  "🍼",
  "👶",
  "🏠",
  "🔧",
  "⚽",
  "🔨",
  "📦",
  "🏷️",
  "🛒",
  "🎁",
  "⭐",
  "❄️",
];

// ── Manage Categories Modal ────────────────────────────────
export function ManageCategoriesModal({
  categories,
  items,
  onSave,
  onClose,
  categoryIcons = {},
  onSaveIcons,
}) {
  const [cats, setCats] = useState(() =>
    [...categories].sort((a, b) => a.localeCompare(b)),
  );
  const [newName, setNewName] = useState("");
  const [renamingIdx, setRenamingIdx] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [icons, setIcons] = useState({ ...categoryIcons });
  const [pickingIconIdx, setPickingIconIdx] = useState(null);

  const inUse = (cat) => items.some((i) => i.category === cat);

  const commitRename = () => {
    const val = renameVal.trim();
    if (val && val !== cats[renamingIdx] && !cats.includes(val)) {
      const oldName = cats[renamingIdx];
      // Carry over icon if one was set for old name
      if (icons[oldName]) {
        setIcons((prev) => {
          const n = { ...prev };
          n[val] = n[oldName];
          delete n[oldName];
          return n;
        });
      }
      setCats((c) =>
        [...c.map((x, i) => (i === renamingIdx ? val : x))].sort((a, b) =>
          a.localeCompare(b),
        ),
      );
    }
    setRenamingIdx(null);
  };

  const addCategory = () => {
    const v = newName.trim();
    if (v && !cats.includes(v)) {
      setCats((c) => [...c, v].sort((a, b) => a.localeCompare(b)));
      setNewName("");
    }
  };

  const effectiveIcon = (cat) => icons[cat] || CAT_ICONS[cat] || "🏷️";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 1100,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
      onClick={() => {
        setPickingIconIdx(null);
        onClose();
      }}
    >
      <div
        style={{
          background: "#fff",
          width: "100%",
          maxWidth: 480,
          borderRadius: "20px 20px 0 0",
          padding: "20px 0 36px",
          boxShadow: "0 -4px 40px rgba(0,0,0,0.18)",
          display: "flex",
          flexDirection: "column",
          maxHeight: "82vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0 20px 14px",
            borderBottom: "1px solid #f0f0f0",
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
            Edit Categories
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
          style={{ overflowY: "auto", flex: 1 }}
          onClick={() => setPickingIconIdx(null)}
        >
          {cats.map((cat, i) => {
            const used = inUse(cat);
            return (
              <div key={cat}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "9px 20px",
                    borderBottom: "1px solid #f8f8f8",
                  }}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setPickingIconIdx(pickingIconIdx === i ? null : i);
                      setRenamingIdx(null);
                    }}
                    title="Change icon"
                    style={{
                      fontSize: 19,
                      width: 32,
                      height: 32,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      background: "#f4f6f8",
                      border: `1.5px solid ${COLORS.border}`,
                      borderRadius: 8,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {effectiveIcon(cat)}
                  </button>
                  {renamingIdx === i ? (
                    <input
                      autoFocus
                      value={renameVal}
                      onChange={(e) => setRenameVal(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") setRenamingIdx(null);
                      }}
                      style={{
                        flex: 1,
                        fontSize: 15,
                        border: `1.5px solid ${COLORS.brand}`,
                        borderRadius: 8,
                        padding: "5px 10px",
                        outline: "none",
                        fontFamily: "inherit",
                      }}
                    />
                  ) : (
                    <span style={{ flex: 1, fontSize: 15, color: "#333" }}>
                      {cat}
                    </span>
                  )}
                  <button
                    onClick={() =>
                      !used &&
                      (setPickingIconIdx(null),
                      setRenamingIdx(i),
                      setRenameVal(cat))
                    }
                    title={used ? "In use — move items first" : "Rename"}
                    style={{
                      background: "none",
                      border: "none",
                      fontSize: 15,
                      padding: 4,
                      cursor: used ? "default" : "pointer",
                      opacity: used ? 0.25 : 0.65,
                    }}
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() =>
                      !used && setCats((c) => c.filter((_, j) => j !== i))
                    }
                    title={used ? "In use — move items first" : "Delete"}
                    style={{
                      background: "none",
                      border: "none",
                      fontSize: 15,
                      padding: 4,
                      cursor: used ? "default" : "pointer",
                      opacity: used ? 0.2 : 0.65,
                    }}
                  >
                    🗑️
                  </button>
                </div>
                {pickingIconIdx === i && (
                  <div
                    style={{
                      padding: "10px 20px 14px",
                      background: "#f8f9fb",
                      borderBottom: "1px solid #ececec",
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#aaa",
                        textTransform: "uppercase",
                        letterSpacing: 0.8,
                        marginBottom: 8,
                      }}
                    >
                      Choose icon
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {ICON_PICKER_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => {
                            setIcons((prev) => ({ ...prev, [cat]: emoji }));
                            setPickingIconIdx(null);
                          }}
                          style={{
                            fontSize: 20,
                            width: 36,
                            height: 36,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            border:
                              icons[cat] === emoji ||
                              (!icons[cat] && CAT_ICONS[cat] === emoji)
                                ? `2px solid ${COLORS.brand}`
                                : `1.5px solid ${COLORS.border}`,
                            borderRadius: 8,
                            background: "#fff",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                      {(icons[cat] || CAT_ICONS[cat]) && (
                        <button
                          onClick={() => {
                            setIcons((prev) => {
                              const n = { ...prev };
                              delete n[cat];
                              return n;
                            });
                            setPickingIconIdx(null);
                          }}
                          title="Reset to default"
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "#888",
                            padding: "0 10px",
                            height: 36,
                            border: `1.5px solid ${COLORS.border}`,
                            borderRadius: 8,
                            background: "#fff",
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div
          style={{
            padding: "12px 20px 0",
            borderTop: "1px solid #f0f0f0",
            display: "flex",
            gap: 8,
          }}
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addCategory();
            }}
            placeholder="New category name..."
            style={{
              flex: 1,
              padding: "10px 14px",
              fontSize: 14,
              border: `1.5px solid ${COLORS.border}`,
              borderRadius: 10,
              outline: "none",
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          <button
            onClick={addCategory}
            disabled={!newName.trim() || cats.includes(newName.trim())}
            style={{
              padding: "10px 18px",
              background: COLORS.brand,
              color: "#fff",
              border: "none",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              opacity:
                !newName.trim() || cats.includes(newName.trim()) ? 0.45 : 1,
            }}
          >
            Add
          </button>
        </div>

        <div style={{ padding: "12px 20px 0" }}>
          <button
            onClick={() => {
              onSaveIcons && onSaveIcons(icons);
              onSave(cats);
            }}
            style={{
              width: "100%",
              padding: "13px",
              background: COLORS.brand,
              color: "#fff",
              border: "none",
              borderRadius: 12,
              fontWeight: 700,
              fontSize: 15,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
