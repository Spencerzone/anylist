// src/pages/GroceryListPage.jsx
import { useState, useMemo, useRef, useEffect } from "react";
import { useGroceryList } from "../hooks/useGroceryList";
import { useLists } from "../hooks/useLists";
import { DEFAULT_CATEGORIES } from "../lib/categories";
import { AddListModal, EditListModal, ListTabBar } from "../components/grocery/ListTabBar";
import { ItemModal } from "../components/grocery/ItemModal";
import { AddItemBar } from "../components/grocery/AddItemBar";
import { CategorySection } from "../components/grocery/CategorySection";
import { HistoryPanel } from "../components/grocery/HistoryPanel";

// How long after the last tick the list waits before tidying checked items
// away (also how long the "Crossed off" toast stays up).
const SETTLE_MS = 4000;
import { COLORS, pageShell, headerBar } from "../lib/theme";
import BottomNav from "../components/BottomNav";

// ── Main Page ─────────────────────────────────────────────
export default function GroceryListPage({
  user,
  onLogOut,
  onNavigate,
  activePage = "lists",
  activeListId,
  onListChange,
}) {
  const { lists, createList, renameList, deleteList, moveList } = useLists();
  const setActiveListId = onListChange;
  const [showAddList, setShowAddList] = useState(false);
  const [editingList, setEditingList] = useState(null);

  const activeList = lists.find((l) => l.id === activeListId) || null;

  const {
    items,
    loading,
    addItem,
    updateItem,
    toggleCheck,
    deleteItem,
    clearChecked,
    fetchHistory,
    clearHistory,
    persistedLearned,
    persistCategory,
    customCategories,
    updateCategories,
    customCategoryIcons,
    updateCategoryIcons,
  } = useGroceryList(activeListId);
  const [editingItem, setEditingItem] = useState(null);
  const [showChecked, setShowChecked] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showDotMenu, setShowDotMenu] = useState(false);
  const [toast, setToast] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [notifBanner, setNotifBanner] = useState(() => {
    if (typeof Notification === "undefined") return false;
    if (Notification.permission !== "default") return false;
    return localStorage.getItem("notifPermAsked") !== "dismissed";
  });
  const toastTimer = useRef(null);
  const prevItemsRef = useRef(null);

  // Keep the list still while ticking items in quick succession. Each item
  // toggled during a "burst" of taps is laid out using its checked state from
  // before the burst, so it stays in the same spot (and stays visible when
  // checked items are hidden) instead of jumping away under the next tap.
  // Once taps pause for SETTLE_MS, the list tidies up in one go.
  // Map: item id -> checked state before the burst.
  const [settling, setSettling] = useState(() => new Map());
  const settleTimer = useRef(null);
  const noteToggle = (id, wasChecked) => {
    setSettling((prev) => {
      if (prev.has(id)) return prev;
      const next = new Map(prev);
      next.set(id, wasChecked);
      return next;
    });
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setSettling(new Map()), SETTLE_MS);
  };
  const layoutChecked = (item) =>
    settling.has(item.id) ? settling.get(item.id) : item.checked;

  // Reset when switching lists, and stop pending timers on unmount.
  useEffect(() => {
    clearTimeout(settleTimer.current);
    setSettling(new Map());
  }, [activeListId]);
  useEffect(
    () => () => {
      clearTimeout(settleTimer.current);
      clearTimeout(toastTimer.current);
    },
    [],
  );

  const handleToggle = (id, currentChecked) => {
    toggleCheck(id, currentChecked);
    noteToggle(id, currentChecked);
    if (!currentChecked) {
      const item = items.find((i) => i.id === id);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ id, name: item?.name || "", emoji: item?.emoji || "" });
      toastTimer.current = setTimeout(() => setToast(null), SETTLE_MS);
    } else if (toast?.id === id) {
      clearTimeout(toastTimer.current);
      setToast(null);
    }
  };

  const handleUndoToast = () => {
    if (toast) {
      toggleCheck(toast.id, true);
      noteToggle(toast.id, true);
      clearTimeout(toastTimer.current);
      setToast(null);
    }
  };

  // Fire a browser notification when another user adds items (app open in background tab).
  useEffect(() => {
    if (loading) return;
    if (prevItemsRef.current === null) {
      prevItemsRef.current = items;
      return;
    }
    const prevIds = new Set(prevItemsRef.current.map((i) => i.id));
    const addedByOther = items.filter(
      (i) => !prevIds.has(i.id) && i.addedByUid !== user?.uid,
    );
    // `Notification` doesn't exist in some browsers (e.g. iOS Safari outside
    // an installed PWA), so check for it before touching .permission.
    if (
      addedByOther.length &&
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      const by = addedByOther[0].addedBy;
      const names = addedByOther.map((i) => i.name).join(", ");
      const payload = {
        body: `${by} added: ${names}`,
        icon: "/anylist/icon-192.png",
        tag: "foodlist-add",
      };
      try {
        // Chrome on Android forbids new Notification() — must use ServiceWorker
        navigator.serviceWorker?.ready
          .then((reg) => reg.showNotification("FoodList", payload))
          .catch(() => {});
      } catch (e) {
        /* notifications not supported */
      }
    }
    prevItemsRef.current = items;
  }, [items, loading]); // eslint-disable-line

  const learnedCategories = useMemo(
    () => ({
      ...persistedLearned,
      ...Object.fromEntries(
        items.map((i) => [i.name.toLowerCase(), i.category]),
      ),
    }),
    [items, persistedLearned],
  );

  const effectiveCategories = customCategories || DEFAULT_CATEGORIES;

  // Visibility and order use layoutChecked (see `settling` above); the rows
  // themselves still show each item's real checked state.
  const displayItems = showChecked
    ? items
    : items.filter((i) => !layoutChecked(i));
  const remaining = items.filter((i) => !i.checked).length;
  const checkedCount = items.filter((i) => i.checked).length;

  // Per category: unchecked items first, then checked, each in list order.
  const grouped = effectiveCategories.reduce((acc, cat) => {
    const catItems = displayItems.filter((i) => i.category === cat);
    if (catItems.length > 0) {
      acc[cat] = [
        ...catItems.filter((i) => !layoutChecked(i)),
        ...catItems.filter((i) => layoutChecked(i)),
      ];
    }
    return acc;
  }, {});

  const handleSave = async (item, u) => {
    if (item.id) {
      await updateItem(item.id, {
        name: item.name,
        category: item.category,
        note: item.note,
        quantity: item.quantity || "",
        packageSize: item.packageSize || "",
      });
    } else {
      await addItem(item, u);
    }
    persistCategory(item.name, item.category);
    setEditingItem(null);
  };

  return (
    <div style={pageShell}>
      {/* Header */}
      <div style={{ ...headerBar, padding: "16px 16px 0" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              cursor: "pointer",
            }}
            onClick={() => setShowUserMenu((u) => !u)}
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "2px solid rgba(255,255,255,0.6)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                {(user.displayName || user.email || "?")[0].toUpperCase()}
              </div>
            )}
            <div>
              <div
                style={{ fontSize: 17, fontWeight: 700, letterSpacing: 0.2 }}
              >
                {activeList
                  ? `${activeList.emoji} ${activeList.name}`
                  : "Loading…"}
              </div>
              <div style={{ fontSize: 12, opacity: 0.85, marginTop: 1 }}>
                {loading
                  ? "Loading..."
                  : `${remaining} of ${items.length} items remaining`}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 0 }}>
            <button
              onClick={() => setShowHistory(true)}
              style={{
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: 19,
                cursor: "pointer",
                padding: "4px 8px",
                opacity: 0.9,
              }}
              title="Recently cleared"
            >
              🕐
            </button>
            <button
              onClick={() => setShowDotMenu((m) => !m)}
              style={{
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: 22,
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              ⋮
            </button>
          </div>
        </div>

        {showDotMenu && (
          <div
            style={{
              marginTop: 12,
              background: "rgba(0,0,0,0.15)",
              borderRadius: 12,
              padding: "8px 4px",
            }}
          >
            <button
              onClick={() => {
                setShowChecked((s) => !s);
                setShowDotMenu(false);
              }}
              style={{
                width: "100%",
                background: "none",
                border: "none",
                color: "#fff",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                padding: "10px 14px",
                textAlign: "left",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ fontSize: 18 }}>{showChecked ? "🙈" : "👁"}</span>
              {showChecked ? "Hide checked items" : "Show checked items"}
            </button>
            {checkedCount > 0 && (
              <button
                onClick={() => {
                  clearChecked(user);
                  setShowDotMenu(false);
                }}
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "#ffaaaa",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: "10px 14px",
                  textAlign: "left",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 18 }}>🗑️</span>
                Clear {checkedCount} checked item{checkedCount !== 1 ? "s" : ""}
              </button>
            )}
            {activeList && (
              <button
                onClick={() => {
                  setEditingList(activeList);
                  setShowDotMenu(false);
                }}
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  padding: "10px 14px",
                  textAlign: "left",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 18 }}>✏️</span>
                Rename / manage list
              </button>
            )}
          </div>
        )}

        {showUserMenu && (
          <div
            style={{
              marginTop: 12,
              background: "rgba(0,0,0,0.15)",
              borderRadius: 12,
              padding: "10px 14px",
            }}
          >
            <div style={{ fontSize: 13, opacity: 0.9, marginBottom: 8 }}>
              Signed in as <strong>{user.displayName || user.email}</strong>
            </div>
            <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 10 }}>
              💡 Your wife signs in with her Google account on her phone —
              you'll both see the same list in real time.
            </div>
            <button
              onClick={onLogOut}
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "1px solid rgba(255,255,255,0.4)",
                color: "#fff",
                borderRadius: 8,
                padding: "6px 14px",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Sign Out
            </button>
          </div>
        )}

        {/* List tab bar */}
        {lists.length > 0 && (
          <ListTabBar
            lists={lists}
            activeId={activeListId}
            onSelect={(id) => {
              setActiveListId(id);
              setShowDotMenu(false);
              setShowUserMenu(false);
            }}
            onCreate={() => setShowAddList(true)}
            onEdit={(list) => setEditingList(list)}
          />
        )}
      </div>

      {/* Add Bar */}
      <AddItemBar
        onAdd={addItem}
        items={items}
        user={user}
        learnedCategories={learnedCategories}
        categories={effectiveCategories}
        onUpdateCategories={updateCategories}
        categoryIcons={customCategoryIcons}
        onUpdateCategoryIcons={updateCategoryIcons}
      />

      {/* Notification permission banner */}
      {notifBanner && (
        <div
          style={{
            background: "#fffbe6",
            borderBottom: "1px solid #ffe58f",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 18 }}>🔔</span>
          <span
            style={{ flex: 1, fontSize: 13, color: "#555", lineHeight: 1.4 }}
          >
            Get notified when your partner adds items
          </span>
          <button
            onClick={async () => {
              const perm = await Notification.requestPermission();
              localStorage.setItem(
                "notifPermAsked",
                perm === "granted" ? "granted" : "dismissed",
              );
              setNotifBanner(false);
            }}
            style={{
              background: COLORS.brand,
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "6px 14px",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Enable
          </button>
          <button
            onClick={() => {
              localStorage.setItem("notifPermAsked", "dismissed");
              setNotifBanner(false);
            }}
            style={{
              background: "none",
              border: "none",
              color: "#aaa",
              fontSize: 13,
              cursor: "pointer",
              padding: "6px 4px",
              fontFamily: "inherit",
            }}
          >
            Not now
          </button>
        </div>
      )}

      {/* List */}
      <div style={{ flex: 1, overflowY: "auto" }}>
        {loading ? (
          <div
            style={{ textAlign: "center", padding: "60px 20px", color: "#aaa" }}
          >
            <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
            <div style={{ fontSize: 15 }}>Loading your list...</div>
          </div>
        ) : Object.keys(grouped).length === 0 ? (
          <div
            style={{ textAlign: "center", padding: "60px 20px", color: "#aaa" }}
          >
            <div style={{ fontSize: 48, marginBottom: 12 }}>🛒</div>
            <div style={{ fontSize: 18, fontWeight: 600, color: "#ccc" }}>
              Your list is empty
            </div>
            <div style={{ fontSize: 14, marginTop: 6 }}>
              Tap + Add Item above to get started
            </div>
          </div>
        ) : (
          Object.entries(grouped).map(([cat, catItems]) => (
            <CategorySection
              key={cat}
              category={cat}
              items={catItems}
              onToggle={handleToggle}
              onEdit={setEditingItem}
              toastId={toast?.id}
              categoryIcons={customCategoryIcons}
            />
          ))
        )}
        <div style={{ height: 90 }} />
      </div>

      {/* History Panel */}
      {showHistory && (
        <HistoryPanel
          onClose={() => setShowHistory(false)}
          onReAdd={async (item) => {
            await addItem(
              {
                name: item.name,
                category: item.category,
                note: item.note || "",
                quantity: item.quantity || "",
                packageSize: item.packageSize || "",
                emoji: item.emoji || "",
              },
              user,
            );
            setShowHistory(false);
          }}
          fetchHistory={fetchHistory}
          clearHistory={clearHistory}
          categoryIcons={customCategoryIcons}
        />
      )}

      {/* Edit Modal */}
      {editingItem && (
        <ItemModal
          item={editingItem}
          onSave={handleSave}
          learnedCategories={learnedCategories}
          categories={effectiveCategories}
          onUpdateCategories={updateCategories}
          categoryIcons={customCategoryIcons}
          onUpdateCategoryIcons={updateCategoryIcons}
          items={items}
          onDelete={async (item) => {
            await deleteItem(item, user);
            setEditingItem(null);
          }}
          onClose={() => setEditingItem(null)}
          user={user}
        />
      )}

      {/* Undo Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 58,
            left: "50%",
            transform: "translateX(-50%)",
            width: "100%",
            maxWidth: 480,
            boxSizing: "border-box",
            background: "#222",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 20px",
            zIndex: 2000,
          }}
        >
          <span style={{ fontSize: 14 }}>
            Crossed off <em>{toast.name}</em>
            {toast.emoji ? ` ${toast.emoji}` : ""}
          </span>
          <button
            onClick={handleUndoToast}
            style={{
              background: "none",
              border: "none",
              color: COLORS.brand,
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: 0.5,
              padding: 0,
              marginLeft: 16,
            }}
          >
            UNDO
          </button>
        </div>
      )}

      {/* Add / Edit list modals */}
      {showAddList && (
        <AddListModal
          onAdd={(name, emoji) => createList(name, emoji)}
          onClose={() => setShowAddList(false)}
        />
      )}
      {editingList && (
        <EditListModal
          list={editingList}
          canDelete={lists.length > 1}
          onSave={(name, emoji) => renameList(editingList.id, name, emoji)}
          onDelete={() => {
            const remaining = lists.filter((l) => l.id !== editingList.id);
            deleteList(editingList.id);
            if (activeListId === editingList.id && remaining.length > 0) {
              setActiveListId(remaining[0].id);
            }
          }}
          onClose={() => setEditingList(null)}
          onMoveLeft={() => moveList(editingList.id, -1)}
          onMoveRight={() => moveList(editingList.id, 1)}
          canMoveLeft={lists.findIndex((l) => l.id === editingList.id) > 0}
          canMoveRight={
            lists.findIndex((l) => l.id === editingList.id) < lists.length - 1
          }
        />
      )}

      <BottomNav activePage={activePage} onNavigate={onNavigate} />
    </div>
  );
}
