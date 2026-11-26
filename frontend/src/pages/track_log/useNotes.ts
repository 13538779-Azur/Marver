/**
 * useNotes —— 运行问题台账页的全部逻辑。
 * 页面只取值与转发，取数与提交都在这里。
 */
import { useCallback, useEffect, useState } from "react";

import { addNote, listNotes, type NoteQuery, type TrackItem } from "@/services/serviceTrack";

export function useNotes(limit = 30) {
  const [items, setItems] = useState<TrackItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const reload = useCallback(async (opt: NoteQuery = {}) => {
    setLoading(true);
    setMsg("");
    try {
      setItems(await listNotes(limit, opt));
    } catch (e: any) {
      setMsg(`加载失败：${e.message}`);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => { void reload(); }, [reload]);

  const submit = async (note: string, page: string, where = "") => {
    const text = note.trim();
    if (!text) { setMsg("先写一句"); return false; }
    try {
      await addNote(text, page, where);
      await reload();
      setMsg("已记入");
      return true;
    } catch (e: any) {
      setMsg(`提交失败：${e.message}`);
      return false;
    }
  };

  return { items, loading, msg, reload, submit, setMsg };
}
