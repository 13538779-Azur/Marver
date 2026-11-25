import "@xyflow/react/dist/style.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ToastProvider } from "@/widgets";
import "./index.css";

// 运行台账：前端运行期异常（渲染报错、lazy chunk 加载失败等）
// 只上报，不判断、不分类；后端没起也绝不能因为上报再炸一次
const API_LOG = "http://127.0.0.1:8899/api/log";
const reported = new Set<string>();
const reportRuntime = (where: string, detail: unknown) => {
  const note = String(
    detail instanceof Error
      ? `${detail.name}: ${detail.message}\n${detail.stack ?? ""}`
      : detail,
  ).slice(0, 1800);
  
  if (!note || note.includes("ResizeObserver loop")) return; // 浏览器噪声，不值得进台账
  const key = `${where}|${note.slice(0, 200)}`;
  if (reported.has(key)) return; // 同一段在一次会话里只报一次
  reported.add(key);
  void fetch(API_LOG, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "track.manual", detail: { page: "runtime", where, note } }),
  }).catch(() => {});
};
window.addEventListener("error", (e) => reportRuntime("window.error", e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => reportRuntime("unhandledrejection", e.reason));


ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </React.StrictMode>,
)
