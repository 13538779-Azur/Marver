import { useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, CircleAlert, TriangleAlert } from "lucide-react";

export type Problem = {
  level: "error" | "warn";
  func?: string | null;
  code: string;      // structure / registry / type / emit / depend / params
  msg: string;
};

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
  onPick,
}: {
  report?: { ok?: boolean; order?: string[]; problems?: Problem[] } | null;
  onPick?: (func?: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const problems = report?.problems || [];
  const errors = problems.filter(p => p.level === "error");
  const warns = problems.filter(p => p.level === "warn");
  const passed = report?.ok === true;
  const empty = !report;

  return (
    <div className={`mt-4 bg-[#1e1e1e] border border-border/50 rounded-xl shrink-0 ${open ? "flex-1 min-h-[160px]" : "h-10"} flex flex-col`}>
      <div
        className="px-4 h-10 flex items-center justify-between border-b border-[#333] cursor-pointer hover:bg-[#252525]"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-3 text-xs">
          <span className="font-bold text-white">校验结果</span>
          {empty ? (
            <span className="text-[#64748b]">尚未校验</span>
          ) : passed ? (
            <span className="text-green-500 flex items-center gap-1">
              <CircleCheck className="w-3 h-3" /> 通过{report?.order?.length ? ` · 拓扑 ${report.order.join(" → ")}` : ""}
            </span>
          ) : (
            <span className="text-red-500 flex items-center gap-1">
              <CircleAlert className="w-3 h-3" /> {errors.length} 错 / {warns.length} 警
            </span>
          )}
        </div>
        {open ? <ChevronDown className="icon" /> : <ChevronUp className="icon" />}
      </div>

      {open && (
        <div className="flex-1 p-3 overflow-y-auto text-xs font-mono">
          {empty ? (
            <div className="text-[#64748b]">点“静态校验”后在这里列出问题。</div>
          ) : problems.length === 0 ? (
            <div className="text-green-500">结构无环、注册通顺、依赖字段齐备、必要参数已设。</div>
          ) : (
            <div className="space-y-1">
              {problems.map((p, i) => (
                <div
                  key={i}
                  onClick={() => onPick?.(p.func ?? null)}
                  className="flex items-start gap-2 cursor-pointer hover:bg-[#252525] rounded px-2 py-1"
                >
                  {p.level === "error"
                    ? <CircleAlert className="w-3 h-3 mt-0.5 text-red-500 shrink-0" />
                    : <TriangleAlert className="w-3 h-3 mt-0.5 text-yellow-500 shrink-0" />}
                  <span className="text-[#64748b] w-16 shrink-0">{CODE_LABEL[p.code] || p.code}</span>
                  <span className="text-white w-44 shrink-0 truncate">{p.func || "-"}</span>
                  <span className={p.level === "error" ? "text-red-400" : "text-yellow-400"}>{p.msg}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
