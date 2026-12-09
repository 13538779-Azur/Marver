/**
 * TradeLog.tsx —— 交易日志页（计划写入 + 历史）
 *
 * role: 选交易日、写计划、逐条标状态、保存追加、查看历史
 * not_do: 不读 git、不做复盘区（下一步）
 * surface: TradeLog()
 * debt: 状态 key 用整行文本，改这一行文字状态会重置
 */
import { Page, PageSection } from "@/containers/Page";
import { DateGridPicker } from "@/widgets/selects/DateGridPicker";
import { Button, LightSlot } from "@/widgets";
import { useMarkdownText } from "@/hooks/useMarkdownText";

import { MarkdownText } from "./MarkdownText";
import { TradeHistory } from "./TradeHistory";
import { useTradeLog } from "./hooks/useTradeLog";

/** 4 态灯：颜色语义用标准档，业务文案待定 */
const STATUS_TEXT: Record<string, string> = { pending: "未定", active: "进行", meet: "达成", miss: "未达成" };
const STATUS_LIGHT: Record<string, { color: string; shape: "circle"; size: "md" }> = {
  pending: { color: "hsl(var(--fg-3))", shape: "circle", size: "md" },
  active: { color: "hsl(var(--warning))", shape: "circle", size: "md" },
  meet: { color: "hsl(var(--success))", shape: "circle", size: "md" },
  miss: { color: "hsl(var(--danger))", shape: "circle", size: "md" },
};

export function TradeLog() {
  const { date, setDate, text, setText, statuses, cycleStatus, notes, setNote, hasReview, days, loading, saving, save, reset } = useTradeLog();
  const title = text.split("\n")[0] ?? "";
  const body = text.split("\n").slice(1).join("\n");
  const md = useMarkdownText(body, (v) => setText([title, v].join("\n")), undefined, { plainRoot: true });
  const planTitle = title || "—";

  return (
    <Page
      page="TradeLog"
      bar={{
        start: (
          <>
            <Button variant="secondary" onClick={reset}>新建</Button>
            <Button variant="primary" onClick={save} disabled={saving}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </>
        ),
        end: (
          <div className="flex items-center gap-micro">
            <DateGridPicker value={date} onChange={setDate} compact />
            <span className="mono-muted">最后交易计划</span>
            <span className="mono-main w-56 truncate" title={planTitle}>{planTitle}</span>
          </div>
        ),
      }}
    >
      <div className="flex flex-col gap-2xl">
        <PageSection title="交易计划">
          {loading ? (
            <div className="sans-note text-fg-3">加载中...</div>
          ) : (
            <MarkdownText
              size="prose"
              title={title}
              onTitleChange={(v) => setText([v, body].join("\n"))}
              treeData={md.treeData}
              isEditing={md.isEditing}
              draftText={md.draftText}
              expandedNodes={md.expandedNodes}
              onEnterEditMode={md.enterEditMode}
              onDraftTextChange={md.setDraftText}
              onBlur={md.handleBlur}
              onToggleExpand={md.toggleExpand}
              notes={notes}
              onNoteChange={setNote}
              titleDone={hasReview}
              renderRight={(node) => {
                const st = statuses[node.rawLine] ?? "pending";
                return (
                  <Button
                    variant="ghost"
                    className="btn-bare p-micro"
                    icon={<LightSlot config={STATUS_LIGHT[st]} />}
                    onClick={() => cycleStatus(node.rawLine)}
                    aria-label={STATUS_TEXT[st]}
                  />
                );
              }}
            />
          )}
        </PageSection>

        <PageSection title="复盘记录">
          <TradeHistory days={days} onPick={setDate} />
        </PageSection>
      </div>
    </Page>
  );
}
