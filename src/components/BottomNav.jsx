// src/components/BottomNav.jsx
import { COLORS, bareButton } from "../lib/theme";

const TABS = [
  ["Lists", "☰"],
  ["Recipes", "🍴"],
  ["Meal Plan", "📅"],
  ["Settings", "⚙️"],
];

// Tab bar pinned to the bottom of every page. Page ids are the lowercased
// tab labels ("lists", "recipes", "meal plan", "settings").
export default function BottomNav({ activePage, onNavigate }) {
  return (
    <div style={{ display: "flex", background: "#fff", borderTop: `1px solid ${COLORS.border}`,
      position: "sticky", bottom: 0, padding: "6px 8px 8px" }}>
      {TABS.map(([tab, icon]) => {
        const page = tab.toLowerCase();
        const isActive = activePage === page;
        return (
          <button key={tab} onClick={() => onNavigate?.(page)}
            style={{ ...bareButton, flex: 1, display: "flex", flexDirection: "column",
              alignItems: "center", gap: 3, opacity: isActive ? 1 : 0.35 }}>
            <div style={{ background: isActive ? COLORS.brandTint : "transparent",
              borderRadius: 12, padding: "5px 18px", transition: "background 0.15s" }}>
              <span style={{ fontSize: 20, display: "block" }}>{icon}</span>
            </div>
            <span style={{ fontSize: 10, fontWeight: 700,
              color: isActive ? COLORS.brand : "#888" }}>{tab}</span>
          </button>
        );
      })}
    </div>
  );
}
