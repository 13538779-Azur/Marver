import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Loader2 } from "lucide-react";

export function GraphTest() {
  const chartRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!chartRef.current) return;

    const chartInstance = echarts.init(chartRef.current);
    chartInstance.showLoading();

    // 请求本地 8898 的图谱微服务
    fetch("http://localhost:8898/api/graph/anchors?code=600721")
      .then((res) => res.json())
      .then((resData) => {
        if (resData.status !== "success") {
          throw new Error(resData.msg || "获取图谱失败");
        }

        const { nodes, links } = resData.data;

        const option = {
          title: {
            text: "股票锚点图谱 (600721)",
            top: "bottom",
            left: "right",
            textStyle: { color: "#fff" },
          },
          tooltip: {},
          color: ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"], // 对应 category 0,1,2,3
          series: [
            {
              type: "graph",
              layout: "force",
              roam: true, // 允许缩放和拖拽
              label: {
                show: true,
                position: "right",
                color: "#fff",
                formatter: "{b}",
              },
              force: {
                repulsion: 1000, // 斥力，数字越大多分散
                edgeLength: 150,
              },
              data: nodes.map((n: any) => ({
                ...n,
                itemStyle: {
                  color: ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"][n.category],
                },
              })),
              links: links.map((l: any) => ({
                ...l,
                label: {
                  show: true,
                  formatter: "{c}", // 显示连线上的文字
                  fontSize: 10,
                },
              })),
              lineStyle: {
                color: "source",
                curveness: 0.2,
              },
            },
          ],
        };

        chartInstance.hideLoading();
        chartInstance.setOption(option);
        setLoading(false);
      })
      .catch((err) => {
        chartInstance.hideLoading();
        setError(err.message);
        setLoading(false);
      });

    // 响应式自适应
    const handleResize = () => chartInstance.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance.dispose();
    };
  }, []);

  return (
    <div className="p-6 h-screen flex flex-col"><h1 style={{ color: "red", fontSize: "24px" }}>前端 GraphTest 已加载</h1>
      <div className="mb-4">
        <h1 className="text-xl font-bold text-foreground">本地图谱测试</h1>
        <p className="text-sm text-muted-foreground">数据源自 Local_Dev 8898 微服务</p>
      </div>
      
      {error && (
        <div className="text-red-500 mb-4 p-4 bg-red-500/10 rounded-md">
          加载失败：{error} (请确保 8898 端口服务已启动)
        </div>
      )}

      <div className="flex-1 bg-card border border-border/50 rounded-xl relative overflow-hidden">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground z-10">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 渲染中...
          </div>
        )}
        <div ref={chartRef} className="w-full h-full" />
      </div>
    </div>
  );
}
