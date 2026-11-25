/**
 * widgets/charts/LabelGraphChart.tsx —— 定义域关系图。
 *
 * 画法
 *   横轴 = L1 列（rail）+ 右侧「果」列
 *   纵轴 = 档级槽 0–12（上强下弱，↑/↓ 表示强度方向）+ fact 区 13–17（boolean 独立一组）
 *   淡色点 = 每列全部启用档的阶梯；亮色点/线 = 标签路径，末端标 `名字 L叶子数`
 *
 * 与 EChartsBumpChart 的差别：实例只 init 一次，数据变化走 setOption(notMerge)，
 * 尺寸跟随容器（ResizeObserver），卸载才 dispose。
 */
import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { LadderView } from "./graphToLadder";

const SLOT_NAME: Record<number, string> = {
  0: "极端↑", 1: "巨幅↑", 2: "大幅↑", 3: "正常↑", 4: "小幅↑", 5: "微弱↑",
  6: "平",
  7: "微弱↓", 8: "小幅↓", 9: "正常↓", 10: "大幅↓", 11: "巨幅↓", 12: "极端↓",
};

const FACT_BOUNDARY = 12.5;

export function LabelGraphChart({ view, height = 480 }: { view: LadderView; height?: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (!chartRef.current) chartRef.current = echarts.init(el);
    const inst = chartRef.current;

    const slotName = (v: number): string => {
      const fixed = SLOT_NAME[Math.round(v)];
      if (fixed) return fixed;
      const fact = view.factRows.find(r => r.slot === Math.round(v));
      return fact ? fact.display || fact.tier : "";
    };

    const xData = [...view.cols.map(c => c.rail), "果"];

    const ladder = {
      name: "档位",
      type: "scatter" as const,
      data: view.ladders.map(p => [p.x, p.y]),
      symbolSize: 5,
      itemStyle: { color: "#64748b", opacity: 0.5 },
      z: 1,
      markLine: {
        silent: true,
        symbol: "none",
        data: [{ yAxis: FACT_BOUNDARY }],
        lineStyle: { color: "#2dd4bf", type: "dashed" as const, opacity: 0.45 },
        label: {
          formatter: "事实区",
          position: "insideEndTop" as const,
          color: "#2dd4bf",
          fontSize: 10,
        },
      },
    };

    const labelSeries = view.paths.map(path => ({
      name: path.display || path.key,
      type: "line" as const,
      data: path.pts.map(pt => [pt.x, pt.y]),
      lineStyle: { width: 2, color: path.color },
      itemStyle: { color: path.color },
      symbol: "circle",
      symbolSize: 9,
      z: 3,
      endLabel: {
        show: true,
        formatter: `${path.display || path.key} L${path.grade}`,
        color: path.color,
        fontSize: 11,
      },
      emphasis: { focus: "series" as const },
    }));

    const option = {
      tooltip: {
        trigger: "item" as const,
        formatter: (p: any) => {
          const [x, y] = p.value || [];
          const head = `${xData[x] ?? x} · ${slotName(Number(y))}`;
          const detail = p.marker && p.seriesName !== "档位" ? `<br/>${p.seriesName}` : "";
          const point = view.ladders.find(pt => pt.x === x && pt.y === y);
          const name = point?.display ? `<br/>${point.display}` : "";
          return head + (detail || name);
        },
      },
      legend: { top: 0, right: 0, textStyle: { color: "#94a3b8", fontSize: 11 } },
      grid: { left: 76, right: 110, top: 36, bottom: 44 },
      xAxis: {
        type: "category" as const,
        data: xData,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#475569" } },
        axisLabel: { color: "#94a3b8", fontSize: 11 },
      },
      yAxis: {
        type: "value" as const,
        inverse: true,
        min: -0.5,
        max: view.slotMax + 0.5,
        interval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#94a3b8", fontSize: 11, formatter: (v: number) => slotName(v) },
        splitLine: { lineStyle: { color: "#334155", type: "dashed" as const, opacity: 0.6 } },
      },
      series: [ladder, ...labelSeries],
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
