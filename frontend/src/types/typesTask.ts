// types/typesTask.ts — 任务板域的类型真值（对应 infra/api/api_task.py）
// 来源：GET /api/assets/tasks 的 data 为 Record<任务名, TaskState>

export type TaskState = {
  role: "main" | "related" | "memo";
  level: "file" | "module" | "task";
  status: "modifying" | "hung" | "smoking" | "done";
  group_id?: string;
};

export type TaskData = Record<string, TaskState>;
