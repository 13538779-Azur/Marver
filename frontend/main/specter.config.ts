// frontend/main/specter.config.ts —— 自检配置（唯一出口）
// 规则、错误码、白名单都在这里；viteCheck 只执行，不认识任何具体规则/路径。
// 以后调标准：只改本文件。
// ── 错误码 → 中文名 / 层 / 级别 ──
export type Level = "error" | "warn";
export type Layer = "L1" | "L2" | "L3";
export const ERR_ZH: Record<string, { zh: string; layer: Layer; level: Level }> = {
  "Vite:import-analysis": { zh: "导入解析失败", layer: "L2", level: "error" },
  "Vite:oxc":             { zh: "编译/转换失败", layer: "L2", level: "error" },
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
  "TypeError":     { zh: "值类型不符", layer: "L2", level: "error" },
  "ReferenceError":{ zh: "变量不存在", layer: "L2", level: "error" },
  "ImportError":   { zh: "导入失败", layer: "L2", level: "error" },
  "ui-specter:primitive":   { zh: "手写原生控件", layer: "L3", level: "error" },
  "ui-specter:color":       { zh: "硬编码色值", layer: "L3", level: "error" },
  "ui-specter:palette":     { zh: "Tailwind 色板类", layer: "L3", level: "error" },
  "ui-specter:deep-path":   { zh: "深路径引用", layer: "L3", level: "error" },
  "ui-specter:font-combo":  { zh: "手拼字号＋颜色", layer: "L3", level: "error" },
  "ui-specter:raw-native":  { zh: "手写原生件", layer: "L3", level: "error" },
  "ui-specter:arbitrary":   { zh: "arbitrary 尺寸", layer: "L3", level: "error" },
  "ui-specter:inline-color":{ zh: "行内字面量颜色", layer: "L3", level: "error" },
  "ui-specter:private-class":{ zh: "组件私有类越界", layer: "L3", level: "error" },
  "ui-specter:raw-style": { zh: "手写样式（字号/间距/圆角/阴影/字重）", layer: "L3", level: "error" },
  "ui-specter:cursor":    { zh: "手写 cursor 类", layer: "L3", level: "error" },
};

export const UNKNOWN = { zh: "未分类", layer: "L2" as Layer, level: "error" as Level };

// ── L3 （正则 + 提示）手写样式：凡有令牌定义处，禁止手写（字号/间距/圆角/阴影/字重）──
export const SPECTOR_RULES: { id: string; re: RegExp; hint: string; scope?: "className" }[] = [
  { id: "ui-specter:primitive",   re: /<table\b/g,   hint: "禁止手写 <table>：用 containers/DataTable" },
  { id: "ui-specter:primitive",   re: /<input\b/g,   hint: "禁止手写 <input>：用 @/widgets 的输入件" },
  { id: "ui-specter:primitive",   re: /<button\b/g,  hint: "禁止手写 <button>：用 @/widgets/buttons" },
  { id: "ui-specter:color",       re: /#[0-9a-fA-F]{3,8}\b/g, hint: "禁止硬编码色值：用令牌或语义类" },
  { id: "ui-specter:palette",     re: /\b(?:text|bg|border|ring|fill|stroke)-(?:red|blue|green|amber|purple|teal|slate|zinc|gray|orange|cyan|pink)-\d{2,3}\b/g, hint: "禁止 Tailwind 色板类：改用语义类（type-*）或令牌" },
  { id: "ui-specter:deep-path",   re: /from\s+["']@\/widgets\//g, hint: "禁止深路径：从 @/widgets 出口引入" },
  { id: "ui-specter:font-combo",  re: /className="[^"]*\btype-meta\b[^"]*\btext-(?:foreground|muted-foreground)\b[^"]*"/g, hint: "禁止手拼字号+颜色：用 typography 语义组件" },
  { id: "ui-specter:raw-native",  re: /<(?:select|textarea|hr)\b/g, hint: "手写原生件：用 @/widgets" },
  { id: "ui-specter:arbitrary",   re: /[-:](?:w|h|min-h|max-w|gap|p[xytrbl]?|m[xytrbl]?|text|leading|tracking|rounded)-\[[^\]]+\]/g, hint: "禁止 arbitrary 尺寸：用令牌或标准档" },
  { id: "ui-specter:inline-color",re: /(?:color|background|backgroundColor|borderColor|fill|stroke)\s*:\s*["\x27\x60]?\s*(?:#|rgba?\(?:|hsla?\(\s*[\d.])/g, hint: "禁止行内字面量颜色：用令牌" },
  { id: "ui-specter:private-class", re: /className=(?:"|\{`)[^"`]*(?:item-cell|area-box|area-region|control-dot|switch-thumb|page-bar|page-head|page-tail|card-slot)/g, hint: "禁止直接用组件私有类" },
  // 间距：只禁「非 0」的原生档位（0 值豁免），两条重复规则合并为一条
  { id: "ui-specter:raw-style", re: /\b(?:p|m|px|py|pt|pr|pb|pl|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y)-(?!0\b)\d+(?:\.\d+)?\b/g, hint: "禁止手写间距：用间距令牌（0 值豁免）", scope: "className" },
  // 圆角：只禁「裸 rounded」与未注册档（none/xl/2xl/3xl）；sm/md/lg/full 已在 config 注册，放行
  { id: "ui-specter:raw-style", re: /\brounded(?![\-\w])|\brounded(?:-[trbl]{1,2})?-(?:none|xl|2xl|3xl)\b/g, hint: "禁止手写圆角：用圆角令牌（sm/md/lg/full 已注册）", scope: "className" },
{ id: "ui-specter:raw-style", re: /\bshadow(?!-(?:sm|md|lg)\b)/g, hint: "禁止手写阴影：用阴影令牌（sm/md/lg 已注册）", scope: "className" },
  { id: "ui-specter:raw-style", re: /\bfont-(?:thin|light|normal|medium|semibold|bold|extrabold|black)\b/g, hint: "禁止手写字重：用字体令牌", scope: "className" },
  { id: "ui-specter:cursor", re: /(?:^|[\s"'`])cursor-(?:auto|default|pointer|wait|text|move|help|not-allowed|progress|grab|grabbing|col-resize|row-resize|zoom-in|zoom-out)\b/g, hint: "禁止手写 cursor-*：用 config/cursor.css 的 cur-* 语义类", scope: "className" },
];

// ── 白名单：路径分层（按 rel 路径（含 frontend/ 前缀）前缀匹配，先命中先用）──
// skip  = 整体跳过（规则与令牌定义处，自检必然命中自己）
// except= 该路径下豁免的规则 id
// 未命中的路径：规则全量生效，level = error
export interface WhitelistEntry {
  path: string;
  skip?: true;
  except?: string[];
}

export const WHITELIST: WhitelistEntry[] = [
  { path: "frontend/main/",              skip: true },          // 规则与令牌定义处
  { path: "frontend/main/config/",              skip: true },          // 规则与令牌定义处
  { path: "frontend/vite.config.ts",     skip: true },          // 配置文件
  { path: "frontend/tailwind.config.ts", except: ["ui-specter:inline-color"] },
  { path: "frontend/tsconfig.json",      skip: true },          // 配置文件
  { path: "frontend/tsconfig.node.json", skip: true },          // 配置文件
  { path: "frontend/postcss.config.js",  skip: true },          // 配置文件
  { path: "frontend/src/widgets/",       skip: true },
  { path: "frontend/src/containers/Page.tsx", except: ["ui-specter:private-class"] },
];

export function matchWhitelist(relPath: string): WhitelistEntry | undefined {
  return WHITELIST.find((w) => relPath.startsWith(w.path));
}
