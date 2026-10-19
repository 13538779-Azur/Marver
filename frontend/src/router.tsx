import { Suspense, lazy, type ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import { Layout } from "@/components/layout/Layout";

const Agent = lazy(() => import("@/pages/Agent").then((m) => ({ default: m.Agent })));
const RunDetail = lazy(() =>
  import("@/pages/RunDetail").then((m) => ({ default: m.RunDetail })),
);
const Compare = lazy(() =>
  import("@/pages/Compare").then((m) => ({ default: m.Compare })),
);
const Settings = lazy(() =>
  import("@/pages/Settings").then((m) => ({ default: m.Settings })),
);
const Runtime = lazy(() =>
  import("@/pages/Runtime").then((m) => ({ default: m.Runtime })),
);
const Scheduled = lazy(() =>
  import("@/pages/Scheduled").then((m) => ({ default: m.Scheduled })),
);
const Reports = lazy(() =>
  import("@/pages/Reports").then((m) => ({ default: m.Reports })),
);
const Portfolio = lazy(() =>
  import("@/pages/Portfolio").then((m) => ({ default: m.Portfolio })),
);
const Correlation = lazy(() =>
  import("@/pages/Correlation").then((m) => ({ default: m.Correlation })),
);
const AlphaZoo = lazy(() =>
  import("@/pages/AlphaZoo").then((m) => ({ default: m.AlphaZoo })),
);
const OptionsLab = lazy(() =>
  import("@/pages/OptionsLab").then((m) => ({ default: m.OptionsLab })),
);

const Watch = lazy(() => import("@/pages/Watch").then((m) => ({ default: m.Watch })));
const Backtest = lazy(() => import("@/pages/Backtest").then((m) => ({ default: m.Backtest })));
const SampleInput = lazy(() => import("@/pages/SampleInput").then((m) => ({ default: m.SampleInput })));
const Predict = lazy(() => import("@/pages/Predict").then((m) => ({ default: m.Predict })));
const Trade = lazy(() => import("@/pages/Trade").then((m) => ({ default: m.Trade })));
const Strategy = lazy(() => import("@/pages/Strategy").then((m) => ({ default: m.Strategy })));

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

      // 回测研究
      { path: "/sample_input", element: wrap(SampleInput) },
      { path: "/backtest", element: wrap(Backtest) },
      { path: "/predict", element: wrap(Predict) },

      // 实盘交易
      { path: "/trade", element: wrap(Trade) },
      { path: "/trade/vnpy", element: wrap(Runtime) },
      { path: "/trade/scheduled", element: wrap(Scheduled) },
      { path: "/trade/reports", element: wrap(Reports) },
      { path: "/trade/portfolio", element: wrap(Portfolio) },

      // 策略管理
      { path: "/strategy", element: wrap(Strategy) },
      { path: "/strategy/factors", element: wrap(Strategy) },
      { path: "/strategy/eval", element: wrap(Strategy) },
      { path: "/strategy/builtin", element: wrap(Strategy) },
      { path: "/strategy/predict", element: wrap(Strategy) },

      // 系统设置
      { path: "/settings", element: wrap(Settings) },
      { path: "/settings/rules", element: wrap(Settings) },
      { path: "/settings/engine", element: wrap(Settings) },
      { path: "/settings/data", element: wrap(Settings) },
      { path: "/settings/other", element: wrap(Settings) },

      // 旧路径（保留，别删）
      { path: "/runtime", element: wrap(Runtime) },
      { path: "/scheduled", element: wrap(Scheduled) },
      { path: "/reports", element: wrap(Reports) },
      { path: "/portfolio", element: wrap(Portfolio) },

      // 其他既有路由（不动）
      { path: "/runs/:runId", element: wrap(RunDetail) },
      { path: "/compare", element: wrap(Compare) },
      { path: "/correlation", element: wrap(Correlation) },
      { path: "/options", element: wrap(OptionsLab) },
      { path: "/alpha-zoo", element: wrap(AlphaZoo) },
      { path: "/alpha-zoo/bench", element: wrap(AlphaZoo) },
      { path: "/alpha-zoo/compare", element: wrap(AlphaZoo) },
      { path: "/alpha-zoo/:alphaId", element: wrap(AlphaZoo) },
    ],
  },
]);