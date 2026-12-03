/**
 * pages/label_def/LabelDefine.tsx —— 标签定义页：族 tab → 子组标题 → 标准表格。
 *
 *   services/serviceLabels ← 唯一网络出口（params / save / convert）
 *   containers/DataTable   ← 唯一表格实现（本页不再手写 table）
 */
import { Page } from "@/containers/Page";
import { DataTable, type DataCol, type DataRow } from "../../containers/DataTable";
import { useState, useEffect, useMemo, useRef } from "react";
import { Loader2 } from "lucide-react";
import { Button, SaveButton, NumberInput, useToast, TabBar } from "@/widgets";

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
];

const COLS_NARROW: DataCol[] = [
  { key: "name", label: "中文名", width: "1fr" },
  { key: "value", label: "阈值", width: "84px" },
];

export function LabelDefine() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const [defVersion, setDefVersion] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [currentFam, setCurrentFam] = useState<string>("");
  const [currentSubKey, setCurrentSubKey] = useState<string>("");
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
        showToast({ type: "failed", title: "加载失败", message: e instanceof Error ? e.message : "未知错误" });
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
    if (!currentFam && famTabs.length) setCurrentFam(famTabs[0].key);
  }, [famTabs, currentFam]);

  const currentGroups = useMemo(
    () => groups
      .filter(g => (g.kind ?? "") === currentFam)
      .slice()
      .sort((a, b) => a.order - b.order),
    [groups, currentFam],
  );

  const currentSections = useMemo(() => {
    const sgs = subgroups
      .filter(s => s.family === currentFam)
      .slice()
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

    const sections = sgs.map(s => ({
      key: s.key,
      title: s.display_name ?? s.key,
      rails: s.rails ?? [],
      groups: currentGroups.filter(g => (g.subgroup ?? g.name) === s.key),
    }));

    const covered = new Set(sections.flatMap(s => s.groups.map(g => g.name)));
    const orphans = currentGroups
      .filter(g => !covered.has(g.name))
      .map(g => ({ key: g.name, title: g.display_name, rails: [g.name], groups: [g] }));

    return [...sections, ...orphans];
  }, [subgroups, currentGroups, currentFam]);

  /** 子 tab：切族后自动对齐到该族第一个子组 */
  useEffect(() => {
    if (!currentSections.some(sec => sec.key === currentSubKey)) {
      setCurrentSubKey(currentSections[0]?.key ?? "");
    }
  }, [currentSections, currentSubKey]);

  const curSection = currentSections.find(sec => sec.key === currentSubKey) ?? currentSections[0];

  const turnoverTimer = useRef<number | null>(null);

  const syncSiblings = (prev: EditGroup[], groupName: string, rowIndex: number, val: number | null): EditGroup[] => {
    const PRICE_GROUPS = ["close_pct", "open_pct", "high_pct", "low_pct"];
    const SHADOW_GROUPS = ["upper_shadow", "lower_shadow"];
    /** 三条 ratio：同一档位阈值联动（行序对齐，不走后端换算） */
    const RATIO_GROUPS = ["kline_body_ratio", "upper_shadow_ratio", "lower_shadow_ratio"];
    if (PRICE_GROUPS.includes(groupName) || SHADOW_GROUPS.includes(groupName) || RATIO_GROUPS.includes(groupName)) {
      const peers = PRICE_GROUPS.includes(groupName)
        ? PRICE_GROUPS
        : SHADOW_GROUPS.includes(groupName)
          ? SHADOW_GROUPS
          : RATIO_GROUPS;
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

  /** 同簇共用一套阈值：以基准组为准，保存前强制对齐同簇其他组 */
  const alignCluster = (
    gs: EditGroup[],
    baseName: string,
    peers: string[],
  ): { groups: EditGroup[]; changed: boolean } => {
    const base = gs.find(g => g.name === baseName)?.rows.map(r => r.param_num);
    if (!base) return { groups: gs, changed: false };
    let changed = false;
    const out = gs.map(g => {
      if (!peers.includes(g.name)) return g;
      const rows = g.rows.map((r, i) => {
        const v = base[i];
        if (v === undefined || r.param_num === v) return r;
        changed = true;
        return { ...r, param_num: v ?? null };
      });
      return { ...g, rows };
    });
    return { groups: out, changed };
  };

  const handleSave = async () => {
    setSaving(true);
    const price = alignCluster(groups, "close_pct", ["open_pct", "high_pct", "low_pct"]);
    const shadow = alignCluster(price.groups, "upper_shadow", ["lower_shadow"]);
    const ratio = alignCluster(shadow.groups, "kline_body_ratio", ["upper_shadow_ratio", "lower_shadow_ratio"]);
    const alignedGroups = ratio.groups;
    if (price.changed || shadow.changed || ratio.changed) {
      setGroups(alignedGroups);
      showToast({ type: "info", title: "阈值已对齐", message: "价格四组 / 上下影线两组 / 占比三组已统一" });
    }
    const formattedGroups = alignedGroups.map(g => ({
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
      showToast({ type: "done", title: "保存成功", message: `生成版本: ${v ?? "未知"}` });
    } catch (e) {
      showToast({ type: "failed", title: "保存失败", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
      setSaving(false);
    }
  };

  /** 边界归属：上侧各档显示上一档边界值，下侧各档显示自身值，两端继承只读 */
  /** 比较符：上侧中间 >=，顶端 >；平盘 =；下侧中间 >=，底端 <（只对含 flat 的涨跌类组） */
  /** 零档位置：优先含 flat 的行，其次末行且阈值为 0（占比类单向下行） */
  const pivotOf = (rs: EditGroup["rows"]): number => {
    const flatIdx = rs.findIndex(r => (r.key || "").includes("flat"));
    if (flatIdx >= 0) return flatIdx;
    const last = rs.length - 1;
    if (last > 0 && rs[last]?.param_num === 0) return last;
    return -1;
  };

  const opOf = (group: EditGroup, i: number): string => {
    const rs = group.rows;
    const pivot = pivotOf(rs);
    if (pivot < 0) return "";
    if (i === pivot) return "=";
    if (i === 0) return ">";
    if (i === rs.length - 1 && pivot < rs.length - 1) return "<";
    return i < pivot ? "≤" : "≥";
  };

  /** 边界归属：上侧各档显示上一档边界值，下侧各档显示自身值，两端只读 */
  const toRows = (group: EditGroup): DataRow[] => {
    const rs = group.rows;
    const flatIdx = pivotOf(rs);
    const srcIdxOf = (i: number): number | null => {
      if (flatIdx < 0) return i;
      if (i === 0 || i === rs.length - 1) return null;
      return i < flatIdx ? i - 1 : i;
    };

    return rs.map((row, i) => {
      const srcIdx = srcIdxOf(i);
      const src = srcIdx === null ? null : rs[srcIdx];
      const op = opOf(group, i);
      return {
        id: row.key,
        cells: {
          name: <span className="item-title">{row.display_name || row.key}</span>,
          key: row.key,
          value:
            group.side === "fact" ? null : (
              <div className="flex items-center gap-text">
                {op && <span className="mono-muted">{op}</span>}
                {srcIdx === null ? (
                  <span className="mono-muted">{row.param_num ?? ""}</span>
                ) : (
                  <NumberInput
                    value={src?.param_num ?? null}
                    onChange={(val: number | null) => handleNumChange(group.name, src!.key, val)}
                  />
                )}
              </div>
            ),
        },
      };
    });
  };

  if (loading) {
    return (
      <div className="p-2xl flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" /> 加载参数中...
      </div>
    );
  }

  return (
    <Page
      page="LabelDefine"
      describe={`当前版本：${defVersion || "无数据"}`}
      bar={{
        start: <TabBar items={famTabs} value={currentFam} onChange={setCurrentFam} />,
        end: <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存为新版本" />,
      }}
    >


      {!curSection ? (
        <div className="text-xs text-muted-foreground px-1">该族下暂无可编辑的组</div>
      ) : (
        <div className="flex flex-col gap-2xl">
          {currentSections.length > 1 && (
            <div className="flex items-center bg-background border border-border rounded-md p-1 w-fit">
              {currentSections.map(sec => (
                <div
                  key={sec.key}
                  onClick={() => setCurrentSubKey(sec.key)}
                  className={`px-4 py-1.5 text-sm font-medium rounded cur-pointer transition-colors ${
                    curSection.key === sec.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {sec.title}
                </div>
              ))}
            </div>
          )}

          <section>
            {curSection.rails.length > 1 ? (
              <div
                className="grid gap-md"
                style={{ gridTemplateColumns: `repeat(${curSection.rails.length}, minmax(0, 1fr))` }}
              >
                {curSection.rails.map(rail => {
                  const g = curSection.groups.find(x => x.name === rail);
                  return (
                    <div key={rail} className="min-w-0 space-y-micro">
                      <div className="sans-note px-1">{g?.display_name ?? rail}</div>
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
    </Page>
  );
}
