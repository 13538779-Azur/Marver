import { EChartsBumpChart } from "@/widgets/charts/EChartsBumpChart";

export default function TempTest() {
  const mockPeriods = ["1984", "1988", "1992", "1996", "2000", "2004", "2008", "2012", "2016", "2021"];
  
  const mockSeries = [
    { name: "中国", data: [8, 7, 6, 5, 4, 3, 2, 2, 2, 1], color: "#ef4444" }, // 红色
    { name: "美国", data: [1, 1, 1, 1, 1, 1, 1, 1, 1, 2], color: "#3b82f6" }, // 蓝色
    { name: "日本", data: [2, 2, 2, 2, 2, 2, 3, 3, 4, 3], color: "#eab308" }, // 黄色
    { name: "德国", data: [3, 3, 3, 3, 3, 4, 5, 5, 5, 4], color: "#22c55e" }, // 绿色
    { name: "俄罗斯", data: [4, 4, 4, 4, 5, 5, 4, 4, 3, 5], color: "#a855f7" }, // 紫色
    { name: "英国", data: [5, 5, 5, 6, 6, 6, 6, 6, 6, 6], color: "#f97316" }, // 橙色
    { name: "法国", data: [6, 6, 7, 7, 7, 7, 7, 7, 7, 7], color: "#06b6d4" }, // 青色
    { name: "印度", data: [9, 9, 8, 8, 8, 8, 8, 8, 8, 8], color: "#8b5cf6" }, // 浅紫
    { name: "意大利", data: [7, 8, 9, 9, 9, 9, 9, 9, 9, 9], color: "#84cc16" }  // 浅绿
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="text-xl font-bold text-white mb-4">Bump Chart 临时测试</div>
      
      <div className="border border-border rounded-lg bg-card p-4">
        <EChartsBumpChart 
          periods={mockPeriods} 
          series={mockSeries} 
          height={500} 
        />
      </div>
    </div>
  );
}