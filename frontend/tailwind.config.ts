/**
 * tailwind.config.ts — 全局唯一底层事实
 *
 * 注册范围：仅「颜色 / 字体 / 圆角 / 间距」四类令牌，映射到 main/index.css 的 CSS 变量块
 * 颜色真值：唯一真相 = main/index.css 的 :root 变量，禁止在此硬编码色值
 * 禁止：注册 fontSize 等四类之外的定制（字号规格由 index.css 的 CSS 变量控制）
 * 增改删：须人工确认
 */
import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}", "./main/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // ===== 颜色令牌（真值见 main/index.css :root）=====
      colors: {
        // 文字三档（真值见 index.css :root 的 --fg-1/2/3）
        fg: {
          1: "hsl(var(--fg-1) / <alpha-value>)",
          2: "hsl(var(--fg-2) / <alpha-value>)",
          3: "hsl(var(--fg-3) / <alpha-value>)",
        },
        // 表面系统（background → card → border，3 色）
        border: "hsl(var(--border) / <alpha-value>)",
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        // 文字三色：主=foreground / 辅=muted-foreground / 弱=muted-foreground 降透明度 / 高亮=primary
        muted: {
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        // 主辅两色：蓝 primary / 橙 warning
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
          strong: "hsl(var(--primary-strong) / <alpha-value>)",
          muted: "hsl(var(--primary-muted) / <alpha-value>)",
        },
        
        // 语义色：红 danger / 绿 success / 橙 warning / 蓝 info / waiting 复用 primary-strong（挂起·等待·冒烟）
        danger: {
          DEFAULT: "hsl(var(--danger) / <alpha-value>)",
          foreground: "hsl(var(--danger-foreground) / <alpha-value>)",
        },
        success: "hsl(var(--success) / <alpha-value>)",
        warning: "hsl(var(--warning) / <alpha-value>)",
        info: "hsl(var(--info) / <alpha-value>)",
        waiting: "hsl(var(--waiting) / <alpha-value>)",

        // 图表令牌
        chart: {
          grid: "hsl(var(--chart-grid) / <alpha-value>)",
          text: "hsl(var(--chart-text) / <alpha-value>)",
          axis: "hsl(var(--chart-axis) / <alpha-value>)",
          compareA: "hsl(var(--chart-compare-a) / <alpha-value>)",
          compareB: "hsl(var(--chart-compare-b) / <alpha-value>)",
        },
      },
      // ===== 间距令牌（真值见 index.css :root 的 --gap-*）=====
      spacing: {
        text: "var(--gap-text)",
        block: "var(--gap-block)",
      },
      // ===== 字体令牌 =====
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        serif: ["Georgia", "Songti SC", "Noto Serif SC", "serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      // ===== 圆角令牌 =====
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
} satisfies Config;
