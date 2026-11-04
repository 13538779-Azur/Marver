import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "./components/layout/Layout";

const LabelParams = lazy(() => import("@/pages/LabelParams").then(m => ({ default: m.LabelParams })));
const SampleProcess = lazy(() => import("@/pages/SampleProcess").then(m => ({ default: m.SampleProcess })));
const WorkOrderEditor = lazy(() => import("@/pages/work_order_ui/index").then(m => ({ default: m.WorkOrderEditor })));
const GlobalParams = lazy(() => import("@/pages/GlobalParams").then(m => ({ default: m.GlobalParams })));
const BehaviorTags = lazy(() => import("@/pages/tags_ui/BehaviorTags").then(m => ({ default: m.BehaviorTags })));
const MacroTags = lazy(() => import("@/pages/tags_ui/MacroTags").then(m => ({ default: m.MacroTags })));
const GraphTest = lazy(() => import("@/pages/GraphTest").then(m => ({ default: m.GraphTest })));
const SyncData = lazy(() => import("@/pages/SyncData").then(m => ({ default: m.SyncData })));

const wrap = (Component: any) => (
  <Layout>
    <Component />
  </Layout>
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/params/work-order" replace />,
  },
  {
    path: "/sample_process",
    element: wrap(SampleProcess),
  },
  {
    path: "/graph_test",
    element: wrap(GraphTest),
  },
  {
    path: "/settings",
    children: [
      { path: "sync", element: wrap(SyncData) },
    ]
  },
  {
    path: "/params",
    children: [
      { path: "work-order", element: wrap(WorkOrderEditor) },
      { path: "label-params", element: wrap(LabelParams) },
      { path: "behavior-tags", element: wrap(BehaviorTags) },
      { path: "macro-tags", element: wrap(MacroTags) },
      { path: "global", element: wrap(GlobalParams) },
    ]
  }
]);
