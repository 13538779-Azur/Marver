/**
 * pages/label_def/LabelDefine.tsx —— 标签定义页：族 tab → 子组标题 → 标准表格。
 *
 *   services/serviceLabels ← 唯一网络出口（params / save / convert）
 *   containers/DataTable   ← 唯一表格实现（本页不再手写 table）
 */
import { PageHeader } from "../../containers/PageHeader";
import { DataTable, type DataCol, type DataRow } from "../../containers/DataTable";
import { useState, useEffect, useMemo, useRef } from "react";
import { Loader2 } from "lucide-react";
import { Button, SaveButton, NumberInput, Checkbox, useToast, TabBar } from "@/widgets";
import { ItemTitle } from "../../../main/config/typography";
import {
  convertTurnover,
  getLabelParams,
  saveLabelParams,
  type LabelParamGroup,
  type LabelParamRow,
} from "@/services/serviceLabels";

type EditRow = LabelParamRow;
type EditGroup = LabelParamGroup & { name: string; display_name: string; order: number; rows: EditRow[] };
type Families = Record<string, { display_name?: string; order?: number }>;
type Subgroup = { key: string; family: string; display_name?: string; order?: number; rails: string[] };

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

const COLS_FULL: DataCol[] = [
  { key: "name", label: "中文名", width: "1fr" },
  { key: "key", label: "Key", width: "200px", token: true },
  { key: "value", label: "阈值", width: "120px" },
  { key: "enabled", label: "启用", width: "72px" },
];

const COLS_NARROW: DataCol[] = [
  { key: "name", label: "中文名", width: "1fr" },
  { key: "value", label: "阈值", width: "84px" },
  { key: "enabled", label: "启用", width: "52px" },
];

export function LabelDefine() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const [defVersion, setDefVersion] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [activeFam, setActiveFam] = useState<string>("");
  const [activeSubKey, setActiveSubKey] = useState<string>("");
  const [groups, setGroups] = useState<EditGroup[]>([]);
  const [families, setFamilies] = useState<Families>({});
  const [subgroups, setSubgroups] = useState<Subgroup[]>([]);

  const applyData = (d: Awaited<ReturnType<typeof getLabelParams>>) => {
    setGroups(toEditGroups(d.groups || []));
    setFamilies(d.families || {});
    setSubgroups((d as { subgroups?: Subgroup[] }).subgroups ?? []);
    setDefVersion(d.defVersion ?? "");
  };

  useEffect(() => {
    (async () => {
      try {
        applyData(await getLabelParams());
      } catch (e) {
        showToast({ type: "error", title: "加载失败", message: e instanceof Error ? e.message : "未知错误" });
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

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

  const activeGroups = useMemo(
    () => groups
      .filter(g => (g.kind ?? "") === activeFam)
      .slice()
      .sort((a, b) => a.order - b.order),
    [groups, activeFam],
  );

  const activeSections = useMemo(() => {
    const sgs = subgroups
      .filter(s => s.family === activeFam)
      .slice()
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    const sections = sgs.map(s => ({
      key: s.key,
      title: s.display_name ?? s.key,
      rails: s.rails ?? [],
      groups: activeGroups.filter(g => (g.subgroup ?? g.name) === s.key),
    }));

    const covered = new Set(sections.flatMap(s => s.groups.map(g => g.name)));
    const orphans = activeGroups
      .filter(g => !covered.has(g.name))
      .map(g => ({ key: g.name, title: g.display_name, rails: [g.name], groups: [g] }));

    return [...sections, ...orphans];
  }, [subgroups, activeGroups, activeFam]);

  /** 子 tab：切族后自动对齐到该族第一个子组 */
  useEffect(() => {
    if (!activeSections.some(sec => sec.key === activeSubKey)) {
      setActiveSubKey(activeSections[0]?.key ?? "");
    }
  }, [activeSections, activeSubKey]);

  const curSection = activeSections.find(sec => sec.key === activeSubKey) ?? activeSections[0];

  const turnoverTimer = useRef<number | null>(null);

  const syncSiblings = (prev: EditGroup[], groupName: string, rowIndex: number, val: number | null): EditGroup[] => {
    const PRICE_GROUPS = ["close_pct", "open_pct", "high_pct", "low_pct"];
    const SHADOW_GROUPS = ["upper_shadow", "lower_shadow"];
    if (PRICE_GROUPS.includes(groupName) || SHADOW_GROUPS.includes(groupName)) {
      const peers = PRICE_GROUPS.includes(groupName) ? PRICE_GROUPS : SHADOW_GROUPS;
      return prev.map(g => peers.includes(g.name)
        ? { ...g, rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: val } : r)) }
        : g);
    }
    return prev.map(g => g.name === groupName
      ? { ...g, rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: val } : r)) }
      : g);
  };

  const writePeerByIndex = (prev: EditGroup[], groupName: string, rowIndex: number, val: number | null): EditGroup[] =>
    prev.map(g => g.name === groupName
      ? { ...g, rows: g.rows.map((r, i) => (i === rowIndex ? { ...r, param_num: val } : r)) }
      : g);

  const handleNumChange = (groupName: string, key: string, val: number | null) => {
    setIsDirty(true);
    const rounded = val === null ? null : parseFloat(val.toFixed(2));
    const curGroup = groups.find(g => g.name === groupName);
    const rowIndex = curGroup ? curGroup.rows.findIndex(r => r.key === key) : -1;

    if (rowIndex < 0) return;
    setGroups(prev => syncSiblings(prev, groupName, rowIndex, rounded));

    const TURNOVER = ["turnover_dod", "turnover_ma5"];
    if (!TURNOVER.includes(groupName)) return;

    if (turnoverTimer.current) window.clearTimeout(turnoverTimer.current);
    turnoverTimer.current = window.setTimeout(async () => {
      const sibling = groupName === "turnover_dod" ? "turnover_ma5" : "turnover_dod";
      try {
        const v = await convertTurnover(groupName as any, sibling as any, rounded);
        const out = v === null ? null : parseFloat(v.toFixed(2));
        setGroups(prev => writePeerByIndex(prev, sibling, rowIndex, out));
      } catch (e) {
        console.warn("[turnover] 换算失败", e);
      }
    }, 200);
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
      applyData(d);
      setDefVersion(v ?? d.defVersion ?? "");
      setIsDirty(false);
      showToast({ type: "success", title: "保存成功", message: `生成版本: ${v ?? "未知"}` });
    } catch (e) {
      showToast({ type: "error", title: "保存失败", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
      setSaving(false);
    }
  };

  const toRows = (group: EditGroup): DataRow[] =>
    group.rows.map(row => ({
      id: row.key,
      cells: {
        name: <ItemTitle>{row.display_name || row.key}</ItemTitle>,
        key: row.key,
        value: group.side !== "fact" ? (
          <NumberInput
            value={row.param_num ?? null}
            onChange={(val: number | null) => handleNumChange(group.name, row.key, val)}
          />
        ) : null,
        enabled: (
          <div className="w-full flex justify-center">
            <Checkbox
              checked={row.enabled === 1}
              onChange={checked => handleEnabledChange(group.name, row.key, checked)}
            />
          </div>
        ),
      },
    }));

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" /> 加载参数中...
      </div>
    );
  }

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <PageHeader page="LabelDefine" describe={`当前版本：${defVersion || "无数据"}`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabBar items={famTabs} value={activeFam} onChange={setActiveFam} />
        <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存为新版本" />
      </div>


      {!curSection ? (
        <div className="text-xs text-muted-foreground px-1">该族下暂无可编辑的组</div>
      ) : (
        <div className="space-y-4">
          {activeSections.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {activeSections.map(sec => (
                <Button
                  key={sec.key}
                  variant={curSection.key === sec.key ? "primary" : "secondary"}
                  onClick={() => setActiveSubKey(sec.key)}
                >
                  {sec.title}
                </Button>
              ))}
            </div>
          )}

          <section>
            {curSection.rails.length > 1 ? (
              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: `repeat(${curSection.rails.length}, minmax(0, 1fr))` }}
              >
                {curSection.rails.map(rail => {
                  const g = curSection.groups.find(x => x.name === rail);
                  return (
                    <div key={rail} className="min-w-0 space-y-1">
                      <div className="text-[11px] text-muted-foreground px-1">{g?.display_name ?? rail}</div>
                      {g ? (
                        <DataTable cols={COLS_NARROW} rows={toRows(g)} />
                      ) : (
                        <DataTable cols={COLS_NARROW} rows={[]} empty={`${rail} 暂无档位`} />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <DataTable
                cols={COLS_FULL}
                rows={curSection.groups[0] ? toRows(curSection.groups[0]) : []}
                empty="该组暂无档位"
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
