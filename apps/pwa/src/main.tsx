import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { createE2EAppDeps, type GoldenEarE2EBridge } from "./app/e2e-bridge";

declare global {
  interface Window {
    __goldenEarE2E?: GoldenEarE2EBridge;
  }
}

// The session hook owns cancellation on unmount; avoid development StrictMode
// effect remounts starting and immediately retiring a user-initiated session.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <App {...createE2EAppDeps(window.__goldenEarE2E)} />
);

