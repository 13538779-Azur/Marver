import { useState, useEffect } from "react";
import { Sliders, Loader2, Tags } from "lucide-react";
import { SaveButton } from "../components/SaveButton";
import { SaveStatusToast } from "../components/SaveStatusToast";

// 分组中文映射
const GROUP_NAMES: Record<string, string> = {
  p_change: "涨跌",
  gap: "跳空",
  volume: "量能",
  amplitude: "振幅",
};

// 全局定义：哪些组不在这里显示
const EXCLUDE_GROUPS = ["share_cap", "mkt_cap", "stage_low", "threshold"];

export function LabelParams() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastData, setToastData] = useState<any>(null);
  const [defVersion, setDefVersion] = useState("");
  
  const [activeTab, setActiveTab] = useState<string>("p_change"); // 二级 Tab
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success" && data.rows) {
          // 不过滤，全量保存，渲染时过滤
          setRows(data.rows);
          setDefVersion(data.def_version);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const handleNumChange = (key: string, val: string) => {
    const numVal = parseFloat(val);
    setRows(prev => prev.map(r => r.key === key ? { ...r, param_num: isNaN(numVal) ? null : numVal } : r));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/label_params", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: rows }) // 提交全量，包括业务参数
      });
      const data = await res.json();
      if (data.status === "success") {
        setToastData({ success: true, msg: `保存成功，生成版本: ${data.def_version}` });
        setDefVersion(data.def_version);
      } else {
        setToastData({ success: false, msg: data.msg });
      }
    } catch (e: any) {
      setToastData({ success: false, msg: e.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center text-muted-foreground">
        <Loader2 className="animate-spin mr-2" /> 加载参数中...
      </div>
    );
  }

  // 计算当前展示的行
  const displayRows = rows.filter(r => r.group_name === activeTab && !EXCLUDE_GROUPS.includes(r.group_name));

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      {/* PageHeader */}
      <div className="flex justify-between items-end border-b border-border/50 pb-6">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Sliders className="w-6 h-6 text-primary" /> 标签与参数配置
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            当前生效版本：<span className="font-mono bg-muted px-2 py-0.5 rounded">{defVersion}</span>
          </p>
        </div>
        <SaveButton isDirty={true} saving={saving} onClick={handleSave} text="保存为新版本" />
      </div>

      {/* 一级 Tab：基础评价 vs 复合标签 */}
      <div className="flex gap-6 border-b border-border/50 pb-2">
        <button className="text-primary border-b-2 border-primary px-2 py-1 font-bold text-sm flex items-center gap-2">
          <Sliders className="w-4 h-4" /> 基础评价 (原子)
        </button>
        <button className="text-muted-foreground hover:text-foreground px-2 py-1 font-medium text-sm flex items-center gap-2">
          <Tags className="w-4 h-4" /> 复合标签 (条件树) - 待开发
        </button>
      </div>

      {/* 二级 Tab：具体分组 */}
      <div className="flex gap-2">
        {["p_change", "gap", "volume", "amplitude"].map(g => (
          <button
            key={g}
            onClick={() => setActiveTab(g)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === g ? "bg-primary text-primary-foreground" : "bg-muted/30 text-muted-foreground hover:bg-muted"
            }`}
          >
            {GROUP_NAMES[g] || g}
          </button>
        ))}
      </div>

      {/* 扁平表格区 */}
      <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted/20 border-b border-border/50 text-sm">
            <tr>
              <th className="py-3 px-4 w-[180px]">中文名</th>
              <th className="py-3 px-4 w-[200px]">Key</th>
              <th className="py-3 px-4 w-[150px]">阈值 (Value)</th>
              <th className="py-3 px-4 w-[80px] text-center">启用</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {displayRows.map((row) => (
              <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                <td className="py-2 px-4 font-medium">{row.display_name || row.key}</td>
                <td className="py-2 px-4 font-mono text-xs text-muted-foreground">{row.key}</td>
                <td className="py-2 px-4">
                  <input
                    type="text"
                    className="w-full bg-background border border-border/50 rounded px-2 py-1 focus:outline-none focus:border-primary text-sm no-spinner"
                    value={row.param_num ?? ""}
                    onChange={(e) => handleNumChange(row.key, e.target.value)}
                  />
                </td>
                <td className="py-2 px-4 text-center">
                  <input type="checkbox" checked={row.enabled === 1} className="w-4 h-4 cursor-pointer" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />

      <style>{`
        .no-spinner::-webkit-outer-spin-button,
        .no-spinner::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .no-spinner {
          -moz-appearance: textfield;
        }
      `}</style>
    </div>
  );
}