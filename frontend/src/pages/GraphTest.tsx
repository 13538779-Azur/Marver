import { useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { Loader2 } from "lucide-react";

export function GraphTest() {
  const chartRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0); // 用于触发重新加载

  useEffect(() => {
    if (!chartRef.current) return;

    // 清除之前的 DOM 和实例
    let chartInstance = echarts.getInstanceByDom(chartRef.current);
    if (chartInstance) {
      chartInstance.dispose();
    }
    chartInstance = echarts.init(chartRef.current);
    chartInstance.showLoading();

    fetch("http://localhost:8898/api/graph/anchors?code=600721")
      .then((res) => res.json())
      .then((resData) => {
        if (resData.status !== "success") throw new Error(resData.msg || "获取图谱失败");

        const { nodes, links } = resData.data;
        const option = {
          title: { text: "股票锚点图谱 (600721)", top: "bottom", left: "right", textStyle: { color: "#fff" } },
          tooltip: {},
          color: ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"],
          series: [{
            type: "graph",
            layout: "force",
            roam: true,
            label: { show: true, position: "right", color: "#fff", formatter: "{b}" },
            force: { repulsion: 1000, edgeLength: 150 },
            data: nodes.map((n: any) => ({ ...n, itemStyle: { color: ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"][n.category] } })),
            links: links.map((l: any) => ({ ...l, label: { show: true, formatter: "{c}", fontSize: 10 } })),
            lineStyle: { color: "source", curveness: 0.2 },
          }],
        };

        chartInstance.hideLoading();
        chartInstance.setOption(option);

        // 👇 核心：绑定点击事件
        chartInstance.on('click', function (params: any) {
          if (params.dataType === 'node') {
            const nodeId = params.data.id;
            const currentLabel = params.data.name.split('\n').pop() || '';
            const newLabel = window.prompt(`为节点 [${nodeId}] 设置标签/备注：`, currentLabel);
            
            if (newLabel !== null) {
              // 发送 POST 请求
              fetch("http://localhost:8898/api/graph/update_node", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: nodeId, label: newLabel })
              }).then(() => {
                // 重新加载视图 (通过改变 refreshKey 触发 useEffect)
                setRefreshKey(prev => prev + 1);
              });
            }
          }
        });

        setLoading(false);
      })
      .catch((err) => {
        chartInstance.hideLoading();
        setError(err.message);
        setLoading(false);
      });

    const handleResize = () => chartInstance?.resize();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      chartInstance?.dispose();
    };
  }, [refreshKey]);

  return (
    <div className="p-6 h-screen flex flex-col">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-foreground">本地图谱测试</h1>
        <p className="text-sm text-muted-foreground">点击任意节点可编辑标签 (数据暂存内存)</p>
      </div>
      
      {error && <div className="text-red-500 mb-4 p-4 bg-red-500/10 rounded-md">加载失败：{error}</div>}

      <div className="w-full h-[600px] bg-card border border-border/50 rounded-xl relative overflow-hidden">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground z-10">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 渲染中...
          </div>
        )}
        <div ref={chartRef} className="w-full h-[600px]" />
      </div>
    </div>
  );
}
