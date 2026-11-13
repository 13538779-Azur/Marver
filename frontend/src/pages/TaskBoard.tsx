import { useEffect, useState } from "react";
import { Title } from "../components/widgets";
import { Button } from "../components/widgets/Button";
import { Save, RefreshCw, CheckSquare, Square } from "lucide-react";

type ArchItem = { id: string; content: string; checked: boolean };
type RippleTarget = { file: string; done: boolean };
type RippleItem = { id: string; source: string; targets: RippleTarget[] };
type BoardData = { progress: string; architecture: ArchItem[]; ripples: RippleItem[] };

const DEFAULT_DATA: BoardData = {
  progress: "当前主攻：A 模块\n- 已完成：拆注册表、删 auto_load\n- 正在进行：整理 calculators 目录，全量对账\n- 当前卡点：边抽边统一命名，排查模糊相等",
  architecture: [],
  ripples: []
};

export function TaskBoard() {
  const [data, setData] = useState<BoardData>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    fetch("/api/task-board")
      .then((r) => r.json())
      .then((d) => {
        if (d.status === "success" && d.data) {
          setData(d.data);
        }
      })
      .catch((e) => setMsg(`加载失败: ${String(e)}`))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/task-board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const d = await res.json();
      if (d.status === "success") {
        setMsg("保存成功！已同步到 data/task_board.json");
      } else {
        setMsg(`保存失败：${d.msg}`);
      }
    } catch (e) {
      setMsg(`保存失败：${String(e)}`);
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(null), 3000);
    }
  };

  const toggleArch = (id: string) => {
    setData((prev) => ({
      ...prev,
      architecture: prev.architecture.map((a) =>
        a.id === id ? { ...a, checked: !a.checked } : a
      ),
    }));
  };

  const toggleRippleTarget = (rippleId: string, file: string) => {
    setData((prev) => ({
      ...prev,
      ripples: prev.ripples.map((r) => {
        if (r.id !== rippleId) return r;
        return {
          ...r,
          targets: r.targets.map((t) =>
            t.file === file ? { ...t, done: !t.done } : t
          ),
        };
      }),
    }));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <Title>重构看板 (资产专项)</Title>
          <p className="text-xs text-[#94a3b8]">
            总览当前主线进度、架构共识与连锁反应。
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={loadData} icon={<RefreshCw />} disabled={loading || saving}>
            刷新
          </Button>
          <Button variant="primary" onClick={handleSave} icon={<Save />} disabled={loading || saving}>
            {saving ? "保存中…" : "保存看板"}
          </Button>
        </div>
      </div>

      {msg && <div className="text-xs text-[#79a1d4]">{msg}</div>}

      {/* 1. 主线进度 */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="bg-muted/10 px-4 py-2 border-b border-border/40">
          <span className="text-xs font-medium text-white">主线进度总览</span>
        </div>
        <div className="p-4">
          <textarea
            className="w-full bg-transparent text-sm text-[#94a3b8] outline-none resize-y min-h-[120px] font-mono leading-relaxed"
            value={data.progress}
            onChange={(e) => setData({ ...data, progress: e.target.value })}
            placeholder="记录当前的主线进度、卡点、下一步计划..."
          />
        </div>
      </div>

      {/* 2. 架构问题 */}
      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <div className="bg-muted/10 px-4 py-2 border-b border-border/40">
          <span className="text-xs font-medium text-white">架构问题与共识</span>
        </div>
        <div className="p-4 flex flex-col gap-3">
          {data.architecture.length === 0 && (
            <div className="text-xs text-[#475569]">暂无记录</div>
          )}
          {data.architecture.map((a) => (
            <div
              key={a.id}
              className="flex items-start gap-3 cursor-pointer group"
              onClick={() => toggleArch(a.id)}
            >
              <div className="mt-0.5 text-[#79a1d4] group-hover:text-white transition-colors">
                {a.checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
              </div>
              <div className={`text-xs ${a.checked ? "text-[#475569] line-through" : "text-[#94a3b8]"}`}>
                {a.content}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 连锁反应 */}
      <div className="space-y-4">
        <div className="text-xs font-medium text-white px-1">连锁反应 (同类文件及引用)</div>
        {data.ripples.length === 0 && (
          <div className="text-xs text-[#475569] px-1">暂无连锁反应记录</div>
        )}
        {data.ripples.map((r) => (
          <div key={r.id} className="border border-border rounded-lg bg-card overflow-hidden">
            <div className="bg-[#255485]/10 px-4 py-2 border-b border-border/40 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#79a1d4]"></span>
              <span className="text-xs text-[#79a1d4] font-mono">{r.source}</span>
            </div>
            <div className="p-3 pl-6 flex flex-col gap-2">
              {r.targets.map((t) => (
                <div
                  key={t.file}
                  className="flex items-center gap-3 cursor-pointer group"
                  onClick={() => toggleRippleTarget(r.id, t.file)}
                >
                  <div className="text-[#94a3b8] group-hover:text-white transition-colors">
                    {t.done ? (
                      <CheckSquare className="w-3.5 h-3.5 text-green-500/80" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className={`text-xs font-mono ${t.done ? "text-[#475569] line-through" : "text-[#94a3b8]"}`}>
                    {t.file}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}