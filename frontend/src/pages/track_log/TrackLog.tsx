/**
 * TrackLog —— 运行问题台账页（原「前端组合」位置，标准页）。
 *
 * 边界：这是台账**唯一的人工入口**。可把整段 bash / tsc 报错粘进来，
 * 后端按 traceback 或 TS 错误码分组解析入档；存成历史 json，不追求全量。
 * 业务失败不在这里 —— 那归 runs。
 *
 * 骨架：div.page → PageHeader → page-bar → 表头 → 行（git log 式定宽）
 */
import { useState } from "react";

import { PageHeader } from "@/containers/PageHeader";
import { uiText } from "@/layouts/uiText";
import { Button, Textarea } from "@/widgets";

import { useNotes } from "./useNotes";

const T = uiText.pages.trackLog;
const TL = {
  placeholder: "粘贴 bash 报错，或写一句：哪一页、什么问题",
  submit: "记一条",
  empty: "还没有记录",
  countSuffix: "条",
  openOnly: "只看未修",
  query: "查询",
  keyword: "关键词：msg / 位置 / 动作",
};
const PAGE = "track_log";
const FIELD = "w-56 px-2 py-1 text-xs bg-transparent border border-border/50 rounded text-foreground";

const COL = {
  ts: "w-28 shrink-0",
  sig: "w-20 shrink-0",
  state: "w-10 shrink-0",
  src: "w-28 shrink-0",
};

export function TrackLog() {
  const { items, loading, msg, reload, submit } = useNotes(30);
  const [note, setNote] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [q, setQ] = useState("");

  const query = () => void reload({ open: openOnly, q });

  const handleSubmit = async () => {
    if (await submit(note, PAGE)) setNote("");
  };

  const openCount = items.filter(it => it.state !== "fixed").length;

  return (
    <div className="page">
      <PageHeader title={T.title} describe={T.describe} />

      <div className="page-bar items-start">
        <div className="flex items-start gap-2 min-w-0">
          <Textarea
            value={note}
            onChange={(v: string) => setNote(v)}
            rows={3}
            placeholder={TL.placeholder}
            className="w-[560px]"
          />
          <div className="flex flex-col gap-2 shrink-0">
            <Button variant="secondary" onClick={handleSubmit}>{TL.submit}</Button>
          </div>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <label className="flex items-center gap-1 type-meta text-muted-foreground whitespace-nowrap">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={e => { setOpenOnly(e.target.checked); void reload({ open: e.target.checked, q }); }}
            />
            {TL.openOnly}
          </label>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") query(); }}
            placeholder={TL.keyword}
            className={FIELD}
          />
          <Button variant="secondary" onClick={query} disabled={loading}>{TL.query}</Button>
          <span className="type-meta text-muted-foreground whitespace-nowrap">
            {msg || (openOnly
              ? `${items.length} ${TL.countSuffix}`
              : `${items.length} ${TL.countSuffix} · 未修 ${openCount}`)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 px-1 py-1 border-b border-border/50 type-meta text-muted-foreground">
        <span className={COL.ts}>时间</span>
        <span className={COL.sig}>指纹</span>
        <span className={COL.state}>状态</span>
        <span className={COL.src}>来源</span>
        <span className="min-w-0 flex-1">问题</span>
      </div>

      {!items.length && !loading && (
        <div className="py-3 type-meta text-muted-foreground">{TL.empty}</div>
      )}

      {items.map(it => (
        <div key={it.id} className="flex items-start gap-3 px-1 py-2 border-b border-border/25">
          <span className={`${COL.ts} type-meta text-muted-foreground`}>{it.ts.slice(5)}</span>
          <span className={`${COL.sig} type-meta font-mono`}>
            {it.sig}
            {(it.count ?? 1) > 1 && <span className="text-muted-foreground"> ×{it.count}</span>}
          </span>
          <span className={COL.state}>
            <span className={it.state === "fixed" ? "type-meta text-muted-foreground" : "type-meta"}>
              {it.state === "fixed" ? "已修" : "未修"}
            </span>
          </span>
          <span className={`${COL.src} type-meta text-muted-foreground truncate`}>
            {it.channel}/{it.action}
          </span>
          <div className="min-w-0 flex-1">
            <div className="type-item-title break-words">{it.msg}</div>
            {it.frame && (
              <div className="type-meta text-muted-foreground truncate">{it.frame}</div>
            )}
            {it.fix && <div className="type-meta truncate">处理：{it.fix}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
