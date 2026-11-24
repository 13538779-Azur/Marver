import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "@/layouts/Layout";
import TempTest from "@/pages/TempTest";

const LabelParams = lazy(() => import("@/pages/label/LabelParams").then(m => ({ default: m.LabelParams })));
const LabelEditor = lazy(() => import("@/pages/label/LabelEditor").then(m => ({ default: m.LabelEditor })));
const Processing = lazy(() => import("@/pages/processing/Processing").then(m => ({ default: m.Processing })));
const WorkOrderEditor = lazy(() => import("@/pages/work_order/WorkOrder").then(m => ({ default: m.WorkOrderEditor })));
const WorkFlow = lazy(() => import("@/pages/work_flow/WorkFlow").then(m => ({ default: m.WorkFlow })));
const GlobalParams = lazy(() => import("@/pages/system/GlobalParams").then(m => ({ default: m.GlobalParams })));
const SyncData = lazy(() => import("@/pages/syncdata/SyncData").then(m => ({ default: m.SyncData })));
const AssetRegistry = lazy(() => import("@/pages/AssetRegistry").then(m => ({ default: m.AssetRegistry })));
const RallyPreview = lazy(() => import("@/pages/process/RallyPreview").then(m => ({ default: m.RallyPreview })));
const AssetRebuild = lazy(() => import("@/pages/asset_rebuild/AssetRebuild").then(m => ({ default: m.AssetRebuild })));
const TitleSettings = lazy(() => import("@/pages/system/TitleSettings").then(m => ({ default: m.TitleSettings })));
const FrontendCombo = lazy(() => import("@/pages/system/FrontendCombo").then(m => ({ default: m.FrontendCombo })));
const ArchitectTreePage = lazy(() => import("@/pages/architect_tree/ArchitectTreePage").then(m => ({ default: m.ArchitectTreePage })));

const wrap = (Component: any) => (
  <Layout>
    <Component />
  </Layout>
);

export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/run/processing" replace /> },
  {
    path: "/run",
    children: [
      { path: "processing", element: wrap(Processing) },
      { path: "work-order", element: wrap(WorkOrderEditor) },
      { path: "workflow", element: wrap(WorkFlow) },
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
      { path: "title-settings", element: wrap(TitleSettings) },
      { path: "frontend-combo", element: wrap(FrontendCombo) },
      { path: "asset-registry", element: wrap(AssetRegistry) },
      { path: "asset-rebuild", element: wrap(AssetRebuild) },
      { path: "global", element: wrap(GlobalParams) },
    ]
  },
    { path: "/architect-tree", element: wrap(ArchitectTreePage) },
  { path: "/temp-test", element: <TempTest /> }
]);
