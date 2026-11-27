import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { uiGuard } from "./main/uiGuard.ts";
import path from "path";

const PROXY_PATHS = [
  "/api",
  "/auth",
  "/sessions",
  "/swarm/presets",
  "/swarm/runs",
  "/qveris",
  "/settings/llm",
  "/settings/data-sources",
  "/channels",
  "/mandate",
  "/live",
  "/upload",
  "/shadow-reports",
  "/scheduled-runs",
  "/options",
];



// >>> marver-err-track >>>
/**
 * 把 Vite 自己的报错（解析失败 / 插件异常）上报到运行台账。
 * Vite 调 logger.error(msg, { error }) 时，真正的原因在 opts.error 上，
 * 所以 msg 和 error.stack 一起发；同一段文本在一个 dev 会话里只报一次。
 */
function marverErrTrack(): any {
  return {
    name: "marver-err-track",
    apply: "serve",
    configureServer(server: any) {
      const seen = new Set<string>();
      const logger = server.config.logger;
      const orig = logger.error.bind(logger);
      logger.error = (msg: any, opts?: any) => {
        orig(msg, opts);
        const parts = [String(msg ?? "")];
        const err = opts && opts.error ? opts.error : null;
        if (err) parts.push(String(err.stack || err.message || err));
        const text = parts.join("\n");
        if (!/Failed to resolve import|\[plugin:|error TS|Internal server error/.test(text)) return;
        const clean = text.replace(/\u001b\[[0-9;]*m/g, "").slice(0, 1800);
        if (seen.has(clean)) return;
        seen.add(clean);
        if (typeof fetch !== "function") return;
        fetch("http://127.0.0.1:8899/api/log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "track.manual",
            detail: { note: clean, page: "vite", where: "vite.config" },
          }),
        }).catch(() => {});
      };
    },
  };
}
// <<< marver-err-track <<<

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_URL || "http://127.0.0.1:8899";
  const apiProxy = { target: apiTarget, changeOrigin: true };
  const apiProxyWithHtmlFallback = {
    ...apiProxy,
    bypass(req: { headers: { accept?: string } }) {
      if (req.headers.accept?.includes("text/html")) {
        return "/index.html";
      }
    },
  };

  return {
    plugins: [marverErrTrack(), uiGuard(), react()],
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "./src") },
    },
    server: {
      port: 5899,
      proxy: {
        ...Object.fromEntries(PROXY_PATHS.map((p) => [p, apiProxy])),
        // SPA RunDetail page — only the two-segment ``/runs/{id}``
        // form should fall back to ``index.html`` on browser navigation.
        // ``/runs/{id}/code`` and ``/runs/{id}/pine`` are API-only and
        // must keep proxying to the backend even when Accept is text/html.
        "^/runs/[^/]+/?$": apiProxyWithHtmlFallback,
        "/runs": apiProxy,
        "/correlation": apiProxyWithHtmlFallback,
        // /options is both the SPA Options Lab route and an API prefix
        // (/options/payoff, /options/chain) — same dual role as /correlation.
        // Overrides the plain PROXY_PATHS entry above.
        "/options": apiProxyWithHtmlFallback,
        "^/alpha(?:/|$)": apiProxy,
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (/node_modules\/(react|react-dom|react-router)\//.test(id)) return "vendor-react";
            if (/node_modules\/echarts\//.test(id)) return "vendor-charts";
            return undefined;
          },
        },
      },
    },
  };
});
