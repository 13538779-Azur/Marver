/**
 * viteCheck2.ts —— 前端业务基础自检（第二层）
 * 规则/错误码/白名单不再内嵌，
 * 全部 import 自 ./specter.config（唯一出口）。调标准只改配置文件。
 * npx tsx main/viteCheck.ts 全量
 * npx tsx main/viteCheck.ts --page track
 * npx tsx main/viteCheck.ts --from inbox.txt
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ERR_ZH, UNKNOWN, SPECTOR_RULES, matchWhitelist } from "./specter.config";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, "..");
const REPO = path.resolve(FRONTEND, "..");
const TRACK_DIR = process.env.MARVER_TRACK_DIR || path.join(REPO, 'data', 'rebuild');
  ? path.resolve(process.env.MARVER_TRACK_DIR)
  : path.join(REPO, "data", "run_track");
const ERR_FILE = path.join(TRACK_DIR, "error.jsonl");
const TSC_BIN = path.join(FRONTEND, "node_modules", ".bin", "tsc");

// ── 找问题：tsc --noEmit ────────────────────────────────
interface Problem {
  file: string;
  line: number;
  code: string;
  msg: string;
  source?: "tsc" | "inbox";
}
const TSC_LOC = /^(.+?)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s+(.*)$/;
const TSC_NOLOC = /^error\s+(TS\d+):\s+(.*)$/;
const ANSI = /\u001b\[[0-9;]*m/g;

function rel(p: string): string {
  const abs = path.isAbsolute(p) ? p : path.resolve(FRONTEND, p);
  return path.relative(REPO, abs).split(path.sep).join("/");
}

function parseTsc(out: string): Problem[] {
  const problems: Problem[] = [];
  for (const raw of out.split(/\r?\n/)) {
    const line = raw.replace(ANSI, "").trim(); // 手粘的 txt 常带颜色码，先剥
    if (!line) continue;
    const m = TSC_LOC.exec(line);
    if (m) {
      problems.push({ file: rel(m[1]), line: Number(m[2]), code: m[4], msg: m[5] });
      continue;
    }
    const g = TSC_NOLOC.exec(line);
    if (g) problems.push({ file: "(project)", line: 0, code: g[1], msg: g[2] });
  }
  return problems;
}

function runTsc(): { ok: boolean; out: string; missing: boolean } {
  if (!fs.existsSync(TSC_BIN)) return { ok: false, out: "tsc not found", missing: true };
  const r = spawnSync(TSC_BIN, ["--noEmit"], { cwd: FRONTEND, encoding: "utf8" });
  const out = `${r.stdout || ""}\n${r.stderr || ""}`;
  return { ok: r.status === 0, out, missing: false };
}

// ── 落盘 ────────────────────────────────────────────────
interface Rec {
  id: string;
  ts: string;
  trace: string;
  channel: string;
  action: string;
  error_type: string;
  msg: string;
  frame: string;
  sig: string;
  cmd: string;
  context: Record<string, unknown>;
  state: "open";
}

function now(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function sigOf(code: string, file: string): string {
  return createHash("sha1").update(`${code}|${file}`).digest("hex").slice(0, 8).toUpperCase();
}

function rec(
  errorType: string,
  msg: string,
  frame: string,
  sig: string,
  detail: Record<string, unknown>
): Rec {
  const ts = now();
  return {
    id: createHash("sha1").update(`${sig}|${ts}|${Math.random()}`).digest("hex").slice(0, 13),
    ts,
    trace: "",
    channel: "viteCheck",
    action: "viteCheck",
    error_type: errorType,
    msg,
    frame,
    sig,
    cmd: "",
    context: { detail },
    state: "open",
  };
}

function append(recs: Rec[]): void {
  if (!recs.length) return;
  fs.mkdirSync(TRACK_DIR, { recursive: true });
  fs.appendFileSync(ERR_FILE, recs.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
}

// ── uiSpecter：标准检察官（L3，只记录，不阻断编译、不影响退出码）──────
// 规则与白名单全部来自 specter.config，本文件不认识任何具体规则/路径。
interface SpectorHit {
  id: string;
  file: string;
  line: number;
  hint: string;
  snippet: string;
}

const PAGES_DIR = path.join(FRONTEND, "src", "pages");
function walkPages(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkPages(full, out);
    else if (e.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

/** 扫描范围：整个 frontend，排除依赖目录与不可扫类型 */
const SCAN_SKIP_DIR = new Set(["node_modules", "dist", "data", ".git", "public", ".cache"]);
const SCAN_SKIP_EXT = /\.(json|lock|bak|map|png|jpe?g|gif|svg|ico|woff2?|ttf|mp4|webm|zip)$/i;
const SCAN_EXT = /\.(tsx?|css)$/i;

function walkSource(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SCAN_SKIP_DIR.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkSource(full, out);
    else if (SCAN_EXT.test(e.name) && !SCAN_SKIP_EXT.test(e.name)) out.push(full);
  }
  return out;
}

// 剥离注释（保持行数与字符串字面量），避免规则命中注释文字
function stripComments(src: string): string {
  const out = src.split("");
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      i++;
      while (i < n) {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") { out[i] = " "; i++; }
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      out[i] = " "; out[i + 1] = " "; i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] !== "\n") out[i] = " ";
        i++;
      }
      if (i < n) { out[i] = " "; out[i + 1] = " "; i += 2; }
      continue;
    }
    i++;
  }
  return out.join("");
}

function runUiSpecter(pageArg: string): SpectorHit[] {
  const hits: SpectorHit[] = [];
  for (const abs of walkSource(FRONTEND)) {
    const relPath = rel(abs);
    if (pageArg && !relPath.toLowerCase().includes(pageArg.toLowerCase())) continue;
    // 白名单（唯一出口 specter.config）
    const wl = matchWhitelist(relPath);
    if (wl?.skip) continue;
    const raw = fs.readFileSync(abs, "utf8");
    // 剥离注释后再做规则匹配，避免注释文字被误报；行数保持不变
    const code = stripComments(raw);
    const lines = raw.split("\n");
    const CLASSNAME_RE = /className\s*=\s*(?:"[^"]*"|\{`[^`]*`\})/g;
    for (const rule of SPECTOR_RULES) {
      if (wl?.except?.includes(rule.id)) continue;
      // scope=className：只在 className 属性的值内匹配，避免命中变量名
      let hitLine = 0;
      if (rule.scope === "className") {
        CLASSNAME_RE.lastIndex = 0;
        let cm: RegExpExecArray | null;
        while ((cm = CLASSNAME_RE.exec(code))) {
          rule.re.lastIndex = 0;
          if (rule.re.exec(cm[0])) {
            hitLine = code.slice(0, cm.index).split("\n").length;
            break;
          }
        }
      } else {
        rule.re.lastIndex = 0;
        const m = rule.re.exec(code);
        if (m) hitLine = code.slice(0, m.index).split("\n").length;
      }
      if (!hitLine) continue; // 每规则每文件只取首个命中，避免刷屏
      hits.push({
        id: rule.id,
        file: relPath,
        line: hitLine,
        hint: rule.hint,
        snippet: (lines[hitLine - 1] || "").trim().slice(0, 80),
      });
    }
  }
  return hits;
}

// ── inbox：兜底数据流（只追加，永不 truncate）──────────────────
// 游标不另存状态文件，落在台账本轮第一条记录的 context.inbox_cursor 上。
const INBOX_FILE = path.join(TRACK_DIR, "inbox.txt");

function readInboxCursor(): number {
  if (!fs.existsSync(ERR_FILE)) return 0;
  let cur = 0;
  for (const ln of fs.readFileSync(ERR_FILE, "utf8").split("\n")) {
    if (!ln.trim()) continue;
    try {
      const c = JSON.parse(ln)?.context?.inbox_cursor;
      if (typeof c === "number") cur = c;
    } catch {
      /* 坏行跳过 */
    }
  }
  return cur;
}

function scanInbox(pageArg: string): { hits: Problem[]; next: number } {
  if (!fs.existsSync(INBOX_FILE)) return { hits: [], next: readInboxCursor() };
  const size = fs.statSync(INBOX_FILE).size;
  let cursor = readInboxCursor();
  if (size < cursor) cursor = 0; // 文件被重建/替换：游标归零，靠 sig 去重兜底
  const text = fs.readFileSync(INBOX_FILE).subarray(cursor).toString("utf8");
  const hits = parseTsc(text).map((h) => ({ ...h, source: "inbox" as const })); // 带位置的诊断走同一套解析
  // 无位置的裸行：不静默丢弃，进“未分类”
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(ANSI, "").trim();
    if (!line) continue;
    if (TSC_LOC.test(line) || TSC_NOLOC.test(line)) continue;
    hits.push({
      file: "(inbox)",
      line: 0,
      code: "INBOX",
      msg: line.slice(0, 200),
      source: "inbox" as const,
    });
  }
  const filtered = pageArg
    ? hits.filter(
        (h) => h.file === "(inbox)" || h.file.toLowerCase().includes(pageArg.toLowerCase())
      )
    : hits;
  return { hits: filtered, next: size };
}

// ── 关闭旧记录：只在全量模式追加 FIXED，绝不原地改 state ─────────
function closeStale(thisRound: { sigs: string[]; ids: string[]; tscOk: boolean }): number {
  if (!fs.existsSync(ERR_FILE)) return 0;
  const all: any[] = [];
  for (const ln of fs.readFileSync(ERR_FILE, "utf8").split("\n")) {
    if (!ln.trim()) continue;
    try {
      all.push(JSON.parse(ln));
    } catch {
      /* skip */
    }
  }
  const closed = new Set<string>();
  for (const r of all) {
    const iid = r.context?.detail?.incident_id ?? r.context?.incident_id;
    if (r.error_type === "FIXED" && iid) closed.add(String(iid));
  }
  const out: Rec[] = [];
  for (const r of all) {
    if (!r.id || r.state !== "open" || closed.has(r.id)) continue;
    if (r.error_type === "PASS" || r.error_type === "BASELINE" || r.error_type === "FIXED") continue;
    if (thisRound.ids.includes(r.id)) continue; // 本轮刚写入的不参与
    const src = r.context?.detail?.source;
    if ((src === "tsc" || src === "inbox") && !thisRound.tscOk) continue;
    if (src === "spector" && thisRound.sigs.includes(r.sig)) continue;
    if (src !== "tsc" && src !== "inbox" && src !== "spector") continue; // probe 与无 source 的存量：不自动关
    out.push(
      rec("FIXED", "已修｜本轮全量未复现", r.frame || "", "FIXED", {
        incident_id: r.id,
        source: src,
        note: "full scan",
      })
    );
  }
  if (out.length) append(out);
  return out.length;
}

function main(argv: string[]): number {
  const pageArg = argv.includes("--page") ? argv[argv.indexOf("--page") + 1] || "" : "";
  const fromArg = argv.includes("--from") ? argv[argv.indexOf("--from") + 1] || "" : "";

  let t: { ok: boolean; out: string; missing: boolean };
  if (fromArg) {
    if (!fs.existsSync(fromArg)) {
      console.error(`✗ 找不到 ${fromArg}`);
      return 2;
    }
    t = { ok: true, out: fs.readFileSync(fromArg, "utf8"), missing: false };
  } else {
    t = runTsc();
    if (t.missing) {
      console.error(`✗ 找不到 ${TSC_BIN}，这不是 viteCheck 的问题，是安装缺失`);
      return 2;
    }
  }

  let problems = parseTsc(t.out);
  if (pageArg) {
    const key = pageArg.toLowerCase();
    problems = problems.filter((p) => p.file.toLowerCase().includes(key));
  }

  // 基线只落一次：看文件里有没有 BASELINE，而不是看文件在不在
  let hasBaseline = false;
  if (fs.existsSync(ERR_FILE)) {
    hasBaseline = fs.readFileSync(ERR_FILE, "utf8").includes('"sig":"BASELINE"');
  }

  const tscClean = problems.length === 0; // 仅编译面，不含 inbox

  // inbox 兜底流：只读增量（--from 模式跳过，避免双读）
  let inboxCursor = readInboxCursor();
  if (!fromArg) {
    const ib = scanInbox(pageArg);
    problems = problems.concat(ib.hits);
    inboxCursor = ib.next;
  }

  // uiSpecter 在编译通过之后执行（L3，不影响退出码）
  const spector = runUiSpecter(pageArg);

  const recs: Rec[] = [];
  if (!hasBaseline) {
    recs.push(rec("BASELINE", "first run", "viteCheck", "BASELINE", { track_dir: TRACK_DIR }));
  }
  // 编译面（L2）：有则逐条记问题，无则记一条 PASS
  if (problems.length) {
    for (const p of problems) {
      const zh = ERR_ZH[p.code] || UNKNOWN;
      recs.push(
        rec(p.code, `${zh.zh}｜${p.msg}`, `${p.file}:${p.line}`, sigOf(p.code, p.file), {
          zh: zh.zh,
          layer: zh.layer,
          level: zh.level,
          line: p.line,
          source: p.source ?? (fromArg ? "inbox" : "tsc"),
        })
      );
    }
  } else {
    recs.push(rec("PASS", "no problems", "viteCheck", "PASS", { scope: pageArg || "all" }));
  }
  // 标准面（L3）：只记录
  for (const v of spector) {
    const zh = ERR_ZH[v.id] || UNKNOWN;
    recs.push(
      rec(v.id, `${v.hint}｜${v.snippet}`, `${v.file}:${v.line}`, sigOf(v.id, v.file), {
        zh: zh.zh,
        layer: zh.layer,
        level: zh.level,
        line: v.line,
        source: "spector",
      })
    );
  }
  // 游标落在本轮第一条记录里（不新增状态文件）
  if (recs.length) (recs[0].context as any).inbox_cursor = inboxCursor;
  append(recs);

  // 全量模式才判“是否已消失”；过滤跑不算证据
  let closed = 0;
  if (!pageArg && !fromArg) {
    closed = closeStale({
      sigs: spector.map((v) => sigOf(v.id, v.file)),
      ids: recs.map((r) => r.id),
      tscOk: tscClean,
    });
  }

  // 终端汇总：未分类不为零必须显示。崩溃=编译问题总数（TSxxxx 只计总数）；不规范=ui-specter 违规；未分类=无位置裸行
  const unknown = problems.filter((p) => p.code === "INBOX").length;
  const errs = problems.length - unknown;
  const src = fromArg ? `from ${path.basename(fromArg)}` : t.ok ? "tsc PASS" : "tsc FAIL";
  console.log("");
  console.log(` viteCheck ${src} scope=${pageArg || "all"}`);
  console.log(` 崩溃 ${errs} 不规范 ${spector.length} 未分类 ${unknown}`);
  if (unknown) console.log(` ⚠ 未分类 ${unknown} 条需人工归档`);
  if (closed) console.log(` 关闭 ${closed}`);
  console.log(` → ${path.relative(REPO, ERR_FILE)}`);
  return errs > 0 ? 1 : 0;
}

const IS_CLI = process.argv[1]
  ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  : false;
if (IS_CLI) process.exit(main(process.argv.slice(2)));

// ── dev 探针：由 vite.config 注册，落到同一条 error.jsonl ──────
export function marverTrack(): any {
  let last = "";
  let snap = "";
  const PROBLEM_SNAPSHOT = path.join(TRACK_DIR, "frontend_problem.json");
  // /__frontend_problem：GET 只读它，?refresh=1 才现算
  return {
    name: "marver-track",
    apply: "serve" as const,
    configureServer(server: any) {
      // 第二层只读出口：刷新即查一次，返回当次结果（按 path 对齐）
      server.middlewares.use("/__frontend_problem", (req: any, res: any) => {
        if (req.method !== "GET") {
          res.statusCode = 405;
          res.end();
          return;
        }
        if (!String(req.url || "").includes("refresh=1")) {
          // 内存易失：没有当次结果就读账本，账本才是持久事实
          if (!snap && fs.existsSync(PROBLEM_SNAPSHOT)) {
            try {
              snap = fs.readFileSync(PROBLEM_SNAPSHOT, "utf8");
            } catch {
              /* 读不动就当没有 */
            }
          }
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.end(snap || JSON.stringify({ vite: [], rules: [], generated_at: null }));
          return;
        }
        const t = runTsc();
        const vite = t.missing
          ? []
          : parseTsc(t.out).map((x) => ({
              path: x.file,
              line: x.line,
              rule: x.code,
              zh: (ERR_ZH[x.code] || UNKNOWN).zh,
            }));
        const rules = runUiSpecter("").map((h) => ({
          path: h.file,
          line: h.line,
          rule: h.id,
          zh: (ERR_ZH[h.id] || UNKNOWN).zh,
        }));
        // 本轮结果先落盘（只追加），再把同一份给树，界面永远读当次结果
        const rows: Rec[] = [];
        const seen = new Set<string>();
        for (const x of parseTsc(t.missing ? "" : t.out)) {
          const zh = ERR_ZH[x.code] || UNKNOWN;
          const sig = sigOf(x.code, x.file);
          if (seen.has(sig)) continue;
          seen.add(sig);
          rows.push(
            rec(x.code, x.msg, `${x.file}:${x.line}`, sig, {
              zh: zh.zh,
              layer: zh.layer,
              level: zh.level,
              line: x.line,
              source: "tsc",
            })
          );
        }
        for (const h of runUiSpecter("")) {
          const zh = ERR_ZH[h.id] || UNKNOWN;
          const sig = sigOf(h.id, h.file);
          if (seen.has(sig)) continue;
          seen.add(sig);
          rows.push(
            rec(h.id, h.hint, `${h.file}:${h.line}`, sig, {
              zh: zh.zh,
              layer: zh.layer,
              level: zh.level,
              line: h.line,
              source: "spector",
            })
          );
        }
        append(rows);
        res.setHeader("content-type", "application/json; charset=utf-8");
        snap = JSON.stringify({ vite, rules, generated_at: now() });
        try {
          fs.writeFileSync(PROBLEM_SNAPSHOT, snap);
        } catch {
          /* 落盘失败不影响返回 */
        }
        res.end(snap);
      });

      const logger = server.config.logger;
      const orig = logger.error.bind(logger);
      logger.error = (msg: string, options?: any) => {
        orig(msg, options);
        const text = String(msg).replace(ANSI, "");
        if (!/Failed to resolve import|Plugin:|error TS|Internal server error/i.test(text)) return;
        if (text === last) return;
        last = text;
        const pluginRaw = /Plugin:\s*(\S+)/.exec(text)?.[1] || "";
        const code = pluginRaw ? `Vite:${pluginRaw.replace(/^vite:/, "")}` : "Vite:oxc";
        const loc = /\u256d\u2500\[\s*([^:\]]+):(\d+):(\d+)\s*\]/.exec(text);
        const fileRaw = /File:\s*([^\s]+)/.exec(text)?.[1] || loc?.[1];
        const line = loc ? Number(loc[2]) : 0;
        const zh = ERR_ZH[code] || UNKNOWN;
        const frame = fileRaw ? `${rel(fileRaw)}:${line}` : "vite.config";
        append([
          rec(code, text.split("\n")[0].slice(0, 200), frame, sigOf(code, fileRaw || "vite.config"), {
            zh: zh.zh,
            layer: zh.layer,
            level: zh.level,
            line,
            source: "probe",
          }),
        ]);
      };
    },
  };
}
