import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "./components/layout/Layout";

const WorkOrderEditor = lazy(() => import("@/pages/WorkOrderEditor").then(m => ({ default: m.WorkOrderEditor })));
const SampleInput = lazy(() => import("@/pages/SampleInput").then(m => ({ default: m.SampleInput })));
const GlobalParams = lazy(() => import("@/pages/GlobalParams").then(m => ({ default: m.GlobalParams })));
const BehaviorTags = lazy(() => import("@/pages/BehaviorTags").then(m => ({ default: m.BehaviorTags })));
const ProbeTags = lazy(() => import("@/pages/ProbeTags").then(m => ({ default: m.ProbeTags })));
const SyncData = lazy(() => import("@/pages/SyncData").then(m => ({ default: m.SyncData })));

const wrap = (Component: any) => (
  <Layout>
    <Component />
  </Layout>
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/strategy/sample-input" replace />,
  },
  {
    path: "/strategy",
    children: [
      { path: "sample-input", element: wrap(SampleInput) },
    ]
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
      { path: "behavior-tags", element: wrap(BehaviorTags) },
      { path: "probe-tags", element: wrap(ProbeTags) },
      { path: "global", element: wrap(GlobalParams) },
    ]
  }
]);
