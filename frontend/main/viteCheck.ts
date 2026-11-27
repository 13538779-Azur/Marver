/**
 * viteCheck.ts —— 前端业务基础自检（第二层）
 *
 * 三件事，一次运行做完：
 *   ① 找问题：跑 `tsc --noEmit`，或读一份手工 txt（--from）
 *   ② 分类：按 ERR_ZH 映射成 中文名 + layer + level，未知码进"未分类"
 *   ③ 落盘：append 到 data/run_track/error.jsonl（一条流，不另开文件）
 *
 * 不含规范检查。uiSpector 由调用方在本文件之后插入。
 * 不定义主动/被动：谁调都跑一次、产一份记录。
 *
 * 用法：
 *   npx tsx main/viteCheck.ts                     全量
 *   npx tsx main/viteCheck.ts --page track        只看路径含 track 的
 *   npx tsx main/viteCheck.ts --from inbox.txt    解析手工 txt（页面报错 / bash 报错）
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, "..");
const REPO = path.resolve(FRONTEND, "..");
const TRACK_DIR = process.env.MARVER_TRACK_DIR
  ? path.resolve(process.env.MARVER_TRACK_DIR)
  : path.join(REPO, "data", "run_track");
const ERR_FILE = path.join(TRACK_DIR, "error.jsonl");
const TSC_BIN = path.join(FRONTEND, "node_modules", ".bin", "tsc");

// ── 分类：错误码 → 中文名 + 层 + 级别（唯一一份，别处只 import）──────
type Level = "error" | "warn";
type Layer = "L1" | "L2" | "L3";

const ERR_ZH: Record<string, { zh: string; layer: Layer; level: Level }> = {
  "Vite:import-analysis": { zh: "导入解析失败", layer: "L2", level: "error" },
  "Vite:oxc": { zh: "编译/转换失败", layer: "L2", level: "error" },
  "TS2304": { zh: "找不到名称", layer: "L2", level: "error" },
  "TS2300": { zh: "标识符重复声明", layer: "L2", level: "error" },
  "TS2322": { zh: "类型不可赋值", layer: "L2", level: "error" },
  "TS2339": { zh: "属性不存在", layer: "L2", level: "error" },
  "TS2345": { zh: "实参类型不匹配", layer: "L2", level: "error" },
  "TS2367": { zh: "比较恒不成立", layer: "L2", level: "error" },
  "TS2741": { zh: "缺少必填属性", layer: "L2", level: "error" },
  "TS7006": { zh: "参数隐式 any", layer: "L2", level: "error" },
  "TS6133": { zh: "声明未使用", layer: "L2", level: "warn" },
  "TS6192": { zh: "导入未使用", layer: "L2", level: "warn" },
  "TypeError": { zh: "值类型不符", layer: "L2", level: "error" },
  "ReferenceError": { zh: "变量不存在", layer: "L2", level: "error" },
  "ImportError": { zh: "导入失败", layer: "L2", level: "error" },
  "ui-specter:primitive": { zh: "手写原生控件", layer: "L3", level: "error" },
  "ui-specter:color": { zh: "硬编码色值", layer: "L3", level: "error" },
  "ui-specter:deep-path": { zh: "深路径引用", layer: "L3", level: "error" },
  "ui-specter:font-combo": { zh: "手拼字号＋颜色", layer: "L3", level: "error" },
};

const UNKNOWN = { zh: "未分类", layer: "L2" as Layer, level: "error" as Level };

// ── 找问题：tsc --noEmit ────────────────────────────────
interface Problem {
  file: string;
  line: number;
  code: string;
  msg: string;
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

function rec(errorType: string, msg: string, frame: string, sig: string, detail: Record<string, unknown>): Rec {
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

// ── 主流程 ──────────────────────────────────────────────
// uiSpector 的插入点：编译通过之后、落盘之前，由调用方接一层。
const NOT_INSERTED = "uiSpector@after-compile";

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
  const recs: Rec[] = [];
  if (!hasBaseline) {
    recs.push(rec("BASELINE", "first run", "viteCheck", "BASELINE", {
      track_dir: TRACK_DIR,
      inserted: NOT_INSERTED,
    }));
  }

  if (problems.length) {
    for (const p of problems) {
      const zh = ERR_ZH[p.code] || UNKNOWN;
      recs.push(rec(p.code, `${zh.zh}｜${p.msg}`, `${p.file}:${p.line}`, sigOf(p.code, p.file), {
        zh: zh.zh,
        layer: zh.layer,
        level: zh.level,
        line: p.line,
      }));
    }
    append(recs);
  } else {
    recs.push(rec("PASS", "no problems", "viteCheck", "PASS", { scope: pageArg || "all" }));
    append(recs);
  }

  // 终端汇总：三栏，未分类不为零必须显示
  const errs = problems.filter((p) => (ERR_ZH[p.code] || UNKNOWN).level === "error").length;
  const warns = problems.length - errs;
  const unknown = problems.filter((p) => !ERR_ZH[p.code]).length;
  const src = fromArg ? `from ${path.basename(fromArg)}` : t.ok ? "tsc PASS" : "tsc FAIL";

  console.log("");
  console.log(`  viteCheck  ${src}  scope=${pageArg || "all"}`);
  console.log(`  崩溃 ${errs}   不规范 ${warns}   未分类 ${unknown}`);
  console.log(`  → ${path.relative(REPO, ERR_FILE)}`);
  return problems.length === 0 ? 0 : 1;
}

const IS_CLI = process.argv[1]
  ? path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  : false;

if (IS_CLI) process.exit(main(process.argv.slice(2)));


// ── dev 探针：由 vite.config 注册，落到同一条 error.jsonl ──────
export function marverTrack(): any {
  let last = "";
  return {
    name: "marver-track",
    apply: "serve" as const,
    configureServer(server: any) {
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
        append([rec(code, text.split("\n")[0].slice(0, 200), frame, sigOf(code, fileRaw || "vite.config"), {
          zh: zh.zh, layer: zh.layer, level: zh.level, line,
        })]);
      };
    },
  };
}
