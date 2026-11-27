/**
 * main/uiGuard.ts —— vite 插件：在编译期拦截「随手写」。
 * 只扫 src/pages/**，命中即以 plugin error 抛出（dev 覆盖层 + 终端同时可见）。
 */
import type { Plugin } from "vite";

type Rule = { re: RegExp; msg: string };

const RULES: Rule[] = [
  { re: /<table\b/g, msg: "禁止手写 <table>：用 containers/DataTable" },
  { re: /<input\b/g, msg: "禁止手写 <input>：用 @/widgets 的输入件" },
  { re: /<button\b/g, msg: "禁止手写 <button>：用 @/widgets/buttons" },
  { re: /#[0-9a-fA-F]{3,8}\b/g, msg: "禁止硬编码色值：用令牌或语义类" },
  {
    re: /\b(?:text|bg|border|ring|fill|stroke)-(?:red|blue|green|amber|purple|teal|slate|zinc|gray|orange|cyan|pink)-\d{2,3}\b/g,
    msg: "禁止 Tailwind 色板类：改用语义类（type-*）或令牌",
  },
  { re: /from\s+["']@\/widgets\//g, msg: "禁止深路径：从 @/widgets 出口引入" },
  {
    re: /className="[^"]*\btype-meta\b[^"]*\btext-(?:foreground|muted-foreground)\b[^"]*"/g,
    msg: "禁止手拼字号+颜色：用 typography 语义组件（ItemTitle / CodeNote / TabText 等）",
  },
];

function lineOf(src: string, index: number): number {
  return src.slice(0, index).split("\n").length;
}

export function uiGuard(): Plugin {
  return {
    name: "marver-ui-guard",
    enforce: "pre",
    transform(code, id) {
      const norm = id.split("?")[0];
      if (!norm.includes("/src/pages/") || !/\.tsx$/.test(norm)) return null;

      for (const rule of RULES) {
        rule.re.lastIndex = 0;
        const m = rule.re.exec(code);
        if (!m) continue;
        const line = lineOf(code, m.index);
        const snippet = code.split("\n")[line - 1]?.trim().slice(0, 80) ?? "";
        this.error({
          id: norm,
          message: `[ui-guard] ${rule.msg}\n  第 ${line} 行：${snippet}`,
        });
      }
      return null;
    },
  };
}
