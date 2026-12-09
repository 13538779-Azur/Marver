/**
 * CheckReport —— 静态校验反馈区（纯显示）
 * 上行「静态校验 · 工单名 · 通过/未通过」，分割线，下行四项判别逐条列出。
 * 只做分组与呈现，不改校验结果、不跑数据。
 */
import type { Problem } from "@/services/serviceWorkFlow";
export type { Problem };

const GROUPS: { key: string; label: string; codes: string[] }[] = [
  { key: "structure", label: "结构无环", codes: ["structure"] },
  { key: "registry", label: "注册通顺", codes: ["registry", "type"] },
  { key: "depend", label: "依赖字段齐备", codes: ["depend", "emit"] },
  { key: "params", label: "必要参数已设", codes: ["params"] },
];

const MARK = (p: Problem) => (p.level === "error" ? "✗" : "!");

export function CheckReport({
  report,
  name,
}: {
  report?: { ok?: boolean; order?: string[]; problems?: Problem[] } | null;
  name?: string;
}) {
  const problems = report?.problems || [];
  const grouped = new Set(GROUPS.flatMap(g => g.codes));
  const rest = problems.filter(p => !grouped.has(p.code));

  const status = !report ? "尚未校验" : report.ok ? "通过" : "未通过";
  const statusCls = !report ? "text-fg-3" : report.ok ? "text-success" : "text-danger";

  return (
    <div className="px-md">
      <div className="flex items-center justify-between gap-md pt-text pb-text border-b border-border">
        <div className="flex items-center gap-md min-w-0">
          <span className="subtitle">静态校验</span>
          {name && <span className="text-sm text-fg-3 truncate">{name}</span>}
        </div>
        <span className={`text-sm ${statusCls}`}>{status}</span>
      </div>

      <div className="pt-text pb-text space-y-1">
        {!report && <div className="text-sm text-fg-3">点「静态校验」后在此列出结果（不跑数据）</div>}

        {report && GROUPS.map(g => {
          const hit = problems.filter(p => g.codes.includes(p.code));
          return (
            <div key={g.key}>
              <div className="flex items-center gap-md text-sm">
                <span className={hit.length ? "text-danger" : "text-success"}>{hit.length ? "✗" : "✓"}</span>
                <span className="text-fg-3">{g.label}</span>
              </div>
              {hit.map((p, i) => (
                <div key={i} className="pl-md text-xs text-fg-3 whitespace-pre-wrap">{`${MARK(p)} ${p.func || "-"}  ${p.msg}`}</div>
              ))}
            </div>
          );
        })}

        {report && rest.map((p, i) => (
          <div key={i} className="text-xs text-fg-3 whitespace-pre-wrap">{`${MARK(p)} [${p.code}] ${p.func || "-"}  ${p.msg}`}</div>
        ))}
      </div>
    </div>
  );
}
