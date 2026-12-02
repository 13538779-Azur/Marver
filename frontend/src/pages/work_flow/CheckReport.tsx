/**
 * CheckReport —— 静态校验反馈区（纯显示）
 * 用标准 OutputPanel 呈现：一行一条问题，自动滚底、运行态光标。
 * 不折叠、不大字号、不写死列宽；状态与计数只体现在标题里。
 */
import { OutputPanel } from "@/containers/OutputPanel";
import type { Problem } from "@/services/serviceWorkFlow";
export type { Problem };

const CODE_LABEL: Record<string, string> = {
  structure: "结构",
  registry: "注册",
  type: "身份",
  emit: "产出冲突",
  depend: "依赖字段",
  params: "参数",
  api: "接口",
};

export function CheckReport({
  report,
}: {
  report?: { ok?: boolean; order?: string[]; problems?: Problem[] } | null;
}) {
  const problems = report?.problems || [];
  const errors = problems.filter(p => p.level === "error").length;
  const warns = problems.filter(p => p.level === "warn").length;

  const status: "idle" | "done" | "failed" = !report
    ? "idle"
    : report.ok
      ? "done"
      : "failed";

  const title = !report
    ? "校验结果 · 尚未校验"
    : report.ok
      ? `校验结果 · 通过${report.order?.length ? ` · 拓扑 ${report.order.length} 步` : ""}`
      : `校验结果 · ${errors} 错 / ${warns} 警`;

  const logs = !report
    ? ["点「静态校验」后在此列出问题（不跑数据）"]
    : problems.length === 0
      ? ["结构无环、注册通顺、依赖字段齐备、必要参数已设。"]
      : problems.map(p => {
        const mark = p.level === "error" ? "✗" : "!";
        const kind = CODE_LABEL[p.code] || p.code;
        return `${mark} [${kind}] ${p.func || "-"}  ${p.msg}`;
      });

  return (
    <OutputPanel
      title={title}
      status={status}
      className="h-24 max-h-24"
    >
      <div className="space-y-1">
        {logs.map((log, idx) => (
          <div key={idx} className="font-mono text-sm whitespace-pre-wrap">{log}</div>
        ))}
      </div>
    </OutputPanel>
  );
}
