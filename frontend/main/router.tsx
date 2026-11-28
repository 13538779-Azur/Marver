import type { ComponentType, LazyExoticComponent } from "react";
import { createBrowserRouter, Navigate, useRouteError } from "react-router-dom";
import { reportRuntime } from "@/services/serviceTrack";
import { Layout } from "@/layouts/Layout";
import { PAGES } from "@/registry/pageRegistry";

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
      <div className="sans-note text-muted-foreground">页面出错：{msg}（已记入运行台账）</div>
    </div>
  );
}

const wrap = (Component: ComponentType | LazyExoticComponent<ComponentType>) => (
  <Layout>
    <Component />
  </Layout>
);

const pageRoutes = Object.values(PAGES).map(p => ({
  path: p.route,
  element: wrap(p.component),
  errorElement: <RouteError />,
}));

export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/run/processing" replace /> },
  ...pageRoutes,
]);
