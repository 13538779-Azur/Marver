/**
 * pages/label_def/LabelDefine.tsx —— 标签定义页：按族分 tab，族内按 order 排组。
 *
 * 依赖方向
 *   services/serviceLabels ← 唯一网络出口（params / save）
 * 本页只做：装载、就地编辑（价格组与影线组联动、换手率两式互算）、保存
 * 本页不写：fetch、URL、返回壳解包、族名、组名、顺序（全部来自定义文件）
 */
import { PageHeader } from "../../containers/PageHeader";
import { useState, useEffect, useMemo } from "react";
import { Loader2 } from "lucide-react";
import { Button, SaveButton, NumberInput, Checkbox, useToast } from "@/widgets";
import { CodeLabel, CodeMain, ItemTitle } from "../../../main/config/typography";
import {
  getLabelParams,
  saveLabelParams,
  type LabelParamGroup,
  type LabelParamRow,
} from "@/services/serviceLabels";

/** 本页可编辑形状：每档必有 param_num / enabled，组必有中文名与顺序 */
type EditRow = LabelParamRow;
type EditGroup = LabelParamGroup & { name: string; display_name: string; order: number; rows: EditRow[] };

type Families = Record<string, { display_name?: string; order?: number }>;

/** 传输形状 → 可编辑形状，只在这一处转换 */
const toEditGroups = (gs: LabelParamGroup[]): EditGroup[] =>
  gs.map(g => ({
    ...g,
    name: g.name ?? "",
    display_name: g.display_name ?? g.name ?? "",
    order: g.order ?? 99,
    rows: (g.rows ?? []).map(r => ({
      ...r,
      param_num: r.param_num ?? null,
      enabled: r.enabled ?? 1,
    })),
  }));

export function LabelDefine() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const [defVersion, setDefVersion] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [activeFam, setActiveFam] = useState<string>("");
  const [groups, setGroups] = useState<EditGroup[]>([]);
  const [families, setFamilies] = useState<Families>({});

  useEffect(() => {
    (async () => {
      try {
        const d = await getLabelParams();
        setGroups(toEditGroups(d.groups || []));
        setFamilies(d.families || {});
        setDefVersion(d.defVersion ?? "");
      } catch (e) {
        showToast({ type: "error", title: "加载失败", message: e instanceof Error ? e.message : "未知错误" });
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

  /** tab = 族，只出数据里真实存在的族，按 families.order 排 */
  const famTabs = useMemo(() => {
    const present = new Set(groups.map(g => g.kind ?? ""));
    return Object.entries(families)
      .filter(([k]) => present.has(k))
      .sort((a, b) => (a[1].order ?? 99) - (b[1].order ?? 99))
      .map(([key, v]) => ({ key, label: v.display_name ?? key }));
  }, [groups, families]);

  useEffect(() => {
    if (!activeFam && famTabs.length) setActiveFam(famTabs[0].key);
  }, [famTabs, activeFam]);

  /** 族内按 order 排；顺序来自数据，不写死 */
  const activeGroups = useMemo(
    () => groups
      .filter(g => (g.kind ?? "") === activeFam)
      .slice()
      .sort((a, b) => a.order - b.order),
    [groups, activeFam],
  );

  const handleNumChange = (groupName: string, key: string, val: number | null) => {
    setIsDirty(true);
    setGroups(prev => {
      const PRICE_GROUPS = ["close_pct", "open_pct", "high_pct", "low_pct"];
      const SHADOW_GROUPS = ["upper_shadow", "lower_shadow"];
      const currentGroup = prev.find(g => g.name === groupName);
      const rowIndex = currentGroup?.rows.findIndex(r => r.key === key);
      let roundedVal = val;
      if (val !== null) roundedVal = parseFloat(val.toFixed(2));
      return prev.map(g => {
        if (PRICE_GROUPS.includes(groupName) && PRICE_GROUPS.includes(g.name) && rowIndex !== undefined && rowIndex !== -1) {
          return {
            ...g,
            rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: roundedVal } : r)),
          };
        }
        if (SHADOW_GROUPS.includes(groupName) && SHADOW_GROUPS.includes(g.name) && rowIndex !== undefined && rowIndex !== -1) {
          return {
            ...g,
            rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: roundedVal } : r)),
          };
        }
        if ((groupName === "turnover_dod" || groupName === "turnover_ma5") && rowIndex !== undefined && rowIndex !== -1) {
          let targetVal: number | null = roundedVal;
          if (roundedVal !== null) {
            if (groupName === "turnover_dod" && g.name === "turnover_ma5") {
              targetVal = (roundedVal * 5) / (4 + roundedVal);
            } else if (groupName === "turnover_ma5" && g.name === "turnover_dod") {
              targetVal = roundedVal === 5 ? null : (4 * roundedVal) / (5 - roundedVal);
            }
            if (targetVal !== null) targetVal = parseFloat(targetVal.toFixed(2));
          }
          if (g.name === "turnover_dod" || g.name === "turnover_ma5") {
            return {
              ...g,
              rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: targetVal } : r)),
            };
          }
        }
        if (g.name !== groupName) return g;
        return {
          ...g,
          rows: g.rows.map(r => (r.key === key ? { ...r, param_num: roundedVal } : r)),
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
          rows: g.rows.map(r => (r.key === key ? { ...r, enabled: checked ? 1 : 0 } : r)),
        };
      })
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const formattedGroups = groups.map(g => ({
      ...g,
      rows: g.rows.map(r => {
        let val = r.param_num;
        if (val !== null && val !== undefined) {
          val = parseFloat(Number(val).toFixed(2));
        }
        return { ...r, param_num: val };
      }),
    }));
    try {
      const { defVersion: v } = await saveLabelParams({ groups: formattedGroups });
      const d = await getLabelParams();
      setGroups(toEditGroups(d.groups || []));
      setFamilies(d.families || {});
      setDefVersion(v ?? d.defVersion ?? "");
      setIsDirty(false);
      showToast({ type: "success", title: "保存成功", message: `生成版本: ${v ?? "未知"}` });
    } catch (e) {
      showToast({ type: "error", title: "保存失败", message: e instanceof Error ? e.message : "未知错误" });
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
        page="labelDefine"
        describe={`当前版本：${defVersion || "无数据"}`}
      />

      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {famTabs.map(f => (
            <Button
              key={f.key}
              variant={activeFam === f.key ? "primary" : "secondary"}
              onClick={() => setActiveFam(f.key)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存为新版本" />
      </div>

      {activeGroups.length > 0 ? (
        <div className="space-y-6">
          {activeGroups.map(group => (
            <div key={group.name} className="border border-border/50 rounded-lg overflow-hidden bg-card">
              <div className="bg-muted/10 px-4 py-2 font-bold text-xs text-[#94a3b8] border-b border-border/50">
                {group.display_name}
              </div>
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
                  {group.rows.map(row => (
                    <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                      <td className="py-2 px-4"><ItemTitle>{row.display_name || row.key}</ItemTitle></td>
                      <td className="py-2 px-4"><CodeMain>{row.key}</CodeMain></td>
                      <td className="py-2 px-4">
                        {group.side !== "fact" && (
                          <NumberInput
                            value={row.param_num ?? null}
                            onChange={(val: number | null) => handleNumChange(group.name, row.key, val)}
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
          该族下暂无可编辑的组。
        </div>
      )}
    </div>
  );
}
