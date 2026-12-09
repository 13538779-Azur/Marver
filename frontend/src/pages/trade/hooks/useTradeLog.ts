/**
 * useTradeLog.ts —— 交易日志页专用钩子（住页面内）
 *
 * role: 所选日期的计划全文、条目状态、追加保存、历史日期列表
 * not_do: 不渲染、不解析 markdown
 * surface: date/setDate · text/setText · statuses · cycleStatus · save · reset · days · loading · saving
 * debt: 状态 key 用整行文本；输入后 1000ms 防抖自动落盘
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

/** 标题灯两态：有任意正文灯非 idle 或存在备注，即视为动过 */
export const isTouched = (
  statuses?: Record<string, TradeStatus>,
  notes?: Record<string, string>,
) => Object.values(statuses ?? {}).some((v) => v && v !== "idle") || Object.keys(notes ?? {}).length > 0;

/** 标题灯配色：未动过灰、动过 primary */
export const titleLight = (done: boolean): StateLightConfig => ({
  color: done ? "hsl(var(--primary))" : "hsl(var(--fg-3))",
  shape: "circle",
  size: "xs",
});

export interface PlanRecord {
  date: string;
  ts: string;
  text: string;
  statuses: Record<string, TradeStatus>;
  notes?: Record<string, string>;
}

/** 默认标题：trade_plan_2026_12_09 */
const defaultTitle = (d: string) => `trade_plan_${d.replace(/-/g, "_")}`;

const todayStr = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

export function useTradeLog() {
  const [date, setDate] = useState<string>(todayStr);
  const [text, setText] = useState("");
  const [statuses, setStatuses] = useState<Record<string, TradeStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [hasReview, setHasReview] = useState(false);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);

  /** 历史：按天拉取后扁平化成计划记录，新的在前 */
  const loadPlans = async () => {
    const d = await serviceTrade.listDays();
    const list: { date: string }[] = d?.data ?? [];
    const chunks = await Promise.all(list.map(async (day) => {
      const r = await serviceTrade.loadDay(day.date);
      const rows = (r?.data ?? []).filter((x: any) => x.kind === "plan");
      return rows.slice().reverse().map((x: any) => ({
        date: day.date,
        ts: x.ts ?? "",
        text: x.text ?? "",
        statuses: x.statuses ?? {},
        notes: x.notes ?? {},
      })) as PlanRecord[];
    }));
    setPlans(chunks.flat());
  };

  const loadDay = async (target: string) => {
    setLoading(true);
    dirty.current = false;
    try {
      const d = await serviceTrade.loadDay(target);
      const records = d?.data ?? [];
      const plans = records.filter((r: any) => r.kind === "plan");
      const last = plans[plans.length - 1];
      setText(last?.text ?? defaultTitle(target));
      setStatuses(last?.statuses ?? {});
      setNotes(last?.notes ?? {});
      setHasReview(records.some((r: any) => r.kind === "review"));
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const ts = new Date().toTimeString().slice(0, 5);
      await serviceTrade.appendRow(date, { ts, kind: "plan", text, statuses, notes });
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
      const next = order[(order.indexOf(cur) + 1) % order.length];
      return { ...prev, [key]: next };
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

  /** 新建：清空当前草稿，不删已落盘记录 */
  const reset = () => {
    dirty.current = false;
    setText(defaultTitle(date));
    setStatuses({});
    setNotes({});
  };

  useEffect(() => { void loadPlans(); }, []);
  useEffect(() => { void loadDay(date); }, [date]);

  useEffect(() => {
    if (!dirty.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void save(); }, 1000);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, statuses, notes]);

  return { date, setDate, text, setText: writeText, statuses, cycleStatus, notes, setNote, hasReview, save, reset, plans, loading, saving };
}
