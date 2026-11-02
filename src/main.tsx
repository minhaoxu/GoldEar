import ReactDOM from "react-dom/client";
import { App } from "./app/App";

// The session hook owns cancellation on unmount; avoid development StrictMode
// effect remounts starting and immediately retiring a user-initiated session.
ReactDOM.createRoot(document.getElementById("root")!).render(
  <App />
);

