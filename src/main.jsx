import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

// Globally prevent scroll wheel from changing number input values.
// Uses capture phase so it fires before React's synthetic events.
document.addEventListener(
  "wheel",
  (e) => {
    if (document.activeElement?.type === "number") {
      document.activeElement.blur();
    }
  },
  { passive: true, capture: true }
);

// Auto-select all text in number inputs on focus so user can type directly
// without having to manually clear the default value first.
document.addEventListener(
  "focus",
  (e) => {
    if (e.target?.type === "number") {
      e.target.select();
    }
  },
  { capture: true }
);

// Block arrow up/down keys from changing number input values.
document.addEventListener(
  "keydown",
  (e) => {
    if (document.activeElement?.type === "number" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
    }
  },
  { capture: true }
);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
