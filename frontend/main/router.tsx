import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "@/layouts/Layout";

const LabelParams = lazy(() => import("@/pages/label/LabelParams").then(m => ({ default: m.LabelParams })));
const LabelEditor = lazy(() => import("@/pages/label/LabelEditor").then(m => ({ default: m.LabelEditor })));
const SampleProcess = lazy(() => import("@/pages/process/SampleProcess").then(m => ({ default: m.SampleProcess })));
const WorkOrderEditor = lazy(() => import("@/pages/work_order/WorkOrder").then(m => ({ default: m.WorkOrderEditor })));
const GlobalParams = lazy(() => import("@/pages/system/GlobalParams").then(m => ({ default: m.GlobalParams })));
const SyncData = lazy(() => import("@/pages/system/SyncData").then(m => ({ default: m.SyncData })));
const AssetRegistry = lazy(() => import("@/pages/AssetRegistry").then(m => ({ default: m.AssetRegistry })));
const AssetScan = lazy(() => import("@/pages/asset/AssetScan").then(m => ({ default: m.AssetScan })));
const AssetRebuild = lazy(() => import("@/pages/AssetRebuild").then(m => ({ default: m.AssetRebuild })));
const TaskBoard = lazy(() => import("@/pages/asset/TaskBoard").then(m => ({ default: m.TaskBoard })));
const RallyPreview = lazy(() => import("@/pages/process/RallyPreview").then(m => ({ default: m.RallyPreview })));

const wrap = (Component: any) => (
  <Layout>
    <Component />
  </Layout>
);

export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/run/sample_process" replace /> },
  {
    path: "/run",
    children: [
      { path: "sample_process", element: wrap(SampleProcess) },
      { path: "work-order", element: wrap(WorkOrderEditor) },
    ]
  },
  {
    path: "/labels",
    children: [
      { path: "params", element: wrap(LabelParams) },
      { path: "editor", element: wrap(LabelEditor) },
    ]
  },
  {
    path: "/preview",
    children: [
      { path: "rally", element: wrap(RallyPreview) },
    ]
  },
  {
    path: "/settings",
    children: [
      { path: "sync", element: wrap(SyncData) },
      { path: "asset-registry", element: wrap(AssetRegistry) },
      { path: "asset-scan", element: wrap(AssetScan) },
      { path: "task-board", element: wrap(TaskBoard) },
      { path: "global", element: wrap(GlobalParams) },
    ]
  }
  ,{
    path: "/tmp",
    children: [
      { path: "asset-rebuild", element: wrap(AssetRebuild) },
    ]
  }
]);