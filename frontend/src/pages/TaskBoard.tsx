import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SubTitle } from "../components/widgets";

type HistoryItem = {
  time: string;
  title: string;
  intent: string;
  start_git: string;
  end_git: string;
  assets: string[];
};

type BoardData = {
  plan_spec: string;
  current_task: {
    title: string;
    intent: string;
    start_git: string;
  };
  last_git: string;
  history: HistoryItem[];
};

const DEFAULT_DATA: BoardData = {
  plan_spec: "1. 第一阶段：清理旧资产\n2. 第二阶段：重构算子\n3. 第三阶段：全量对账",
  current_task: { title: "", intent: "", start_git: "" },
  last_git: "",
  history: []
};

export type TaskBoardRef = {
  save: () => void;
  refresh: () => void;
};

export const TaskBoard = forwardRef<TaskBoardRef, { refreshKey?: number }>(({ refreshKey = 0 }, ref) => {
  const [data, setData] = useState<BoardData>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [activeAssets, setActiveAssets] = useState<Record<string, any>>({});
  const [endGit, setEndGit] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchData();
    fetchActiveAssets();
  }, [refreshKey]);

  // 暴露给父组件的方法
  useImperativeHandle(ref, () => ({
    save: () => handleSaveBoard(data),
    refresh: () => {
      fetchData();
      fetchActiveAssets();
    }
  }));

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/task-board");
      const d = await res.json();
      if (d.status === "success" && d.data) {
        setData({ ...DEFAULT_DATA, ...d.data });
      }
    } catch (e) {
      setMsg(String(e));
    } finally {
      setLoading(false);
    }
  };

  const fetchActiveAssets = async () => {
    try {
      const res = await fetch("/api/assets/tasks");
      const d = await res.json();
      if (d.status === "success") setActiveAssets(d.data || {});
    } catch (e) { console.error(e); }
  };

  const handleSaveBoard = async (newData: BoardData) => {
    setSaving(true);
    setMsg(null);
    try {
      await fetch("/api/task-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newData),
      });
      setData(newData);
      setMsg("已保存到本地 JSON");
    } catch (e) {
      setMsg(String(e));
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(null), 2000);
    }
  };

  const handleExtractTask = () => {
    if (!textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart;
    const text = data.plan_spec;
    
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

    const taskTitle = lineContent.trim();
    
    let newLines = [...lines];
    newLines = newLines.map(l => l.replace(/^▶️\s*/, ""));
    newLines[targetLineIdx] = `▶️ ${newLines[targetLineIdx]}`;

    const newData = {
      ...data,
      plan_spec: newLines.join("\n"),
      current_task: {
        title: taskTitle,
        intent: "", 
        start_git: data.current_task.start_git || data.last_git 
      }
    };
    handleSaveBoard(newData);
  };

  const handleArchive = () => {
    if (!data.current_task.title) {
      alert("当前没有选中的任务，无法归档。");
      return;
    }
    
    const assets = Object.keys(activeAssets);
    if (assets.length > 0) {
      if (!window.confirm(`当前还有进行中的重构任务（共 ${assets.length} 个文件）。归档将自动清理它们，确认吗？`)) {
        return;
      }
    }

    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    
    const historyItem: HistoryItem = {
      time: timeStr,
      title: data.current_task.title.replace(/^▶️\s*/, ""),
      intent: data.current_task.intent,
      start_git: data.current_task.start_git,
      end_git: endGit,
      assets: assets
    };

    const newLines = data.plan_spec.split("\n").map(l => l.replace(/^▶️\s*/, ""));
    
    const newData: BoardData = {
      plan_spec: newLines.join("\n"),
      current_task: { title: "", intent: "", start_git: "" },
      last_git: endGit || data.last_git,
      history: [historyItem, ...data.history]
    };

    handleSaveBoard(newData);
    setEndGit("");
    
    if (assets.length > 0) {
      fetch("/api/assets/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).then(() => setActiveAssets({}));
    }
  };

  const displayTitle = data.current_task.title ? data.current_task.title.replace(/^▶️\s*/, "") : "";

  return (
    <div className="space-y-8 py-4">
      {msg && <div className="text-xs text-[#79a1d4]">{msg}</div>}

      {/* 第一层：Spec 规划区 */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="bg-muted/10 px-4 py-3 border-b border-border/40 flex justify-between items-center">
          <span className="text-sm font-medium text-white">1. 规划与阶段目标 (Spec)</span>
          <button 
            onClick={handleExtractTask}
            className="text-xs text-[#79a1d4] hover:text-white transition-colors bg-[#255485]/20 px-3 py-1.5 rounded border border-[#255485]/50"
          >
            提取光标行设为任务
          </button>
        </div>
        <textarea
          ref={textareaRef}
          className="w-full bg-transparent text-sm text-[#94a3b8] outline-none resize-y min-h-[160px] p-5 font-mono leading-relaxed"
          value={data.plan_spec}
          onChange={(e) => setData({ ...data, plan_spec: e.target.value })}
          onBlur={() => handleSaveBoard(data)} 
          placeholder="使用 1. 2. 或 a. b. 格式..."
        />
      </div>

      {/* 第二层：当前任务大标题 */}
      {displayTitle && (
        <div className="pt-4 pb-2">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-1.5 h-6 bg-[#79a1d4] rounded-full"></div>
            <SubTitle className="tracking-tight">
              {displayTitle}
            </SubTitle>
          </div>
          <p className="text-sm text-[#94a3b8] pl-[18px]">当前执行目标</p>
        </div>
      )}

      {/* 第二层（续）：任务意图与起始 Git */}
      {displayTitle && (
        <div className="border border-border rounded-lg bg-card p-5 space-y-5">
          <div>
            <label className="text-sm font-medium text-white mb-2 block">任务意图与要求 (3-5 行)</label>
            <textarea
              className="w-full bg-[#1a1d24] border border-border/50 rounded-md p-3 text-sm text-white outline-none focus:border-[#255485] min-h-[100px] leading-relaxed"
              value={data.current_task.intent}
              onChange={(e) => setData({ ...data, current_task: { ...data.current_task, intent: e.target.value } })}
              onBlur={() => handleSaveBoard(data)}
              placeholder="写下本次任务的具体意图、限制条件和执行计划..."
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm text-[#94a3b8] shrink-0">起始 Git Commit:</label>
            <input
              type="text"
              className="w-64 bg-transparent border-b border-border/50 px-2 py-1.5 text-sm font-mono text-white outline-none focus:border-[#255485]"
              value={data.current_task.start_git}
              onChange={(e) => setData({ ...data, current_task: { ...data.current_task, start_git: e.target.value } })}
              onBlur={() => handleSaveBoard(data)}
              placeholder="自动带出或手动填入"
            />
          </div>
        </div>
      )}

      {/* 第三层：实时战役面板 */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="bg-muted/10 px-4 py-3 border-b border-border/40 flex justify-between items-center">
          <span className="text-sm font-medium text-white">2. 实时战役状态 (自动同步)</span>
        </div>
        <div className="p-5">
          {Object.keys(activeAssets).length === 0 ? (
            <div className="text-sm text-[#475569]">当前无进行中的重构</div>
          ) : (
            <div className="space-y-3">
              {Object.entries(activeAssets).map(([path, st]: [string, any]) => {
                const isMod = st.status === "modifying";
                const isSmoke = st.status === "smoking";
                const isHung = st.status === "hung";
                let colorClass = "bg-gray-500";
                if (isMod) colorClass = st.level === "file" ? "bg-orange-500" : "bg-red-500";
                if (isSmoke) colorClass = st.level === "file" ? "bg-blue-500" : "bg-green-500";
                if (isHung) colorClass = "bg-purple-500";
                
                return (
                  <div key={path} className="flex items-center gap-3 text-sm font-mono text-[#94a3b8]">
                    <span className={`w-3 h-3 shrink-0 ${colorClass} ${st.role === "related" ? "rounded-full" : ""}`} />
                    <span>{path}</span>
                    <span className="text-xs text-[#475569]">
                      ({isMod ? "修改中" : isSmoke ? "待冒烟" : isHung ? "挂起" : ""})
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 第四层：成果归档 */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="bg-muted/10 px-4 py-3 border-b border-border/40">
          <span className="text-sm font-medium text-white">3. 成果归档 (提交闭环)</span>
        </div>
        <div className="p-5 flex items-end gap-4">
          <div className="flex-1">
            <label className="text-sm text-[#94a3b8] mb-2 block">结束 Git Commit</label>
            <input
              type="text"
              className="w-full bg-[#1a1d24] border border-border/50 rounded-md px-3 py-2.5 text-sm text-white outline-none focus:border-[#255485] font-mono"
              value={endGit}
              onChange={(e) => setEndGit(e.target.value)}
              placeholder="例如：5901a45 feat: sync_data..."
            />
          </div>
          <button 
            onClick={handleArchive} 
            disabled={saving || !data.current_task.title}
            className="h-10 px-6 rounded-md bg-[#255485] text-white text-sm hover:bg-[#1e446d] disabled:opacity-50 transition-colors shrink-0"
          >
            记录成果并闭环
          </button>
        </div>
      </div>

      {/* 第五层：历史记录（折叠面板） */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <button 
          className="w-full bg-muted/10 px-4 py-3 border-b border-border/40 flex items-center justify-between text-sm font-medium text-white hover:bg-white/5 transition-colors"
          onClick={() => setShowHistory(!showHistory)}
        >
          <span>📁 历史重构记录 (共 {data.history.length} 次)</span>
          {showHistory ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        
        {showHistory && (
          <div className="p-5 space-y-8">
            {data.history.length === 0 && (
              <div className="text-sm text-[#475569]">暂无历史记录</div>
            )}
            {data.history.map((item, idx) => (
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