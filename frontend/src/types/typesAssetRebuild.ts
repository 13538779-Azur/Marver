// frontend/src/types/typesAssetRebuild.ts
// AssetRebuild 域全部数据类型契约。跨域引用必须带 AssetRebuild 前缀，禁止裸用。

export type AssetRebuildProblem = {
  line?: number;
  code?: string;
  level?: "warn" | "error";
  msg: string;
};

export type AssetRebuildSummary = {
  files: number;
  functions: number;
  errors: number;
};

export type AssetRebuildTreeNodeData = {
  name: string;
  type: "directory" | "file" | "function";
  children?: AssetRebuildTreeNodeData[];
  path?: string;
  status?: "ok" | "warn" | "fail";
  problems?: AssetRebuildProblem[];
  role?: string;
  not_do?: string;
  surface?: string;
  debt?: string;
  slot?: string;
  is_node?: boolean;
  contract?: Record<string, unknown>;
};

export type AssetRebuildTaskState = {
  role: "main" | "related" | "memo";
  level: "file" | "module" | "task";
  status: "modifying" | "hung" | "smoking" | "done";
  group_id?: string;
};

export type AssetRebuildTaskData = Record<string, AssetRebuildTaskState>;

export type AssetRebuildAsset = {
  category: string;
  file: string;
  func: string;
};

export type AssetRebuildHistoryItem = {
  time: string;
  title: string;
  git_hash: string;
  files: string[];
};

export type AssetRebuildTab = "tree" | "list" | "board";

export type AssetRebuildGitLogItem = {
  hash: string;
  time: string;
  message: string;
  stats: {
    files_changed: number;
    insertions: number;
    deletions: number;
  };
  files: string[];
};
