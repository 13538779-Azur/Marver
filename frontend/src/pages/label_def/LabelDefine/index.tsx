import { PageHeader } from "../../../containers/PageHeader";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Button, SaveButton, NumberInput, Checkbox, useToast } from "@/widgets";
import { CodeLabel, CodeMain, ItemTitle } from "../../../../main/config/typography";
import { uiText } from "@/layouts/uiText";

const GROUP_NAMES: Record<string, string> = {
  close_pct: "涨跌幅",
  open_pct: "跳空",
  high_pct: "最高",
  low_pct: "最低",
  amplitude: "振幅",
  body: "实体",
  shadow: "影线",
  volume: "量能",
  boolean: "其他",
  kline_body_ratio: "实体分档",
  upper_shadow: "上影线",
  lower_shadow: "下影线",
  turnover_dod: "换手率日比较",
  turnover_ma5: "换手率均值比较",
};

const GROUP_ORDER = [
  "close_pct", "open_pct", "high_pct", "low_pct", "amplitude",
  "body", "shadow", "kline_body_ratio", "volume", "boolean",
];

export function LabelDefine() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const [defVersion, setDefVersion] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("close_pct");
  const [groups, setGroups] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/config/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success") {
          setGroups(data.payload?.groups || []);
          setDefVersion(data.def_version);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("加载失败", err);
        setLoading(false);
      });
  }, []);

  const uiTabs = groups.reduce((acc: any[], g) => {
    if (g.name === "upper_shadow" || g.name === "lower_shadow") {
      if (!acc.find(t => t.name === "shadow")) acc.push({ name: "shadow" });
    } else if (g.name === "turnover_dod" || g.name === "turnover_ma5") {
      if (!acc.find(t => t.name === "volume")) acc.push({ name: "volume" });
    } else {
      acc.push({ name: g.name });
    }
    return acc;
  }, []).sort((a, b) => {
    const idxA = GROUP_ORDER.indexOf(a.name);
    const idxB = GROUP_ORDER.indexOf(b.name);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  const activeGroups = activeTab === "shadow"
    ? groups.filter(g => g.name === "upper_shadow" || g.name === "lower_shadow")
    : activeTab === "volume"
      ? groups.filter(g => g.name === "turnover_dod" || g.name === "turnover_ma5")
      : groups.filter(g => g.name === activeTab);

  const handleNumChange = (groupName: string, key: string, val: number) => {
    setIsDirty(true);
    setGroups(prev => {
      const PRICE_GROUPS = ["close_pct", "open_pct", "high_pct", "low_pct"];
      const SHADOW_GROUPS = ["upper_shadow", "lower_shadow"];
      const currentGroup = prev.find(g => g.name === groupName);
      const rowIndex = currentGroup?.rows.findIndex((r: any) => r.key === key);
      let roundedVal = val;
      if (val !== null && val !== undefined && !isNaN(val)) {
        roundedVal = parseFloat(val.toFixed(2));
      }
      return prev.map(g => {
        if (PRICE_GROUPS.includes(groupName) && PRICE_GROUPS.includes(g.name) && rowIndex !== -1 && rowIndex !== undefined) {
          return {
            ...g,
            rows: g.rows.map((r: any, i: number) => (i === rowIndex ? { ...r, param_num: roundedVal } : r)),
          };
        }
        if (SHADOW_GROUPS.includes(groupName) && SHADOW_GROUPS.includes(g.name) && rowIndex !== -1 && rowIndex !== undefined) {
          return {
            ...g,
            rows: g.rows.map((r: any, i: number) => (i === rowIndex ? { ...r, param_num: roundedVal } : r)),
          };
        }
        if ((groupName === "turnover_dod" || groupName === "turnover_ma5") && rowIndex !== -1 && rowIndex !== undefined) {
          let targetVal: number | null = roundedVal;
          if (roundedVal !== null) {
            if (groupName === "turnover_dod" && g.name === "turnover_ma5") {
              targetVal = (roundedVal * 5) / (4 + roundedVal);
            } else if (groupName === "turnover_ma5" && g.name === "turnover_dod") {
              targetVal = roundedVal === 5 ? null : (4 * roundedVal) / (5 - roundedVal);
            }
            if (targetVal !== null) targetVal = parseFloat(targetVal.toFixed(2));
          }
          if (["turnover_dod", "turnover_ma5"].includes(g.name)) {
            return {
              ...g,
              rows: g.rows.map((r: any, i: number) => (i === rowIndex ? { ...r, param_num: targetVal } : r)),
            };
          }
        }
        if (g.name !== groupName) return g;
        return {
          ...g,
          rows: g.rows.map((r: any) => (r.key === key ? { ...r, param_num: roundedVal } : r)),
        };
      });
    });
  };

  const handleEnabledChange = (groupName: string, key: string, checked: boolean) => {
    setIsDirty(true);
    setGroups(prev =>
      prev.map(g => {
        if (g.name !== groupName) return g;
        return {
          ...g,
          rows: g.rows.map((r: any) => (r.key === key ? { ...r, enabled: checked ? 1 : 0 } : r)),
        };
      })
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const formattedGroups = groups.map(g => ({
      ...g,
      rows: g.rows.map((r: any) => {
        let val = r.param_num;
        if (val !== null && val !== undefined && val !== "") {
          val = parseFloat(Number(val).toFixed(2));
        }
        return { ...r, param_num: val };
      }),
    }));
    try {
      const res = await fetch("/api/config/label_params", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { groups: formattedGroups } }),
      });
      const data = await res.json();
      if (data.status === "success") {
        showToast({ type: "success", title: "保存成功", message: `生成版本: ${data.def_version}` });
        setDefVersion(data.def_version);
        if (data.payload && data.payload.groups) {
          setGroups(data.payload.groups);
          setIsDirty(false);
        }
      } else {
        showToast({ type: "error", title: "保存失败", message: data.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" /> 加载参数中...
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <PageHeader
        title={uiText.pages.labelDefine.title}
        describe={`当前版本：${defVersion || "无数据"}`}
      />

      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {uiTabs.map(g => (
            <Button
              key={g.name}
              variant={activeTab === g.name ? "primary" : "secondary"}
              onClick={() => setActiveTab(g.name)}
            >
              {GROUP_NAMES[g.name] || g.name}
            </Button>
          ))}
        </div>
        <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存为新版本" />
      </div>

      {activeGroups.length > 0 ? (
        <div className="space-y-6">
          {activeGroups.map(group => (
            <div key={group.name} className="border border-border/50 rounded-lg overflow-hidden bg-card">
              {(activeTab === "shadow" || activeTab === "volume") && (
                <div className="bg-muted/10 px-4 py-2 font-bold text-xs text-[#94a3b8] border-b border-border/50">
                  {GROUP_NAMES[group.name]}
                </div>
              )}
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted/20 border-b border-border/50 text-xs">
                  <tr>
                    <th className="py-3 px-4 w-[180px] font-normal text-[#94a3b8]"><CodeLabel>中文名</CodeLabel></th>
                    <th className="py-3 px-4 w-[200px] font-normal text-[#94a3b8]"><CodeLabel>Key</CodeLabel></th>
                    <th className="py-3 px-4 w-[150px] font-normal text-[#94a3b8]"><CodeLabel>阈值 (Value)</CodeLabel></th>
                    <th className="py-3 px-4 w-[80px] text-center"><CodeLabel>启用</CodeLabel></th>
                  </tr>
                </thead>
                <tbody className="text-xs">
                  {group.rows.map((row: any) => (
                    <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                      <td className="py-2 px-4"><ItemTitle>{row.display_name || row.key}</ItemTitle></td>
                      <td className="py-2 px-4"><CodeMain>{row.key}</CodeMain></td>
                      <td className="py-2 px-4">
                        {activeTab !== "boolean" && (
                          <NumberInput
                            value={row.param_num}
                            onChange={(val: any) => handleNumChange(group.name, row.key, val)}
                          />
                        )}
                      </td>
                      <td className="py-2 px-4 text-center">
                        <Checkbox
                          checked={row.enabled === 1}
                          onChange={checked => handleEnabledChange(group.name, row.key, checked)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-10 text-center text-[#94a3b8] bg-muted/5 border border-dashed rounded-lg">
          暂无数据，或当前分组下无参数配置。
        </div>
      )}
    </div>
  );
}
