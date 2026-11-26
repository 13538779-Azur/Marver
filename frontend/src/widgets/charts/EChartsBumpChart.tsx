import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import { getChartTheme } from "@/widgets/charts/chart-theme";

// 定义数据契约：每个实体在各个时间点的排名或数值
export type BumpChartSeries = {
  name: string;      // 实体名（如：中国、标签A）
  data: number[];    // 排名数据（如：[3, 2, 1, 4]）
  color?: string;    // 可选，如果不传则使用 ECharts 默认调色板
};

interface EChartsBumpChartProps {
  periods: string[];           // 时间轴（如：["Q1", "Q2", "Q3", "Q4"]）
  series: BumpChartSeries[];   // 各实体的数据
  height?: number;             // 图表高度，默认 400
}

export function EChartsBumpChart({ periods, series, height = 400 }: EChartsBumpChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化实例
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    const theme = getChartTheme();

    // 配置项
    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "line" }
      },
      legend: {
        top: 0,
        right: 0,
        textStyle: { color: theme.textColor }
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "3%",
        top: "15%",
        containLabel: true
      },
      xAxis: {
        type: "category",
        data: periods,
        boundaryGap: false,
        axisLine: { lineStyle: { color: theme.axisColor } },
        axisLabel: { color: theme.textColor }
      },
      yAxis: {
        type: "value",
        inverse: true, // 👈 排名图的核心：数字越小（排名越高）越靠上
        min: 1,        // 假设排名从 1 开始
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: theme.splitColor, type: "dashed" } },
        axisLabel: { color: theme.textColor }
      },
      series: series.map((s) => ({
        name: s.name,
        type: "line",
        data: s.data,
        smooth: true,       // 平滑曲线
        symbol: "circle",
        symbolSize: 12,
        lineStyle: { width: 3 },
        itemStyle: s.color ? { color: s.color } : undefined,
        emphasis: { focus: "series" } // 悬浮高亮当前折线
      }))
    };

    chartInstance.current.setOption(option);

    // 响应式自适应
    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, [periods, series]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}