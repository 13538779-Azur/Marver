/**
 * useTradeLog.ts —— 交易日志页专用钩子（住页面内）
 *
 * role: 当前计划记录（标题 + 正文 + 行状态 + 备注）、按 ts 覆盖落盘、载入历史记录
 * not_do: 不渲染、不解析 markdown
 * surface: date/setDate · text/setText · statuses · cycleStatus · notes/setNote · reset · loadRecord · plans · loading · saving
 * debt: 行状态只在内存里按整行文本索引（渲染用），落盘为有序 lines[]
 */
import { useEffect, useRef, useState } from "react";
import { serviceTrade } from "@/services/serviceTrade";
import type { StateLightConfig } from "@/hooks/useStateLight";

/** 4 态：idle 未标记 / miss 未达成 / partial 有不足 / meet 已达成 */
export type TradeStatus = "idle" | "miss" | "partial" | "meet";

/** 灯文案与配色（页面与历史列表共用） */
export const STATUS_TEXT: Record<TradeStatus, string> = {
  idle: "未标记", miss: "未达成", partial: "有不足", meet: "已达成",
};
export const STATUS_LIGHT: Record<TradeStatus, StateLightConfig> = {
  idle: { color: "hsl(var(--fg-3))", shape: "circle", size: "xs" },
  miss: { color: "hsl(var(--danger))", shape: "circle", size: "xs" },
  partial: { color: "hsl(var(--warning))", shape: "circle", size: "xs" },
  meet: { color: "hsl(var(--success))", shape: "circle", size: "xs" },
};

export interface TradeLine { raw: string; status: TradeStatus; note?: string }
export interface PlanRecord { date: string; ts: string; title: string; lines: TradeLine[] }

/** 标题灯两态：有任意行非 idle 或存在备注，即视为动过 */
export const isTouched = (
  statuses?: Record<string, TradeStatus>,
  notes?: Record<string, string>,
) => Object.values(statuses ?? {}).some((v) => v && v !== "idle") || Object.keys(notes ?? {}).length > 0;

/** 同上，按记录的行数组判定（历史列表用） */
export const planTouched = (lines?: TradeLine[]) =>
  (lines ?? []).some((l) => (l.status && l.status !== "idle") || (l.note ?? "").length > 0);

/** 标题灯配色：未动过灰、动过 primary */
export const titleLight = (done: boolean): StateLightConfig => ({
  color: done ? "hsl(var(--primary))" : "hsl(var(--fg-3))",
  shape: "circle",
  size: "xs",
});

/** 默认标题：tradeplan_261209_0930（日期 + 新建时刻，同一天多条可区分） */
const defaultTitle = (d: string, ts: string) =>
  `tradeplan_${d.slice(2, 4)}${d.slice(5, 7)}${d.slice(8, 10)}_${ts.replace(":", "")}`;

const todayStr = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

/** 新建时间（精确到分），即记录身份 */
const nowTs = () => new Date().toTimeString().slice(0, 5);

/** 同一分钟内重复新建时顺延一分钟，避免 ts 撞车把两条并成一条 */
const bumpTs = (ts: string) => {
  const [h, m] = ts.split(":").map(Number);
  const t = new Date(2000, 0, 1, h, m + 1);
  return `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};

export function useTradeLog() {
  const [date, setDate] = useState<string>(todayStr);
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<Record<string, TradeStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);
  const tsRef = useRef("");
  const skipLoad = useRef("");

  /** 当前草稿 → 一条记录 */
  const buildPlan = (d: string, ts: string): PlanRecord => {
    const [title, ...rest] = text.split("\n");
    const body = rest.join("\n");
    const rows = body.split("\n");
    if (rows.length && rows[rows.length - 1] === "") rows.pop();
    return {
      date: d,
      ts,
      title: title ?? "",
      lines: rows.map((raw) => ({ raw, status: statuses[raw] ?? "idle", note: notes[raw] ?? "" })),
    };
  };

  /** 一条记录 → 页面状态 */
  const applyRecord = (rec: any) => {
    const lines: TradeLine[] = rec.lines ?? [];
    tsRef.current = rec.ts ?? "";
    setText([rec.title ?? "", ...lines.map((l) => l.raw ?? "")].join("\n"));
    const st: Record<string, TradeStatus> = {};
    const nt: Record<string, string> = {};
    lines.forEach((l) => {
      if (l.status && l.status !== "idle") st[l.raw] = l.status;
      if (l.note) nt[l.raw] = l.note;
    });
    setStatuses(st);
    setNotes(nt);
  };

  /** 历史：全部记录，后端已按新建时间倒序 */
  const loadPlans = async () => {
    const d = await serviceTrade.listPlans();
    setPlans((d?.data ?? []) as PlanRecord[]);
  };

  /** 按日打开：默认载入当天最后一条（新建时间最晚），没有就空草稿 */
  const loadDay = async (target: string) => {
    setLoading(true);
    dirty.current = false;
    try {
      const d = await serviceTrade.loadDay(target);
      const recs = ((d?.data ?? []) as any[]).filter((r) => r.kind === "plan");
      const last = recs[recs.length - 1];
      if (last) {
        applyRecord(last);
      } else {
        const ts = nowTs();
        tsRef.current = ts;
        setText(defaultTitle(target, ts));
        setStatuses({});
        setNotes({});
      }
    } finally {
      setLoading(false);
    }
  };

  /** 落盘：同一 ts 覆盖同一条，绝不追加第二条 */
  const saveNow = async () => {
    if (savingRef.current || !dirty.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const ts = tsRef.current || nowTs();
      tsRef.current = ts;
      await serviceTrade.savePlan(date, buildPlan(date, ts));
      dirty.current = false;
      await loadPlans();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const writeText = (v: string) => {
    dirty.current = true;
    setText(v);
  };

  const cycleStatus = (key: string) => {
    dirty.current = true;
    setStatuses((prev) => {
      const cur = prev[key] ?? "idle";
      const order: TradeStatus[] = ["idle", "miss", "partial", "meet"];
      return { ...prev, [key]: order[(order.indexOf(cur) + 1) % order.length] };
    });
  };

  /** 单行备注：空串即删除该行备注 */
  const setNote = (key: string, v: string) => {
    dirty.current = true;
    setNotes((prev) => {
      const next = { ...prev };
      if (v) next[key] = v; else delete next[key];
      return next;
    });
  };

  /** 新建：开一条新记录（新 ts），草稿置空，1s 后自动落盘成独立一条 */
  const reset = () => {
    const used = new Set(plans.filter((p) => p.date === date).map((p) => p.ts));
    let ts = nowTs();
    while (used.has(ts)) ts = bumpTs(ts);
    tsRef.current = ts;
    setText(defaultTitle(date, ts));
    setStatuses({});
    setNotes({});
    dirty.current = true;
    // text / statuses 变化会触发自动落盘；若本就空草稿，手动触发一次
    void Promise.resolve().then(() => { if (dirty.current) void saveNow(); });
  };

  /** 载入：先把未落盘草稿 flush 掉，再从磁盘重载当前日期最新一条 */
  const reload = async () => {
    if (dirty.current) await saveNow();
    await loadDay(date);
  };

  /** 载入历史某一条：切日期 + 恢复该条记录 */
  const loadRecord = async (targetDate: string, targetTs: string) => {
    const d = await serviceTrade.loadDay(targetDate);
    const rec = ((d?.data ?? []) as any[]).find((r) => r.kind === "plan" && r.ts === targetTs);
    if (!rec) return;
    dirty.current = false;
    if (targetDate !== date) {
      skipLoad.current = targetDate;
      setDate(targetDate);
    }
    applyRecord(rec);
  };

  useEffect(() => { void loadPlans(); }, []);

  useEffect(() => {
    if (skipLoad.current === date) { skipLoad.current = ""; return; }
    void loadDay(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    if (!dirty.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void saveNow(); }, 1000);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, statuses, notes]);

  return { date, setDate, text, setText: writeText, statuses, cycleStatus, notes, setNote, reset, reload, loadRecord, plans, loading, saving };
}
