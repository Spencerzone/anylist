// src/setupTests.js – loaded by Jest (react-scripts) before every test file.
import { act } from "react";
import { mountedRoots } from "./testing/testUtils";

// Tell React that tests wrap updates in act().
global.IS_REACT_ACT_ENVIRONMENT = true;

// Unmount anything a test rendered so tests don't leak into each other.
afterEach(() => {
  act(() => mountedRoots.splice(0).forEach((root) => root.unmount()));
  document.body.innerHTML = "";
});
