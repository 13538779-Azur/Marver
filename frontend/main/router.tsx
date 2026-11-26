import { lazy } from "react";
import { createBrowserRouter, Navigate, useRouteError } from "react-router-dom";
import { reportRuntime } from "@/services/serviceTrack";
import { Layout } from "@/layouts/Layout";
import TempTest from "@/pages/TempTest";

const LabelDefine = lazy(() => import("@/pages/label_def/LabelDefine").then(m => ({ default: m.LabelDefine })));
const LabelEdit = lazy(() => import("@/pages/label_def/LabelEdit").then(m => ({ default: m.LabelEdit })));
const Processing = lazy(() => import("@/pages/processing/Processing").then(m => ({ default: m.Processing })));
const WorkFlow = lazy(() => import("@/pages/work_flow/WorkFlow").then(m => ({ default: m.WorkFlow })));
const GlobalParams = lazy(() => import("@/pages/system/GlobalParams").then(m => ({ default: m.GlobalParams })));
const SyncData = lazy(() => import("@/pages/syncdata/SyncData").then(m => ({ default: m.SyncData })));
const AssetRegistry = lazy(() => import("@/pages/AssetRegistry").then(m => ({ default: m.AssetRegistry })));
const RallyPreview = lazy(() => import("@/pages/process/RallyPreview").then(m => ({ default: m.RallyPreview })));
const AssetRebuild = lazy(() => import("@/pages/asset_rebuild/AssetRebuild").then(m => ({ default: m.AssetRebuild })));
const TitleSettings = lazy(() => import("@/layouts/TitleSettings").then(m => ({ default: m.TitleSettings })));
const ArchitectTreePage = lazy(() => import("@/pages/architect_tree/ArchitectTreePage").then(m => ({ default: m.ArchitectTreePage })));

const TrackLogPage = lazy(() => import("@/pages/track_log/TrackLog").then(m => ({ default: m.TrackLog })));

const routeReported = new Set<string>();

function RouteError() {
  const err = useRouteError() as any;
  const msg = String(err?.statusText || err?.message || err || "未知错误");
  if (!routeReported.has(msg)) {
    routeReported.add(msg);
    reportRuntime("route.error", err);
  }
  return (
    <div className="page">
      <div className="type-meta text-muted-foreground">页面出错：{msg}（已记入运行台账）</div>
    </div>
  );
}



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
      { path: "workflow", element: wrap(WorkFlow) },
    ]
  },
  {
    path: "/labels",
    children: [
      { path: "define", element: wrap(LabelDefine) },
      { path: "edit", element: wrap(LabelEdit) },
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
    errorElement: <RouteError />,
    children: [
      { path: "sync", element: wrap(SyncData) },
      { path: "title-settings", element: wrap(TitleSettings) },
      { path: "track-log", element: wrap(TrackLogPage) },
      { path: "asset-registry", element: wrap(AssetRegistry) },
      { path: "asset-rebuild", element: wrap(AssetRebuild) },
      { path: "global", element: wrap(GlobalParams) },
    ]
  },
    { path: "/architect-tree", element: wrap(ArchitectTreePage) },
  { path: "/temp-test", element: <TempTest /> }
]);
