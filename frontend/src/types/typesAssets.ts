// types/typesAssets.ts — 资产域（架构树 / 扫描事实）的类型真值
// 来源：GET /api/assets/architect、GET /api/assets/nodes

export type AssetProblem = {
  line?: number;
  code?: string;
  level?: "warn" | "error";
  msg: string;
};

export type AssetSummary = { files: number; functions: number; errors: number };

export type AssetTreeNode = {
  name: string;
  type: "directory" | "file" | "function" | "problem_group";
  children?: AssetTreeNode[];
  path?: string;
  status?: "ok" | "warn" | "fail";
  problems?: AssetProblem[];
  role?: string;
  not_do?: string;
  surface?: string;
  debt?: string;
  slot?: string;
  is_node?: boolean;
  contract?: Record<string, unknown>;
};
