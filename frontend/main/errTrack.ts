/**
 * errTrack.ts —— Vite 报错上报
 *
 * 唯一职责：dev 期把 Vite 的报错送到 /api/log，同一段文本一次会话只报一次。
 * 由 vite.config 调用；配置只调用，不实现。
 */
export function marverErrTrack(): any {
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
