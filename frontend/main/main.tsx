import "@xyflow/react/dist/style.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ToastProvider } from "@/widgets";
import "./index.css";

window.addEventListener("error", (e: any) => console.error("[window.error]", e.error ?? e.message));
window.addEventListener("unhandledrejection", (e: any) => console.error("[unhandledrejection]", e.reason));

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </React.StrictMode>,
)
