/**
 * TradeLog.tsx —— 交易日志页（计划写入 + 历史）
 *
 * role: 选交易日、写计划、逐条标状态、保存追加、查看历史
 * not_do: 不读 git、不做复盘区（下一步）
 * surface: TradeLog()
 * debt: 行状态仅内存按整行文本索引；记录身份为 ts（新建时间），保存即覆盖同一条
 */
import { Page, PageSection } from "@/containers/Page";
import { DateGridPicker } from "@/widgets/selects/DateGridPicker";
import { CreateButton, ImportButton, LightSlot } from "@/widgets";
import { useMarkdownText } from "@/hooks/useMarkdownText";

import { MarkdownText } from "./MarkdownText";
import { TradeHistory } from "./TradeHistory";
import { isTouched, STATUS_LIGHT, STATUS_TEXT, useTradeLog } from "./hooks/useTradeLog";

export function TradeLog() {
  const { date, setDate, text, setText, statuses, cycleStatus, notes, setNote, plans, loading, reset, reload, loadRecord } = useTradeLog();
  const title = text.split("\n")[0] ?? "";
  const body = text.split("\n").slice(1).join("\n");
  const md = useMarkdownText(body, (v) => setText([title, v].join("\n")), undefined, { plainRoot: true });
  const planTitle = title || "—";
  /** 标题灯：任意正文灯非 idle、或存在备注，即视为已处理 */
  const touched = isTouched(statuses, notes);

  return (
    <Page
      page="TradeLog"
      bar={{
        start: (
          <>
            <CreateButton onClick={reset} text="新建" />
            <ImportButton onClick={reload} text="载入" />
          </>
        ),
        end: (
          <div className="flex items-center gap-micro">
            <DateGridPicker value={date} onChange={setDate} compact />
            <span className="mono-muted">最后交易计划 {planTitle}</span>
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
          <TradeHistory plans={plans} onPick={loadRecord} />
        </PageSection>
      </div>
    </Page>
  );
}
