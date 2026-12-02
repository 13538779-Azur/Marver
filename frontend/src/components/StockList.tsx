/**
 * StockList —— group 名单弹窗（ConfirmDialog 承载，保存写 stock_input/group.json）
 * 只做「看 + 改 + 存」，不参与选股；single 由运行时刻随机抽。
 */
import { useEffect, useState } from "react";

import { ConfirmDialog, Textarea, useToast } from "@/widgets";
import { loadPool, savePool } from "@/services/serviceStockInput";

const POOL_GROUP = "group";

export function StockList({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: (codes: string[]) => void;
}) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (!open) return;
    setMsg("");
    setLoading(true);
    loadPool(POOL_GROUP)
      .then(p => setText((p?.codes ?? []).join("\n")))
      .catch((e: any) => setMsg("读取失败：" + e.message))
      .finally(() => setLoading(false));
  }, [open]);

  const codes = text.split("\n").map(c => c.trim()).filter(Boolean);

  const save = async () => {
    setMsg("");
    if (!codes.length) { setMsg("名单为空"); return; }
    setSaving(true);
    try {
      const pool = await savePool(POOL_GROUP, codes);
      onSaved?.(pool.codes);
      showToast({ type: "done", title: "名单已保存", message: `${pool.codes.length} 只` });
      onClose();
    } catch (e: any) {
      showToast({ type: "failed", title: "保存失败", message: e.message });
      setMsg("保存失败：" + e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      title="股票清单"
      description="每行一个 code，保存写入 group.json"
      confirmLabel={saving ? "保存中…" : "保存"}
      cancelLabel="取消"
      confirmDisabled={saving || loading}
      onConfirm={save}
      onCancel={onClose}
    >
      <div className="flex flex-col gap-text">
        <Textarea
          value={text}
          onChange={(v: string) => setText(v)}
          rows={10}
          placeholder="每行一个 code"
        />
        <span className="sans-note">
          {loading ? "读取中…" : `当前 ${codes.length} 只${msg ? " · " + msg : ""}`}
        </span>
      </div>
    </ConfirmDialog>
  );
}
