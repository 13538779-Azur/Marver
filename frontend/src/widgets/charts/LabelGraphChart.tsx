/**
 * widgets/charts/LabelGraphChart.tsx —— 收敛面板（ECharts custom 自绘）。
 *
 * 为什么 custom：画布要"每列一套自己的档位刻度"，而跨列的收敛线在原生
 * cartesian 序列里没有对应写法（一条线只能属于一个 grid/轴）。所以只用一个
 * 隐藏纵轴 + 自己算坐标，点、线、果节点一次 renderItem 画完。
 *
 * 几何：x = 第几个因（0..n-1），最后一列 x = n 是果；y = 列内行号（0 顶档）。
 * 行距 = 画布高 / rowMax，rowMax ≤ 13。
 *
 * 颜色暂用占位常量，令牌化留到最后统一处理（TODO: token）。
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { LadderView } from "./graphToLadder";

const C_FAINT = "#64748b";
const C_STRONG = "#22c55e";
const C_RESULT = "#2dd4bf";
const C_LINE = "#38bdf8";
const C_TEXT = "#94a3b8";

type Item = {
  value: [number, number];
  kind: "ladder" | "mark" | "line" | "result";
  text?: string;
  to?: [number, number];
};

export function LabelGraphChart({ view, height = 520 }: { view: LadderView; height?: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (!chartRef.current) chartRef.current = echarts.init(el);
    const inst = chartRef.current;

    const data: Item[] = [];
    for (const p of view.ladders) data.push({ value: [p.x, p.y], kind: "ladder" });
    for (const l of view.lines) data.push({ value: [l.from.x, l.from.y], kind: "line", to: [l.to.x, l.to.y] });
    for (const m of view.marks) data.push({ value: [m.x, m.y], kind: "mark", text: m.display || m.tier || "" });
    data.push({
      value: [view.result.x, view.result.y],
      kind: "result",
      text: `${view.result.display} L${view.result.grade}`,
    });

    const renderItem = (_params: any, api: any) => {
      const item = data[_params.dataIndex];
      const c = api.coord([item.value[0], item.value[1]]);

      if (item.kind === "line" && item.to) {
        const e = api.coord([item.to[0], item.to[1]]);
        return {
          type: "line",
          shape: { x1: c[0], y1: c[1], x2: e[0], y2: e[1] },
          style: { stroke: C_LINE, lineWidth: 1.5, opacity: 0.75 },
        };
      }

      if (item.kind === "ladder") {
        return {
          type: "circle",
          shape: { cx: c[0], cy: c[1], r: 4 },
          style: { fill: C_FAINT, opacity: 0.5 },
        };
      }

      if (item.kind === "mark") {
        return {
          type: "group",
          children: [
            { type: "circle", shape: { cx: c[0], cy: c[1], r: 6 }, style: { fill: C_STRONG } },
            {
              type: "text",
              style: {
                text: item.text || "",
                x: c[0] + 10,
                y: c[1],
                fill: C_STRONG,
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
          { type: "circle", shape: { cx: c[0], cy: c[1], r: 10 }, style: { fill: C_RESULT, opacity: 0.85 } },
          {
            type: "text",
            style: {
              text: item.text || "果",
              x: c[0] + 14,
              y: c[1],
              fill: C_TEXT,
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
      grid: { left: 56, right: 140, top: 44, bottom: 32 },
      xAxis: {
        type: "category" as const,
        data: [
          ...view.cols.map(c => (c.ref ? c.display || "标签" : c.rail || "?")),
          "果",
        ],
        position: "top" as const,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: C_TEXT, fontSize: 11 },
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
        splitLine: { show: true, lineStyle: { color: "#334155", type: "dashed" as const, opacity: 0.5 } },
      },
      series: [
        {
          type: "custom" as const,
          renderItem,
          data,
          encode: { x: 0, y: 1 },
          silent: true,
          z: 3,
        },
      ],
    };

    inst.setOption(option as echarts.EChartsOption, true);

    const ro = new ResizeObserver(() => inst.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, height]);

  useEffect(() => {
    return () => {
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  return <div ref={boxRef} style={{ width: "100%", height }} />;
}
