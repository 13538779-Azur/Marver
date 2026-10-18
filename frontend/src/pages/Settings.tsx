import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

const fieldClass =
  "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "text-sm font-medium";
const hintClass = "text-xs text-muted-foreground";

function Foldable({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <section className="rounded-lg border bg-card shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-5 py-3 text-left hover:bg-muted/30"
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="text-base font-semibold">{title}</span>
      </button>
      {open && <div className="border-t px-5 py-4 space-y-3">{children}</div>}
    </section>
  );
}

export function Settings() {
  return (
    <div className="p-6 space-y-4 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">系统设置</h1>
        <p className="text-sm text-muted-foreground">
          配置规则、引擎、数据源与 Agent 相关选项。
        </p>
      </div>

      <Foldable title="规则命名">
        <p className={hintClass}>(占位：命名规则 / 计算规则 / 评价规则)</p>
      </Foldable>

      <Foldable title="回测引擎">
        <p className={hintClass}>(占位：backtrader / vectorbt / vnpy / vibe_trading 开关与路径)</p>
      </Foldable>

      <Foldable title="数据导入">
        <p className={hintClass}>(占位：MySQL 连接 / 本地 CSV / 数据表清单)</p>
      </Foldable>

      <Foldable title="其他设置" defaultOpen={false}>
        <div className="space-y-3">
          <Foldable title="本地 API 访问">
            <p className={hintClass}>(占位：服务器 API 密钥)</p>
          </Foldable>
          <Foldable title="LLM 设置">
            <p className={hintClass}>(占位：模型提供商 / API key / 模型名)</p>
          </Foldable>
          <Foldable title="连接">
            <p className={hintClass}>(占位：provider / base_url)</p>
          </Foldable>
          <Foldable title="生成参数">
            <p className={hintClass}>(占位：temperature / timeout / max_retries)</p>
          </Foldable>
          <Foldable title="数据源设置">
            <p className={hintClass}>(占位：Tushare / QVeris / 数据源优先级)</p>
          </Foldable>
        </div>
      </Foldable>
    </div>
  );
}
