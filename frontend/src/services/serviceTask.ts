/**
 * services/serviceTask.ts —— 任务板域出口（对应 infra/api/api_task.py）
 *
 * role: 当前任务状态 / 任务要求板
 * not_do: 不做 markdown 渲染、不做自动保存节流（在 hook）
 * surface: fetchActiveTaskState · updateActiveTaskState · fetchTaskBoard · setCurrentTask · saveTaskBoard
 * debt: 全部 raw:true，调用方按 d.status / d.data 读信封
 */
import { request } from "../apiClient";

const B = "/api";

export const serviceTask = {
  fetchActiveTaskState: () =>
    request<any>(`${B}/assets/tasks?t=${Date.now()}`, { raw: true }),
  updateActiveTaskState: (action: string, path: string, node?: any) =>
    request<any>(`${B}/assets/tasks`, { method: "POST", body: { action, path, node }, raw: true }),
  fetchTaskBoard: () => request<any>(`${B}/task-board`, { raw: true }),
  setCurrentTask: (lineContent: string) =>
    request<any>(`${B}/task-board/set-current-task`, {
      method: "POST", body: { line_content: lineContent }, raw: true,
    }),
  saveTaskBoard: (data: any) =>
    request<any>(`${B}/task-board`, { method: "POST", body: data, raw: true }),
};
