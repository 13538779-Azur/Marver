// 看板容器（骨架：一个文件三段，数据本地占位）
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SubTitle } from "../../../config/Typography";
import { StandardInputModule } from "@/components/complex/StandardInputModule";
import { ReadOnlyModule } from "@/components/widgets";

type HistoryItem = { time: string; title: string; git_hash: string; files: string[] };

export function RebuildTask() {
  // ① 规划任务（本地占位）
  const [planSpec, setPlanSpec] = useState("");
  const [taskIntent, setTaskIntent] = useState("");

  // ② activeTasks 只读（本地占位）
  const [activeTasks] = useState<Record<string, any>>({});

  // ③ git 结果只读（本地占位）
  const [history] = useState<HistoryItem[]>([]);
  const [expandedGit, setExpandedGit] = useState<number | null>(null);

  return (
    <div className="space-y-8 py-4">
      {/* ① 规划任务 + 明细 */}
      <div className="space-y-3">
        <SubTitle>1. 规划任务</SubTitle>
        <StandardInputModule
          rows={9}
          value={planSpec}
          onChange={setPlanSpec}
          placeholder="使用 1. 2. 或 a. b. 格式..."
        />
        <div className="text-sm text-[#94a3b8]">任务明细</div>
        <StandardInputModule
          rows={3}
          value={taskIntent}
          onChange={setTaskIntent}
          placeholder="写下本次任务的具体意图..."
        />
      </div>

      {/* ② activeTasks 只读 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <SubTitle>2. 当前标的</SubTitle>
        <ReadOnlyModule
          content={
            Object.keys(activeTasks).length === 0 ? (
              <div className="text-sm text-[#475569]">当前无进行中的重构资产</div>
            ) : (
              <div className="space-y-2 font-mono text-sm">
                {Object.entries(activeTasks).map(([path, st]: [string, any]) => (
                  <div key={path} className="flex items-center gap-3">
                    <span className="text-[#94a3b8]">{path}</span>
                    <span className="text-xs text-[#475569]">({st.status})</span>
                  </div>
                ))}
              </div>
            )
          }
        />
      </div>

      {/* ③ git 结果只读：概要 + 点击展开详情 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <SubTitle>3. Git 结果</SubTitle>
        {history.length === 0 && <div className="text-sm text-[#475569]">暂无记录</div>}
        {history.map((item, idx) => (
          <div key={idx} className="border border-border rounded-lg bg-card p-3">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setExpandedGit(expandedGit === idx ? null : idx)}
            >
              <div className="text-sm">
                <span className="text-[#94a3b8] mr-2">{item.time}</span>
                <span className="text-white">{item.title}</span>
                <span className="ml-2 font-mono text-xs text-[#475569]">{item.git_hash}</span>
              </div>
              {expandedGit === idx ? <ChevronDown className="w-4 h-4 text-[#94a3b8]" /> : <ChevronRight className="w-4 h-4 text-[#94a3b8]" />}
            </div>
            {expandedGit === idx && (
              <div className="mt-2 pt-2 border-t border-border/40 font-mono text-xs text-[#94a3b8]">
                {item.files.length === 0 ? "无文件变更" : item.files.map(f => <div key={f}>{f}</div>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
