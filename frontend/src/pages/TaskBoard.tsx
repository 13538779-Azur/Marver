import { useState } from "react";
import { StandardInputModule } from "../components/StandardInputModule";
import { ReadOnlyModule } from "../components/ReadOnlyModule";
import { Button } from "../components/widgets/Button";
import { SubTitle } from "../components/widgets/Typography";

export function TaskBoard() {
  const [spec, setSpec] = useState("1. 清理旧资产\n2. 重构算子\n3. 全量对账");
  const [intent, setIntent] = useState("1. 只改 import 路径\n2. 确保不报错");
  const [git, setGit] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div className="space-y-8 py-4 max-w-5xl">
      
      {/* 模块 1：9 行标准输入 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
            <SubTitle className="tracking-tight">规划与阶段目标 (Spec)</SubTitle>
          </div>
          <Button variant="secondary" className="h-7 text-xs">设为任务</Button>
        </div>
        <StandardInputModule rows={9} value={spec} onChange={setSpec} />
      </div>

      {/* 当前任务大标题 */}
      <div className="flex items-center gap-3 pt-2">
        <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
        <SubTitle className="tracking-tight">重构算子</SubTitle>
      </div>

      {/* 模块 2：3 行标准输入 */}
      <div className="space-y-3">
        <div className="text-sm text-[#94a3b8]">任务要求</div>
        <StandardInputModule rows={3} value={intent} onChange={setIntent} />
      </div>

      {/* 模块 2 下方：动态高度只读文本 */}
      <div className="text-sm text-[#94a3b8] font-mono leading-relaxed p-1 space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-orange-500"></span>
          <span>calculators/calc/indicators/daily_indicators.py</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-purple-500 rounded-full"></span>
          <span>sync_data/sync.py</span>
        </div>
      </div>

      {/* 模块 3：Git 归档 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
          <SubTitle className="tracking-tight">Git提交</SubTitle>
        </div>
        <div className="text-sm text-[#94a3b8]">上一次 Git：暂无</div>
        <div className="flex gap-4">
          <input
            type="text"
            className="flex-1 bg-[#1a1d24] border border-border/50 rounded-md px-3 py-2.5 text-sm text-white outline-none focus:border-[#255485] font-mono"
            value={git}
            onChange={(e) => setGit(e.target.value)}
            placeholder="例如：5901a45 feat: sync_data..."
          />
          <Button variant="primary" className="h-10 px-6">保存 Git</Button>
        </div>
      </div>

      {/* 模块 4：折叠历史 */}
      <div className="pt-4 border-t border-border/50">
        <Button variant="secondary" onClick={() => setShowHistory(!showHistory)}>
          📁 {showHistory ? "隐藏" : "显示"}历史记录
        </Button>
        
        {showHistory && (
          <div className="mt-4">
            <ReadOnlyModule 
              content={
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-[#475569]">2026-11-13 20:00</div>
                    <div className="text-[#79a1d4] mt-1">1. 第一阶段：清理旧资产</div>
                    <div className="mt-2 text-[#94a3b8]">1. 移走 kline 文件夹</div>
                  </div>
                </div>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}