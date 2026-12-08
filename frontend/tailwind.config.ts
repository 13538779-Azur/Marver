/**
 * tailwind.config.ts — 全局唯一底层事实
 *
 * 注册范围：仅「颜色 / 字体 / 圆角 / 间距·高度 / 线宽」五类令牌，映射到 main/index.css 的 CSS 变量块
 * 颜色真值：唯一真相 = main/index.css 的 :root 变量，禁止在此硬编码色值
 * 禁止：注册 fontSize 等四类之外的定制（字号规格由 index.css 的 CSS 变量控制）
 * 增改删：须人工确认
 */
import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}", "./main/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // ═══ 1. 颜色令牌（真值见 main/index.css :root）═══
      colors: {
        // 1.1 表面 3 色：background → card → border
        background: "hsl(var(--background) / <alpha-value>)",
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
        border: "hsl(var(--border) / <alpha-value>)",

        // 1.2 文字 3 档（fg 为真值三档；foreground / muted 为语义别名）
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        fg: {
          1: "hsl(var(--fg-1) / <alpha-value>)",
          2: "hsl(var(--fg-2) / <alpha-value>)",
          3: "hsl(var(--fg-3) / <alpha-value>)",
        },
        muted: {
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },

        // 1.3 强调：蓝 primary
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
          strong: "hsl(var(--primary-strong) / <alpha-value>)",
          muted: "hsl(var(--primary-muted) / <alpha-value>)",
        },

        // 1.4 语义：红 danger / 绿 success / 橙 warning / 蓝 info / waiting 复用 primary-strong
        danger: {
          DEFAULT: "hsl(var(--danger) / <alpha-value>)",
          foreground: "hsl(var(--danger-foreground) / <alpha-value>)",
        },
        success: "hsl(var(--success) / <alpha-value>)",
        warning: "hsl(var(--warning) / <alpha-value>)",
        info: "hsl(var(--info) / <alpha-value>)",
        waiting: "hsl(var(--waiting) / <alpha-value>)",

        // 1.5 图表令牌
        chart: {
          grid: "hsl(var(--chart-grid) / <alpha-value>)",
          text: "hsl(var(--chart-text) / <alpha-value>)",
          axis: "hsl(var(--chart-axis) / <alpha-value>)",
          compareA: "hsl(var(--chart-compare-a) / <alpha-value>)",
          compareB: "hsl(var(--chart-compare-b) / <alpha-value>)",
        },
      },

      // ═══ 2. 间距阶梯（真值见 index.css :root 的 --gap-*）═══
      spacing: {
        micro: "var(--gap-micro)",   // 4px  微距
        inline: "var(--gap-inline)", // 6px  行内
        text: "var(--gap-text)",     // 8px  文间
        md: "var(--gap-md)",         // 12px 中距
        block: "var(--gap-block)",   // 16px 块距
        lg: "var(--gap-lg)",         // 24px 大距
        "2xl": "var(--gap-2xl)",      // 32px 页距
      },

      // ═══ 3. 高度阶梯（真值见 index.css :root 的 --h-*；出口 min-h-*）═══
      // maxWidth 阶梯（真值见 config/panel.css 的 --panel-w-*）
      // 阴影阶梯（真值见 index.css :root 的 --shadow-*）
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },

      maxWidth: {
        "panel-sm": "var(--panel-w-sm)",
        "panel-md": "var(--panel-w-md)",
        "panel-pop": "var(--panel-w-pop)",
        "panel-lg": "var(--panel-w-lg)",
        "panel-xl": "var(--panel-w-xl)",
        "panel-2xl": "var(--panel-w-2xl)",
        "panel-rail": "var(--panel-w-rail)",
      },

      // maxHeight 阶梯（视口比例）
      maxHeight: {
        "60vh": "60vh",
      },

      minHeight: {
        xs: "var(--h-xs)",     // 24px
        sm: "var(--h-sm)",     // 32px
        md: "var(--h-md)",     // 36px
        lg: "var(--h-lg)",     // 40px
        xl: "var(--h-xl)",     // 80px
        "2xl": "var(--h-2xl)", // 200px
        "3xl": "var(--h-3xl)", // 360px
        "4xl": "var(--h-4xl)", // 48px
      },

      // ═══ 4. 线宽阶梯（真值见 index.css :root 的 --w-*）═══
      width: {
        thin: "var(--w-thin)",   // 2px 极细分隔线
        guide: "var(--w-guide)", // 2px 时序引导线
        icon: "var(--icon)",
        "icon-sm": "var(--icon-sm)",
        "icon-lg": "var(--icon-lg)",
        "icon-xs": "var(--icon-xs)",
        sidebar: "var(--w-sidebar)",
        panel: "var(--w-panel)",
        "sidebar-collapsed": "var(--w-sidebar-collapsed)",
      },
      height: {
        icon: "var(--icon)",
        "icon-sm": "var(--icon-sm)",
        "icon-lg": "var(--icon-lg)",
        "icon-xs": "var(--icon-xs)",
        row: "var(--row)",
        xs: "var(--h-xs)",
        sm: "var(--h-sm)",
        md: "var(--h-md)",
        lg: "var(--h-lg)",
        "4xl": "var(--h-4xl)",
        xl: "var(--h-xl)",
      },

      // ═══ 5. 字体令牌 ═══
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },

      // ═══ 6. 线宽令牌 ═══
      borderWidth: {
        DEFAULT: "var(--border-w)",
      },

      // ═══ 7. 圆角令牌 ═══
      borderRadius: {
        lg: "var(--radius)",
        md: "var(--radius-md)",
        sm: "var(--radius-sm)",
        full: "var(--radius-full)",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
} satisfies Config;
