import { Suspense, lazy, type ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { Layout } from "@/components/layout/Layout";

const Agent = lazy(() => import("@/pages/Agent").then((m) => ({ default: m.Agent })));
const Settings = lazy(() =>
  import("@/pages/Settings").then((m) => ({ default: m.Settings })),
);
const Reports = lazy(() =>
  import("@/pages/Reports").then((m) => ({ default: m.Reports })),
);
const Portfolio = lazy(() =>
  import("@/pages/Portfolio").then((m) => ({ default: m.Portfolio })),
);

const Watch = lazy(() => import("@/pages/Watch").then((m) => ({ default: m.Watch })));
const Backtest = lazy(() => import("@/pages/Backtest").then((m) => ({ default: m.Backtest })));
const WorkOrderEditor = lazy(() => import("@/pages/WorkOrderEditor").then((m) => ({ default: m.WorkOrderEditor })));
const SampleInput = lazy(() => import("@/pages/SampleInput").then((m) => ({ default: m.SampleInput })));
const Predict = lazy(() => import("@/pages/Predict").then((m) => ({ default: m.Predict })));
const Trade = lazy(() => import("@/pages/Trade").then((m) => ({ default: m.Trade })));
const GlobalParams = lazy(() => import("@/pages/GlobalParams").then((m) => ({ default: m.GlobalParams })));
const BehaviorTags = lazy(() => import("@/pages/BehaviorTags").then((m) => ({ default: m.BehaviorTags })));
const PipelineParams = lazy(() => import("@/pages/PipelineParams").then((m) => ({ default: m.PipelineParams })));

function PageLoader() {
  return (
    <div className="flex h-[60vh] items-center justify-center text-muted-foreground">
      Loading…
    </div>
  );
}

function wrap(Component: ComponentType) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      // E-Agent
      { path: "/", element: wrap(Agent) },
      { path: "/agent", element: wrap(Agent) },

      // 重点关注
      { path: "/watch", element: wrap(Watch) },
      { path: "/watch/live", element: wrap(Watch) },
      { path: "/watch/cases", element: wrap(Watch) },

      // 策略中心
      { path: "/pre_research", element: wrap(SampleInput) },
      { path: "/params/work-order", element: wrap(WorkOrderEditor) },
      { path: "/params/behavior-tags", element: wrap(BehaviorTags) },
      { path: "/backtest", element: wrap(Backtest) },
      { path: "/predict", element: wrap(Predict) },

      // 实盘交易
      { path: "/trade", element: wrap(Trade) },
      { path: "/trade/vnpy", element: wrap(Trade) }, // 临时用 Trade 替代废弃的 Runtime
      { path: "/trade/scheduled", element: wrap(Trade) }, // 临时用 Trade 替代废弃的 Scheduled
      { path: "/trade/reports", element: wrap(Reports) },
      { path: "/trade/portfolio", element: wrap(Portfolio) },

      // 参数配置
      { path: "/params", element: wrap(GlobalParams) },
      { path: "/params/global", element: wrap(GlobalParams) },
      { path: "/params/pipeline", element: wrap(PipelineParams) },

      // 系统设置
      { path: "/settings", element: wrap(Settings) },
      { path: "/settings/rules", element: wrap(Settings) },
      { path: "/settings/engine", element: wrap(Settings) },
      { path: "/settings/data", element: wrap(Settings) },
      { path: "/settings/other", element: wrap(Settings) },

      // 兜底路由：匹配不到自动回首页
      { path: "*", element: wrap(Agent) },
    ],
  },
]);
