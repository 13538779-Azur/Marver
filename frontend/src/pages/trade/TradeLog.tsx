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
import { isTouched, STATUS_LIGHT, STATUS_TEXT, useTradeLog } from "./hooks/useTradeLog";

export function TradeLog() {
  const { date, setDate, text, setText, statuses, cycleStatus, notes, setNote, hasReview, plans, loading, saving, save, reset } = useTradeLog();
  const title = text.split("\n")[0] ?? "";
  const body = text.split("\n").slice(1).join("\n");
  const md = useMarkdownText(body, (v) => setText([title, v].join("\n")), undefined, { plainRoot: true });
  const planTitle = title || "—";
  /** 标题灯：任意正文灯非 idle、或存在备注，即视为已处理 */
  const touched = hasReview || isTouched(statuses, notes);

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
              titleDone={touched}
              renderRight={(node) => {
                const st = statuses[node.rawLine] ?? "idle";
                return (
                  <div
                    className="cur-pointer flex items-center px-micro -mr-micro"
                    onClick={() => cycleStatus(node.rawLine)}
                    title={STATUS_TEXT[st]}
                  >
                    <LightSlot config={STATUS_LIGHT[st]} />
                  </div>
                );
              }}
            />
          )}
        </PageSection>

        <PageSection title="复盘记录">
          <TradeHistory plans={plans} onPick={setDate} />
        </PageSection>
      </div>
    </Page>
  );
}
