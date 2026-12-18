// src/App.js
import { useState, useEffect, Component, lazy, Suspense } from "react";
import { useAuth } from "./hooks/useAuth";
import { useLists } from "./hooks/useLists";
import LoginPage from "./pages/LoginPage";
import GroceryListPage from "./pages/GroceryListPage";
import { COLORS, GRADIENTS, pageShell } from "./lib/theme";

// Recipes and Meal Plan are split into their own bundles and only downloaded
// when first opened, so the grocery list (the start page) loads faster.
const RecipesPage = lazy(() => import("./pages/RecipesPage"));
const MealPlanPage = lazy(() => import("./pages/MealPlanPage"));

function PageLoading() {
  return (
    <div style={{ ...pageShell, alignItems: "center", justifyContent: "center", color: "#aaa", fontSize: 15 }}>
      Loading…
    </div>
  );
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(err) { return { error: err }; }
  render() {
    if (!this.state.error) return this.props.children;
    const msg = this.state.error?.message || String(this.state.error);
    const stack = this.state.error?.stack || "";
    return (
      <div style={{minHeight:"100vh",background:COLORS.ink,color:"#fff",
        padding:24,fontFamily:"monospace",fontSize:13,overflowY:"auto"}}>
        <div style={{fontSize:22,marginBottom:12}}>💥 App Error</div>
        <div style={{background:"#c0392b",padding:"10px 14px",borderRadius:8,marginBottom:16,
          fontWeight:700,fontSize:14,lineHeight:1.5}}>
          {msg}
        </div>
        <pre style={{background:"rgba(255,255,255,0.07)",padding:14,borderRadius:8,
          whiteSpace:"pre-wrap",wordBreak:"break-all",fontSize:11,lineHeight:1.6,
          maxHeight:"60vh",overflowY:"auto"}}>
          {stack}
        </pre>
        <button onClick={() => window.location.reload()}
          style={{marginTop:20,padding:"12px 24px",background:COLORS.brand,color:"#fff",
            border:"none",borderRadius:10,fontSize:15,fontWeight:700,cursor:"pointer"}}>
          Reload
        </button>
      </div>
    );
  }
}

export default function App() {
  const { user, signIn, logOut } = useAuth();
  const [page, setPage] = useState("lists");
  const { lists } = useLists();
  const [activeListId, setActiveListId] = useState(null);
  const [openRecipeId, setOpenRecipeId] = useState(null);

  const viewRecipe = (recipeId) => {
    setOpenRecipeId(recipeId);
    setPage("recipes");
  };

  useEffect(() => {
    if (!activeListId && lists.length > 0) setActiveListId(lists[0].id);
  }, [lists, activeListId]);

  if (user === undefined) {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        background: GRADIENTS.splash
      }}>
        <div style={{ fontSize: 48 }}>🛒</div>
      </div>
    );
  }

  if (!user) return <LoginPage onSignIn={signIn} />;

  let content;
  if (page === "recipes") {
    content = <RecipesPage user={user} onNavigate={setPage} activePage={page} activeListId={activeListId}
      initialRecipeId={openRecipeId} onInitialRecipeHandled={() => setOpenRecipeId(null)} />;
  } else if (page === "meal plan") {
    content = <MealPlanPage user={user} onNavigate={setPage} activePage={page} onViewRecipe={viewRecipe} />;
  } else {
    content = <GroceryListPage user={user} onLogOut={logOut} onNavigate={setPage} activePage={page}
      activeListId={activeListId} onListChange={setActiveListId} />;
  }

  // The boundary also catches a lazy page bundle that fails to download
  // (e.g. offline), showing the Reload screen instead of a blank page.
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoading />}>{content}</Suspense>
    </ErrorBoundary>
  );
}
