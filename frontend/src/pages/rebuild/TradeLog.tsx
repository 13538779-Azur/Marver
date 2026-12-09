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
import { Button } from "@/widgets";
import { useMarkdownText } from "@/hooks/useMarkdownText";

import { MarkdownText } from "./MarkdownText";
import { TradeHistory } from "./TradeHistory";
import { useTradeLog } from "./hooks/useTradeLog";

const STATUS_TEXT: Record<string, string> = { meet: "符合", miss: "不符合", pending: "待定" };
const STATUS_TONE: Record<string, string> = { meet: "text-success", miss: "text-danger", pending: "text-fg-3" };

export function TradeLog() {
  const { date, setDate, text, setText, statuses, cycleStatus, days, loading, saving, save, reset } = useTradeLog();
  const md = useMarkdownText(text, setText);

  return (
    <Page
      page="TradeLog"
      bar={{
        start: (
          <div className="flex items-center gap-micro">
            <Button variant="secondary" onClick={reset}>新建</Button>
            <Button variant="primary" onClick={save} disabled={saving}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </div>
        ),
        end: (
          <div className="w-56">
            <DateGridPicker value={date} onChange={setDate} />
          </div>
        ),
      }}
    >
      <div className="space-y-lg">
        <div className="space-y-text">
          <PageSection title="交易计划" />

        {loading ? (
          <div className="sans-note text-fg-3">加载中...</div>
        ) : (
          <MarkdownText
            size="prose"
            treeData={md.treeData}
            isEditing={md.isEditing}
            draftText={md.draftText}
            expandedNodes={md.expandedNodes}
            onEnterEditMode={md.enterEditMode}
            onDraftTextChange={md.setDraftText}
            onBlur={md.handleBlur}
            onToggleExpand={md.toggleExpand}
            renderRight={(node) => {
              const st = statuses[node.rawLine] ?? "pending";
              return (
                <Button
                  variant="ghost"
                  className={`btn-bare sans-note ${STATUS_TONE[st]}`}
                  onClick={() => cycleStatus(node.rawLine)}
                >
                  {STATUS_TEXT[st]}
                </Button>
              );
            }}
          />
        )}

        </div>

        <div className="pt-lg border-t border-border/50 space-y-text">
          <PageSection title="交易历史" />
          <TradeHistory days={days} onPick={setDate} />
        </div>
      </div>
    </Page>
  );
}
