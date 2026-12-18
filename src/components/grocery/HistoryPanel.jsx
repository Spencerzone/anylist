// src/components/grocery/HistoryPanel.jsx
import { useState, useMemo, useEffect } from "react";
import { CAT_ICONS } from "../../lib/categories";
import { COLORS } from "../../lib/theme";

// ── History Panel ─────────────────────────────────────────
export function HistoryPanel({
  onClose,
  onReAdd,
  fetchHistory,
  clearHistory,
  categoryIcons = {},
}) {
  const [historyItems, setHistoryItems] = useState(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    fetchHistory()
      .then(setHistoryItems)
      .catch(() => setHistoryItems([]));
  }, []); // eslint-disable-line

  const groups = useMemo(() => {
    if (!historyItems) return null;
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const map = {};
    const order = [];
    for (const item of historyItems) {
      const d = item.checkedAt?.toDate?.() || new Date();
      const day = new Date(d);
      day.setHours(0, 0, 0, 0);
      let label;
      if (day >= today) label = "Today";
      else if (day >= yesterday) label = "Yesterday";
      else
        label = d.toLocaleDateString("en-AU", {
          weekday: "long",
          day: "numeric",
          month: "short",
        });
      if (!map[label]) {
        map[label] = [];
        order.push(label);
      }
      map[label].push(item);
    }
    return order.map((label) => ({ label, items: map[label] }));
  }, [historyItems]);

  const handleClearAll = async () => {
    setClearing(true);
    await clearHistory();
    setHistoryItems([]);
    setClearing(false);
  };

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.45)",
          zIndex: 1000,
        }}
      />
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "100%",
          maxWidth: 480,
          background: "#fff",
          borderRadius: "20px 20px 0 0",
          zIndex: 1001,
          maxHeight: "78vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "18px 20px 14px",
            borderBottom: "1px solid #f0f0f0",
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
            Recently Checked Off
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

        <div style={{ flex: 1, overflowY: "auto" }}>
          {!historyItems ? (
            <div
              style={{
                textAlign: "center",
                padding: 40,
                color: "#aaa",
                fontSize: 14,
              }}
            >
              Loading…
            </div>
          ) : historyItems.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "50px 24px",
                color: "#bbb",
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              No checked-off items in the last 30 days.
            </div>
          ) : (
            groups?.map(({ label, items: groupItems }) => (
              <div key={label}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#bbb",
                    textTransform: "uppercase",
                    letterSpacing: 0.8,
                    padding: "12px 20px 6px",
                  }}
                >
                  {label}
                </div>
                {groupItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "10px 16px",
                      borderBottom: "1px solid #f5f5f5",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 20,
                        width: 30,
                        textAlign: "center",
                        flexShrink: 0,
                      }}
                    >
                      {categoryIcons[item.category] ||
                        CAT_ICONS[item.category] ||
                        "🏷️"}
                    </span>
                    <div style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 15,
                          color: COLORS.ink,
                          fontWeight: 500,
                        }}
                      >
                        {item.name}
                      </div>
                      {(item.quantity || item.note || item.packageSize) && (
                        <div
                          style={{ fontSize: 11, color: "#aaa", marginTop: 1 }}
                        >
                          {[
                            item.quantity && `×${item.quantity}`,
                            item.packageSize,
                            item.note,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => onReAdd(item)}
                      style={{
                        background: COLORS.brandTint,
                        color: COLORS.brand,
                        border: "none",
                        borderRadius: 8,
                        padding: "6px 12px",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                        flexShrink: 0,
                        fontFamily: "inherit",
                      }}
                    >
                      + Re-add
                    </button>
                  </div>
                ))}
              </div>
            ))
          )}
          <div style={{ height: 16 }} />
        </div>

        {historyItems?.length > 0 && (
          <div
            style={{
              padding: "12px 20px 28px",
              borderTop: "1px solid #f0f0f0",
              flexShrink: 0,
            }}
          >
            <button
              onClick={handleClearAll}
              disabled={clearing}
              style={{
                width: "100%",
                padding: "12px",
                background: "#fff5f5",
                color: COLORS.danger,
                border: "none",
                borderRadius: 10,
                fontWeight: 700,
                fontSize: 14,
                cursor: clearing ? "default" : "pointer",
                fontFamily: "inherit",
              }}
            >
              {clearing ? "Clearing…" : "Clear all history"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
