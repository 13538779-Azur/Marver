import { useState } from "react";
import { Title, Text, Label, Button } from "../components/widgets";
import { Activity, Layers, Calendar, TrendingUp } from "lucide-react";

export function RallyPreview() {
  const [selectedRow, setSelectedRow] = useState<any>(null);

  // 模拟后端传来的三层数据 (基于 601086 的真实数据)
  const mockData = {
    top_layer: {
      pattern: "主浪 + 鱼尾",
      main_rally_start: "2026-08-24",
      main_rally_end: "2026-09-08",
      main_rally_return: 100.94,
      main_rally_daily: 9.18,
      total_return: 173.91,
      top1_ratio: 65.68,
      top3_ratio: 89.72,
    },
    mid_layer: [
      { id: 1, day_id: 1, date: "2026-06-29", node_type: "起点", segment_return: 0, desc: "D0 基准起点" },
      { id: 2, day_id: 5, date: "2026-07-03", node_type: "segment_high", segment_return: 4.37, desc: "阶段高点" },
      { id: 3, day_id: 15, date: "2026-07-16", node_type: "segment_high", segment_return: 9.13, desc: "阶段高点" },
      { id: 4, day_id: 25, date: "2026-07-30", node_type: "segment_high", segment_return: 19.20, desc: "阶段高点" },
      { id: 5, day_id: 35, date: "2026-08-12", node_type: "segment_low", segment_return: -9.16, desc: "最大回撤段 (阻断)" },
      { id: 6, day_id: 45, date: "2026-08-24", node_type: "segment_high", segment_return: 100.94, desc: "Top1 阵眼 (主升浪起点)" },
      { id: 7, day_id: 52, date: "2026-09-08", node_type: "segment_high", segment_return: 20.90, desc: "主升浪顶" },
      { id: 8, day_id: 58, date: "2026-09-14", node_type: "segment_low", segment_return: -19.01, desc: "深坑回撤" },
      { id: 9, day_id: 62, date: "2026-09-22", node_type: "segment_high", segment_return: 24.64, desc: "鱼尾" },
    ],
    bottom_layer: [
      { day_id: 1, date: "2026-06-29", open: 6.6, high: 6.8, low: 6.5, close: 6.63, ma5: 6.6, daily_return: 0 },
      { day_id: 5, date: "2026-07-03", open: 6.8, high: 7.0, low: 6.7, close: 6.92, ma5: 6.7, daily_return: 2.1 },
      // ... 此处省略大量的每日数据
    ]
  };

  // 当点击中层某一行，底层去匹配那一天及前后的明细
  const handleRowClick = (row: any) => {
    // 模拟根据 day_id 去底层表捞附近的数据（比如前后各2天）
    const startId = Math.max(1, row.day_id - 2);
    const endId = row.day_id + 2;
    const detail = mockData.bottom_layer.filter(b => b.day_id >= startId && b.day_id <= endId);
    setSelectedRow({ row, detail });
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* ================= 顶层表：极稀疏，全局结论 ================= */}
      <div className="p-6 rounded-lg border border-border bg-card shadow-sm">
        <Title className="flex items-center gap-2 mb-4">
          <Activity className="w-5 h-5 text-primary" /> 主升浪全局体检报告
        </Title>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-muted/10 rounded-md border border-border/50">
            <Label className="block mb-1">形态定性</Label>
            <Text className="text-lg font-semibold text-primary">{mockData.top_layer.pattern}</Text>
          </div>
          <div className="p-4 bg-muted/10 rounded-md border border-border/50">
            <Label className="block mb-1">主升浪区间</Label>
            <Text className="text-sm font-medium">{mockData.top_layer.main_rally_start} ~ {mockData.top_layer.main_rally_end}</Text>
          </div>
          <div className="p-4 bg-muted/10 rounded-md border border-border/50">
            <Label className="block mb-1">主升浪斩获</Label>
            <Text className="text-lg font-bold text-red-400">+{mockData.top_layer.main_rally_return}%</Text>
            <Text className="text-xs text-muted-foreground">日均: {mockData.top_layer.main_rally_daily}%</Text>
          </div>
          <div className="p-4 bg-muted/10 rounded-md border border-border/50">
            <Label className="block mb-1">主浪集中度 (Top1)</Label>
            <Text className="text-lg font-bold">{mockData.top_layer.top1_ratio}%</Text>
            <Text className="text-xs text-muted-foreground">Top3: {mockData.top_layer.top3_ratio}%</Text>
          </div>
        </div>
      </div>

      {/* ================= 中层表：稀疏，结构节点列表 ================= */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/5 flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#94a3b8]" />
          <Text className="font-semibold">结构节点明细 (点击行查看底层数据)</Text>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted/10 text-xs text-[#94a3b8]">
            <tr>
              <th className="py-2 px-4">日期</th>
              <th className="py-2 px-4">节点类型</th>
              <th className="py-2 px-4">段涨幅</th>
              <th className="py-2 px-4">特征描述</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {mockData.mid_layer.map((row) => (
              <tr 
                key={row.id} 
                className="border-b border-border/50 hover:bg-muted/20 cursor-pointer transition-colors"
                onClick={() => handleRowClick(row)}
              >
                <td className="py-2 px-4 font-mono">{row.date}</td>
                <td className="py-2 px-4">
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    row.node_type === 'segment_high' ? 'bg-red-500/10 text-red-500' : 
                    row.node_type === 'segment_low' ? 'bg-green-500/10 text-green-500' : 
                    'bg-gray-500/10 text-gray-400'
                  }`}>
                    {row.node_type}
                  </span>
                </td>
                <td className={`py-2 px-4 font-mono ${row.segment_return >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                  {row.segment_return > 0 ? '+' : ''}{row.segment_return}%
                </td>
                <td className="py-2 px-4 text-[#94a3b8]">{row.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ================= 底层表：稠密，右侧抽屉/弹窗显示 ================= */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-lg shadow-2xl w-full max-w-xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <Title className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" /> 
                底层数据明细 (锚点: {selectedRow.row.date})
              </Title>
              <Button variant="ghost" onClick={() => setSelectedRow(null)}>关闭</Button>
            </div>
            <div className="p-4 overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="text-xs text-[#94a3b8] border-b border-border">
                  <tr>
                    <th className="py-2">日期</th>
                    <th className="py-2">开盘</th>
                    <th className="py-2">最高</th>
                    <th className="py-2">最低</th>
                    <th className="py-2">收盘</th>
                    <th className="py-2">涨跌幅</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRow.detail.map((d: any) => (
                    <tr key={d.day_id} className="border-b border-border/30">
                      <td className="py-2 font-mono">{d.date}</td>
                      <td className="py-2">{d.open}</td>
                      <td className="py-2 text-red-400">{d.high}</td>
                      <td className="py-2 text-green-400">{d.low}</td>
                      <td className="py-2 font-bold">{d.close}</td>
                      <td className={`py-2 ${d.daily_return >= 0 ? 'text-red-400' : 'text-green-400'}`}>
                        {d.daily_return > 0 ? '+' : ''}{d.daily_return}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-[#94a3b8] mt-4">
                * 底层表展示了从该节点往前推 2 天、往后推 2 天的原始日线数据。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
