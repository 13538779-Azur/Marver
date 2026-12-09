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

/** 4 态：语义待定，先固化顺序 pending → active → meet → miss */
export type TradeStatus = "pending" | "active" | "meet" | "miss";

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
  const [days, setDays] = useState<{ date: string; count: number; last_ts?: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const dirty = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);

  const loadDays = async () => {
    const d = await serviceTrade.listDays();
    if (d?.status === "success") setDays(d.data ?? []);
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
      await loadDays();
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
      const cur = prev[key] ?? "pending";
      const order: TradeStatus[] = ["pending", "active", "meet", "miss"];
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

  useEffect(() => { void loadDays(); }, []);
  useEffect(() => { void loadDay(date); }, [date]);

  useEffect(() => {
    if (!dirty.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void save(); }, 1000);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, statuses, notes]);

  return { date, setDate, text, setText: writeText, statuses, cycleStatus, notes, setNote, hasReview, save, reset, days, loading, saving };
}
