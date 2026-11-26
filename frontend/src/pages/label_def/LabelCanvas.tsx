/**
 * pages/label_def/LabelCanvas.tsx —— 标签画布：一列一个因，最右一列固定是果。
 *
 * 只做
 *   把 graphToLadder 的 LadderView 画出来；把"点了一下某个档"上抛给调用方。
 * 不做
 *   不持有列状态、不拼规则树、不保存、不取数。
 *
 * 几何
 *   横向：一因一列（≤4）+ 果 = 最多 5 列。左右边缘固定，列位按列数等分，
 *         档位线（yAxis splitLine）左端对齐第一列、右端对齐果列，不越界。
 *   纵向：13 行封顶，所有列同一行距、顶部对齐。
 *   线：逐列推进，最后一列才收果（由 graphToLadder 给出）。
 *
 * 颜色暂用占位常量，令牌化留到最后统一处理（TODO: token）。
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { Dropdown } from "@/widgets";
import type { LadderView } from "./graphToLadder";
import { alphaOf, chartToken, tokenAlpha } from "./chartTokens";

/** 平盘槽（与后端 FLAT_SLOT 一致） */
const FLAT_SLOT = 6;
/** 离平盘最远的档（6 档）算作"满浓度" */
const MAX_DEPTH = 6;

/**
 * 档位取色（统一规则）
 *   平盘      → 亮白（--foreground）
 *   上侧（离平盘越远越浓）→ 红 --danger + 透明度，1/16 一档
 *   下侧（离平盘越远越浓）→ 绿 --success + 透明度，1/16 一档
 */
function pointColor(slot: number | null): string {
  if (slot === null) return chartToken.muted();
  if (slot === FLAT_SLOT) return chartToken.foreground();
  const depth = Math.min(Math.abs(slot - FLAT_SLOT), MAX_DEPTH);
  const level = Math.round((depth / MAX_DEPTH) * 15);
  const alpha = alphaOf(level);
  return tokenAlpha(slot < FLAT_SLOT ? "--danger" : "--success", alpha);
}


/** 列头与 ECharts grid 共用：左端=第一列，右端=果列；右侧留出抽屉宽度 w-64 + 果文字 */
/** 所有圆点统一半径 */
const DOT_R = 6;

const PAD_L = 28;
const PAD_R = 330;
const COL_W = 150;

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
  color?: string;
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

    const strongSet = new Set(view.marks.filter(m => m.tier).map(m => `${m.x}:${m.tier}`));
    for (const p of view.ladders) {
      data.push({
        value: [p.x, p.y],
        kind: "point",
        x: p.x,
        tier: p.tier ?? "",
        strong: strongSet.has(`${p.x}:${p.tier}`),
        color: pointColor(p.slot),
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

    const renderItem = (_params: echarts.CustomSeriesRenderItemParams, api: echarts.CustomSeriesRenderItemAPI) => {
      const item = data[_params.dataIndex];
      const c = api.coord([item.value[0], item.value[1]]);

      if (item.kind === "line" && item.to) {
        const e = api.coord([item.to[0], item.to[1]]);
        return {
          type: "line",
          shape: { x1: c[0], y1: c[1], x2: e[0], y2: e[1] },
          style: { stroke: chartToken.line(), lineWidth: 1.5, opacity: 0.75 },
        };
      }

      if (item.kind === "point") {
        return {
          type: "circle",
          shape: { cx: c[0], cy: c[1], r: DOT_R },
          style: { fill: item.color || chartToken.muted() },
        };
      }

      if (item.kind === "ref") {
        return {
          type: "group",
          children: [
            { type: "circle", shape: { cx: c[0], cy: c[1], r: DOT_R }, style: { fill: chartToken.primary() } },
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
          { type: "circle", shape: { cx: c[0], cy: c[1], r: DOT_R }, style: { fill: chartToken.primary(), opacity: 0.9 } },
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

    // 轴只给实际列（因 + 果），boundaryGap:false → 首列贴左边界、果列贴右边界，列间等分
    const axisData = [
      ...view.cols.map(col => (col.ref ? col.display || "标签" : col.rail || "?")),
      "果",
    ];

    const option = {
      animation: false,
      grid: { left: PAD_L, right: PAD_R, top: 16, bottom: 16 },
      xAxis: {
        type: "category" as const,
        data: axisData,
        boundaryGap: false,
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
        splitLine: { show: true, lineStyle: { color: chartToken.grid(), type: "dashed" as const, opacity: 0.6 } },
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
    inst.on("click", (p: { dataIndex?: number }) => {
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

  // 列头与图内列位同一套百分比：首列贴左、其余居中于列位
  const cols = view?.cols ?? [];
  const n = cols.length + 1;
  const pct = (i: number) => (n > 1 ? (i * 100) / (n - 1) : 50);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card/40">
      {/* ── 列头：组选择 / 增删，落在与图内相同的列位上 ── */}
      <div className="relative h-9 shrink-0 mt-2" style={{ marginLeft: PAD_L, marginRight: PAD_R }}>
        {cols.map((col, i) => (
          <div
            key={`col-${col.x}`}
            className="absolute top-0"
            style={{ left: `${pct(i)}%`, transform: i === 0 ? "none" : "translateX(-50%)" }}
          >
            {col.ref ? (
              <div className="text-xs text-[#94a3b8] truncate" style={{ width: COL_W }}>
                {col.display || col.rail}
              </div>
            ) : (
              <div className="flex items-center gap-1" style={{ width: COL_W }}>
                <Dropdown
                  className="w-full"
                  value={col.rail || ""}
                  onChange={v => onSwitch?.(col.x, v)}
                  options={rails.map(r => ({ value: r.name, label: `${r.name} · ${r.rows}` }))}
                />
                {onRemove && cols.length > 2 && (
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

        {onAdd && cols.length < 4 && (
          <button
            type="button"
            onClick={onAdd}
            disabled={!canAdd}
            className="absolute top-0 h-8 rounded border border-border/50 text-xs text-[#94a3b8] disabled:opacity-40"
            style={{
              left: `${pct(cols.length)}%`,
              width: COL_W,
              transform: cols.length === 0 ? "none" : "translateX(-50%)",
            }}
            title="新增一因"
          >
            + 新增
          </button>
        )}
      </div>

      {/* ── 画布：高度由父容器决定 ── */}
      <div ref={boxRef} className="min-h-0 w-full flex-1" />
    </div>
  );
}
