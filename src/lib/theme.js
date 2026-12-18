// src/lib/theme.js
// Shared colours and style objects. Components use inline styles, so these
// are plain objects to spread into `style={{ ... }}`.

export const COLORS = {
  brand: "#1aaae0",        // primary blue: buttons, links, active states
  brandDark: "#0e8ab8",    // header gradient end
  brandDeep: "#0d6e9a",    // splash/login gradient end
  brandTint: "#e8f6fd",    // light blue fills (secondary buttons, chips)
  brandBorder: "#c8e8f5",  // light blue borders
  ink: "#1a1a2e",          // main text
  danger: "#e53935",       // delete / destructive actions
  pageBg: "#f0f2f5",       // app background behind cards
  border: "#e8e8e8",       // input and divider borders
};

export const GRADIENTS = {
  header: `linear-gradient(135deg,${COLORS.brand} 0%,${COLORS.brandDark} 100%)`,
  splash: `linear-gradient(160deg, ${COLORS.brand} 0%, ${COLORS.brandDeep} 100%)`,
};

export const FONT_STACK = "'Helvetica Neue',Arial,sans-serif";

// Outer wrapper of each tab page.
export const pageShell = {
  width: "100%",
  margin: "0 auto",
  minHeight: "100vh",
  background: COLORS.pageBg,
  fontFamily: FONT_STACK,
  display: "flex",
  flexDirection: "column",
  boxShadow: "0 0 40px rgba(0,0,0,0.08)",
};

// Blue header bar at the top of each tab page.
export const headerBar = {
  background: GRADIENTS.header,
  padding: "16px 16px 14px",
  color: "#fff",
};

// Text inputs / textareas in forms.
export const fieldStyle = {
  width: "100%",
  padding: "10px 14px",
  fontSize: 15,
  border: `1.5px solid ${COLORS.border}`,
  borderRadius: 10,
  outline: "none",
  fontFamily: "inherit",
  boxSizing: "border-box",
};

// Small uppercase label above a form field.
export const labelStyle = {
  fontSize: 11,
  fontWeight: 700,
  color: "#999",
  textTransform: "uppercase",
  letterSpacing: 1,
};

// Reset for buttons that are just an icon or text (no box).
export const bareButton = {
  background: "none",
  border: "none",
  cursor: "pointer",
  padding: 0,
  fontFamily: "inherit",
};
