import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SubTitle } from "../../../config/Typography"; // 修复路径：config 在 frontend 根目录下
import { StandardInputModule } from "@/components/complex/StandardInputModule";
import { ReadOnlyModule } from "@/components/widgets"; // 因为 index.ts 已经统一导出了

// 使用 Hook 提供的数据类型
import { useRebuildTask, BoardData } from "@/components/hooks/useRebuildTask";

export type TaskBoardRef = {
  save: () => void;
  refresh: () => void;
};

export const TaskBoard = forwardRef<TaskBoardRef, { refreshKey?: number }>(({ refreshKey = 0 }, ref) => {
  // 1. 状态与业务逻辑，全权交给 Hook
  const {
    boardData,
    activeTasks,
    loading,
    saving,
    error,
    fetchData,
    saveBoard,
    autoSave,
    extractTask,
    archiveTask,
  } = useRebuildTask();

  // 2. 纯前端 UI 状态（只留在组件里）
  const [endGit, setEndGit] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 3. 挂载时拉取数据
  useEffect(() => {
    fetchData();
  }, [fetchData, refreshKey]);

  // 4. 暴露给父组件的动作
  useImperativeHandle(ref, () => ({
    save: () => saveBoard(boardData, true), // 传入 true，强制弹 Toast 提示
    refresh: () => fetchData(),
  }), [boardData, saveBoard, fetchData]);
  
  // 5. 光标提取任务（只负责拿光标所在行的内容，交给 Hook 处理）
  const handleExtractTask = () => {
    if (!textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart;
    const text = boardData.plan_spec;
    
    const lines = text.split("\n");
    let charCount = 0;
    let targetLineIdx = 0;
    for (let i = 0; i < lines.length; i++) {
      charCount += lines[i].length + 1;
      if (charCount > cursorPos) {
        targetLineIdx = i;
        break;
      }
    }

    const lineContent = lines[targetLineIdx];
    const match = lineContent.match(/^\s*([0-9]+|[a-z])\.\s*(.*)/);
    if (!match) {
      alert("光标所在行不符合格式（需以 数字. 或 字母. 开头）");
      return;
    }

    extractTask(lineContent);
  };

  // 6. 触发归档
  const handleArchiveClick = async () => {
    const success = await archiveTask(endGit);
    if (success) {
      setEndGit(""); // 归档成功，清空本地 Git 输入框
    }
  };

  const displayTitle = boardData.current_task.title ? boardData.current_task.title.replace(/^▶️\s*/, "") : "";

  if (loading) {
    return <div className="text-sm text-[#94a3b8] py-8 text-center">加载中...</div>;
  }

  return (
    <div className="space-y-8 py-4">
      {/* 错误提示 */}
      {error && <div className="text-sm font-medium text-red-500 mb-2">{error}</div>}

      {/* 第一层：Spec 规划区 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
            <SubTitle className="tracking-tight">1. 规划与阶段目标 (Spec)</SubTitle>
          </div>
          <button 
            onClick={handleExtractTask}
            className="text-xs text-[#79a1d4] hover:text-white transition-colors bg-[#255485]/20 px-3 py-1.5 rounded border border-[#255485]/50"
          >
            提取光标行设为任务
          </button>
        </div>
        <div ref={textareaRef as any}>
          <StandardInputModule
            rows={9}
            value={boardData.plan_spec}
            onChange={(val) => autoSave({ ...boardData, plan_spec: val })}
            placeholder="使用 1. 2. 或 a. b. 格式..."
          />
        </div>
      </div>

      {/* 第二层：当前任务大标题 */}
      <div className="pt-4 pb-2">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-1.5 h-6 bg-[#79a1d4] rounded-full"></div>
          <SubTitle className="tracking-tight">
            {displayTitle || "未提取任务"}
          </SubTitle>
        </div>
        <p className="text-sm text-[#94a3b8] pl-[18px]">当前执行目标</p>
      </div>

      {/* 第二层（续）：任务意图与状态展示 */}
      <div className="space-y-3">
        <div className="text-sm text-[#94a3b8]">任务要求</div>
        <StandardInputModule
          rows={3}
          value={boardData.current_task.intent}
          onChange={(val) => autoSave({ ...boardData, current_task: { ...boardData.current_task, intent: val } })}
          placeholder="写下本次任务的具体意图..."
        />
        
        {/* 动态高度只读状态 */}
        <div className="mt-4 border border-border/50 rounded-lg p-4 bg-[#1a1d24]/50">
          <ReadOnlyModule 
            content={
              Object.keys(activeTasks).length === 0 ? (
                <div className="text-sm text-[#475569]">当前无进行中的重构资产</div>
              ) : (
                <div className="space-y-3 font-mono text-sm">
                  {Object.entries(activeTasks).map(([path, st]: [string, any]) => {
                    const isMod = st.status === "modifying";
                    const isSmoke = st.status === "smoking";
                    const isHung = st.status === "hung";
                    let colorClass = "bg-gray-500";
                    if (isMod) colorClass = st.level === "file" ? "bg-orange-500" : "bg-red-500";
                    if (isSmoke) colorClass = st.level === "file" ? "bg-blue-500" : "bg-green-500";
                    if (isHung) colorClass = "bg-purple-500";
                    
                    return (
                      <div key={path} className="flex items-center gap-3">
                        <span className={`w-2.5 h-2.5 shrink-0 ${colorClass} ${st.role === "related" ? "rounded-full" : ""}`} />
                        <span className="text-[#94a3b8]">{path}</span>
                        <span className="text-xs text-[#475569]">
                          ({isMod ? "修改中" : isSmoke ? "待冒烟" : isHung ? "挂起" : ""})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            }
          />
        </div>
      </div>

      {/* 第三层：成果归档 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
          <SubTitle className="tracking-tight">3. 成果归档</SubTitle>
        </div>
        <div className="text-sm text-[#94a3b8]">上一次 Git：{boardData.last_git || "暂无"}</div>
        <div className="flex gap-4">
          <input
            type="text"
            className="flex-1 bg-[#1a1d24] border border-border/50 rounded-md px-3 py-2 text-sm text-white outline-none focus:border-[#255485] font-mono"
            value={endGit}
            onChange={(e) => setEndGit(e.target.value)}
            placeholder="输入本次结束的 Git Commit..."
          />
          <button 
            onClick={handleArchiveClick} 
            disabled={saving || !boardData.current_task.title}
            className="h-10 px-6 rounded-md bg-[#255485] text-white text-sm hover:bg-[#1e446d] disabled:opacity-50 transition-colors shrink-0"
          >
            {saving ? "归档中..." : "记录成果并闭环"}
          </button>
        </div>
      </div>

      {/* 第四层：历史记录 */}
      <div className="space-y-3 pt-4">
        <div 
          className="flex items-center justify-between cursor-pointer select-none hover:opacity-80 transition-opacity"
          onClick={() => setShowHistory(!showHistory)}
        >
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-5 bg-[#79a1d4] rounded-full"></div>
            <SubTitle className="tracking-tight">📁 历史重构记录 (共 {boardData.history.length} 次)</SubTitle>
          </div>
          {showHistory ? <ChevronDown className="w-5 h-5 text-[#94a3b8]" /> : <ChevronRight className="w-5 h-5 text-[#94a3b8]" />}
        </div>
        
        {showHistory && (
          <div className="border border-border rounded-lg bg-card p-5 space-y-6">
            {boardData.history.length === 0 && (
              <div className="text-sm text-[#475569]">暂无历史记录</div>
            )}
            {boardData.history.map((item: any, idx: number) => (
              <div key={idx} className="relative pl-6 border-l-2 border-border/50">
                <div className="absolute w-3 h-3 bg-[#255485] rounded-full -left-[7.5px] top-1"></div>
                <div className="text-xs text-[#475569] mb-1.5">{item.time}</div>
                <div className="text-base text-[#79a1d4] font-medium mb-2">{item.title}</div>
                {item.intent && (
                  <div className="text-sm text-[#94a3b8] mb-3 whitespace-pre-wrap leading-relaxed">{item.intent}</div>
                )}
                <div className="text-xs font-mono text-white mb-1.5 bg-[#1a1d24] inline-block px-2 py-1 rounded">
                  <span className="text-[#475569]">Git:</span> {item.start_git || "?"} → {item.end_git || "?"}
                </div>
                {item.assets.length > 0 && (
                  <div className="text-xs font-mono text-[#94a3b8]">
                    <span className="text-[#475569]">涉及资产:</span> {item.assets.join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});