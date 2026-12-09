/**
 * pages/label_def/LabelCanvas.tsx —— 标签画布：一列一个因，最右一列固定是果。
 *
 * 只做
 *   把 graphToLadder 的 LadderView 画出来；把"点了一下某个档"上抛给调用方。
 * 不做
 *   不持有列状态、不拼规则树、不保存、不取数、不放任何控件（列选择与增删在页面工具条）。
 *
 * 几何
 *   横向：一因一列（≤3）+ 果 = 最多 5 列。左右边缘固定，列位按列数等分，
 *         档位线左端对齐第一列、右端对齐果列，不越界。
 *   纵向：13 行封顶，所有列同一行距、顶部对齐。
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { LadderView } from "./graphToLadder";
import { chartToken, chartSize, tierColor, chartNoteText } from "./chartTokens";

/** 档位取色统一走令牌 */
function pointColor(slot: number | null): string {
  if (slot === null) return chartToken.muted();
  return tierColor(slot);
}

/** 圆点相对列左边缘的固定缩进（px） */
const DOT_INSET = 36;
/** 阈值描述文字与圆点的固定间距（px） */
const BOUND_GAP = 14;
/* 点径 / 命中半径 / 描边 / 光晕 全部来自 chartSize 令牌 */
/** 固定三格：前两格常驻，第三格可增删。列的 x = 0/1/2 落在各自格左边界 */
export const SLOTS = 3;
/** 图表左右边距，工具栏要用同一套数值才能对齐 */
export const CANVAS_PAD = { left: 0, right: 0 };

export type RailOption = { name: string; kind: string; rows: number; display: string };

interface LabelCanvasProps {
  view: LadderView | null;
  onToggle?: (x: number, tier: string) => void;
  /** 不可点的档位集合，键为 `${x}:${tier}`（占比合计超 100 时由页面给出） */
  blocked?: Set<string>;
}

type Item = {
  value: [number, number];
  kind: "point" | "line" | "ref" | "result";
  x?: number;
  tier?: string;
  strong?: boolean;
  blocked?: boolean;
  /** 档位阈值的只读描述（如 "> 66.66"），有空才画 */
  bound?: string;
  text?: string;
  color?: string;
  to?: [number, number];
};

export function LabelCanvas({ view, onToggle, blocked }: LabelCanvasProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const dataRef = useRef<Item[]>([]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (!chartRef.current) chartRef.current = echarts.init(el);
    const inst = chartRef.current;

    if (!view) {
      dataRef.current = [];
      inst.clear();
      return;
    }

    const data: Item[] = [];

    for (const l of view.lines) {
      if (l.to.x >= view.cols.length) continue;   // 收果的线不在画布上画
      data.push({ value: [l.from.x, l.from.y], kind: "line", to: [l.to.x, l.to.y] });
    }

    const strongSet = new Set(view.marks.filter(m => m.tier).map(m => `${m.x}:${m.tier}`));
    for (const p of view.ladders) {
      data.push({
        value: [p.x, p.y],
        kind: "point",
        x: p.x,
        tier: p.tier ?? "",
        strong: strongSet.has(`${p.x}:${p.tier}`),
        blocked: !!blocked?.has(`${p.x}:${p.tier ?? ""}`),
        bound: p.bound ?? undefined,
        color: blocked?.has(`${p.x}:${p.tier ?? ""}`) ? chartToken.muted() : pointColor(p.slot),
      });
    }

    for (const m of view.marks) {
      if (m.tier) continue;
      data.push({ value: [m.x, m.y], kind: "ref", text: m.display ?? "" });
    }

    dataRef.current = data;

    const renderItem = (_params: echarts.CustomSeriesRenderItemParams, api: echarts.CustomSeriesRenderItemAPI) => {
      const item = data[_params.dataIndex];
      const c = api.coord([item.value[0], item.value[1]]);
      c[0] += DOT_INSET;

      if (item.kind === "line" && item.to) {
        const e = api.coord([item.to[0], item.to[1]]);
        e[0] += DOT_INSET;
        return {
          type: "line",
          shape: { x1: c[0], y1: c[1], x2: e[0], y2: e[1] },
          style: { stroke: chartToken.line(), lineWidth: 1.5, opacity: 0.75 },
        };
      }

      if (item.kind === "point") {
        const tone = item.color || chartToken.muted();
        const note = chartNoteText();
        /** 档位阈值的只读小字：统一贴在圆点右侧，间距固定 */
        const boundLabel = item.bound
          ? {
              type: "text" as const,
              style: {
                text: item.bound,
                x: c[0] + BOUND_GAP,
                y: c[1],
                fill: note.fill,
                fontSize: note.fontSize,
                textAlign: "left" as const,
                textVerticalAlign: "middle",
                opacity: item.blocked ? 0.55 : 0.8,
              },
            }
          : null;
        const hit = {
          type: "circle" as const,
          shape: { cx: c[0], cy: c[1], r: chartSize.hit() },
          style: { fill: "transparent" },
        };

        // 超限：只画灰点、不画命中区（点击也被 toggle 拦截）
        if (item.blocked) {
          return {
            type: "group",
            children: [
              {
                type: "circle",
                shape: { cx: c[0], cy: c[1], r: chartSize.dot() },
                style: { fill: "transparent", stroke: chartToken.muted(), lineWidth: chartSize.stroke(), opacity: 0.45 },
              },
              ...(boundLabel ? [boundLabel] : []),
            ],
          };
        }

        // 选中：实心 + 光晕（放大 1px，有明确印记）
        if (item.strong) {
          return {
            type: "group",
            children: [
              hit,
              {
                type: "circle",
                shape: { cx: c[0], cy: c[1], r: chartSize.dot() + 1 },
                style: { fill: tone },
              },
              ...(boundLabel ? [boundLabel] : []),
            ],
          };
        }

        // 未选中：空心 + 压暗（遮罩感），但仍可点
        return {
          type: "group",
          children: [
            hit,
            {
              type: "circle",
              shape: { cx: c[0], cy: c[1], r: chartSize.dot() },
              style: { fill: "transparent", stroke: tone, lineWidth: chartSize.stroke(), opacity: 0.55 },
            },
            ...(boundLabel ? [boundLabel] : []),
          ],
        };
      }

      if (item.kind === "ref") {
        return {
          type: "group",
          children: [
            { type: "circle", shape: { cx: c[0], cy: c[1], r: chartSize.dot() }, style: { fill: chartToken.primary() } },
            {
              type: "text",
              style: {
                text: item.text || "",
                x: c[0] + 10,
                y: c[1],
                fill: chartToken.primary(),
                fontSize: 11,
                textAlign: "left",
                textVerticalAlign: "middle",
              },
            },
          ],
        };
      }

      return {
        type: "group",
        children: [
          { type: "circle", shape: { cx: c[0], cy: c[1], r: chartSize.dot() }, style: { fill: chartToken.primary(), opacity: 0.9 } },
          {
            type: "text",
            style: {
              text: item.text || "果",
              x: c[0] + 14,
              y: c[1],
              fill: chartToken.text(),
              fontSize: 12,
              textAlign: "left",
              textVerticalAlign: "middle",
            },
          },
        ],
      };
    };

    const option = {
      animation: false,
      grid: { left: CANVAS_PAD.left, right: CANVAS_PAD.right, top: 16, bottom: 16 },
      xAxis: {
        type: "value" as const,
        min: 0,
        max: SLOTS,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value" as const,
        inverse: true,
        min: -0.5,
        max: view.rowMax - 0.5,
        interval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { show: true, lineStyle: { color: chartToken.grid(), type: "dashed" as const, opacity: 0.6 } },
      },
      series: [
        { type: "custom" as const, renderItem, data, encode: { x: 0, y: 1 } },
      ],
    };

    inst.setOption(option as echarts.EChartsOption, true);
    inst.off("click");
    inst.on("click", (p: { dataIndex?: number }) => {
      const item = dataRef.current[p?.dataIndex ?? -1];
      if (!item || item.kind !== "point" || item.x === undefined || !item.tier || item.blocked) return;
      onToggle?.(item.x, item.tier);
    });

    const ro = new ResizeObserver(() => inst.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, onToggle, blocked]);

  useEffect(() => {
    return () => {
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card/40">
      <div ref={boxRef} className="min-h-0 w-full flex-1" />
    </div>
  );
}
