import "@xyflow/react/dist/style.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ToastProvider } from "@/widgets";
import "./index.css";
import { reportRuntime } from "@/services/serviceTrack";



window.addEventListener("error", (e: any) => reportRuntime("window.error", e.error ?? e.message));
window.addEventListener("unhandledrejection", (e: any) => reportRuntime("unhandledrejection", e.reason));

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </React.StrictMode>,
)
