/**
 * pages/label_def/LabelEdit/LabelCanvas.tsx —— 标签画布（左画布 + 右 Y 列），只做渲染与点选。
 *
 * 职责
 *   只做：把 graphToLadder 的 LadderView 画出来；把"点了一下某个档"上抛给调用方
 *   不做：不持有列状态、不拼规则树、不保存（这些在页面层）
 *
 * 几何
 *   列：每个因一列（左起 0..n-1），最后一列 x = n 是 Y（果）
 *   行：列内行号 0 顶档；行距 = 画布高 / rowMax（≤13），所有列同一行距、顶部对齐
 *   线：逐列推进，最后一列才收 Y（由 graphToLadder 给出）
 *   高：跟随父容器（h-full + flex-1），不写死像素
 *
 * 颜色暂用占位常量，令牌化留到最后统一处理（TODO: token）。
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { Dropdown } from "@/widgets";
import type { LadderView } from "./graphToLadder";

const C_FAINT = "#64748b";
const C_STRONG = "#22c55e";
const C_RESULT = "#2dd4bf";
const C_LINE = "#38bdf8";
const C_TEXT = "#94a3b8";

export type RailOption = { name: string; kind: string; rows: number };

interface LabelCanvasProps {
  view: LadderView | null;
  rails: RailOption[];
  canAdd: boolean;
  onToggle?: (x: number, tier: string) => void;
  onAdd?: () => void;
  onRemove?: (x: number) => void;
  onSwitch?: (x: number, rail: string) => void;
}

type Item = {
  value: [number, number];
  kind: "point" | "line" | "ref" | "result";
  x?: number;
  tier?: string;
  strong?: boolean;
  text?: string;
  to?: [number, number];
};

export function LabelCanvas({
  view,
  rails,
  canAdd,
  onToggle,
  onAdd,
  onRemove,
  onSwitch,
}: LabelCanvasProps) {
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

    // 线先入，点后入，保证点压在线之上
    for (const l of view.lines) {
      data.push({ value: [l.from.x, l.from.y], kind: "line", to: [l.to.x, l.to.y] });
    }

    const strongSet = new Set(
      view.marks.filter(m => m.tier).map(m => `${m.x}:${m.tier}`),
    );
    for (const p of view.ladders) {
      data.push({
        value: [p.x, p.y],
        kind: "point",
        x: p.x,
        tier: p.tier ?? "",
        strong: strongSet.has(`${p.x}:${p.tier}`),
      });
    }

    // 因是已有标签：该列只放一个节点
    for (const m of view.marks) {
      if (m.tier) continue;
      data.push({ value: [m.x, m.y], kind: "ref", text: m.display ?? "" });
    }

    data.push({
      value: [view.result.x, view.result.y],
      kind: "result",
      text: `${view.result.display || "果"} ${view.result.grade ? "L" + view.result.grade : "L-"}`,
    });
    dataRef.current = data;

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

      if (item.kind === "point") {
        return {
          type: "circle",
          shape: { cx: c[0], cy: c[1], r: item.strong ? 6 : 4 },
          style: { fill: item.strong ? C_STRONG : C_FAINT, opacity: item.strong ? 1 : 0.5 },
        };
      }

      if (item.kind === "ref") {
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
      grid: { left: 56, right: 140, top: 24, bottom: 24 },
      xAxis: {
        type: "category" as const,
        data: [...view.cols.map(c => (c.ref ? c.display || "标签" : c.rail || "?")), "果"],
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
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
        },
      ],
    };

    inst.setOption(option as echarts.EChartsOption, true);
    inst.off("click");
    inst.on("click", (p: any) => {
      const item = dataRef.current[p?.dataIndex ?? -1];
      if (!item || item.kind !== "point" || item.x === undefined || !item.tier) return;
      onToggle?.(item.x, item.tier);
    });

    const ro = new ResizeObserver(() => inst.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, onToggle]);

  useEffect(() => {
    return () => {
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  const colCount = (view?.cols.length ?? 0) + 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {/* ── 列头：组选择 / 增删 ── */}
      <div className="shrink-0" style={{ paddingLeft: 56, paddingRight: 140 }}>
        <div
          className="grid items-end gap-2"
          style={{ gridTemplateColumns: `repeat(${Math.max(colCount, 1)}, minmax(0, 1fr))` }}
        >
          {(view?.cols || []).map(col => (
            <div key={col.x} className="space-y-1">
              {col.ref ? (
                <div className="text-xs text-[#94a3b8] truncate">{col.display || col.rail}</div>
              ) : (
                <div className="flex items-center gap-1">
                  <Dropdown
                    className="w-full"
                    value={col.rail || ""}
                    onChange={v => onSwitch?.(col.x, v)}
                    options={rails.map(r => ({ value: r.name, label: `${r.name} · ${r.rows}` }))}
                  />
                  {onRemove && view && view.cols.length > 2 && (
                    <button
                      type="button"
                      onClick={() => onRemove(col.x)}
                      className="text-xs text-[#64748b] hover:text-[#94a3b8] px-1"
                      title="移除这一因"
                    >
                      ×
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              disabled={!canAdd}
              className="h-8 rounded border border-border/50 text-xs text-[#94a3b8] disabled:opacity-40"
              title="新增一因"
            >
              + 新增
            </button>
          )}
        </div>
      </div>

      {/* ── 画布：高度由父容器决定 ── */}
      <div ref={boxRef} className="min-h-0 w-full flex-1" />
    </div>
  );
}
