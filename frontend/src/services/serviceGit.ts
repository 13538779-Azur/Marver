/**
 * services/serviceGit.ts —— Git 域出口（对应 infra/api/api_git.py）
 *
 * role: 提交记录 / 工作区改动 / 执行提交
 * not_do: 不拼提交信息、不做 diff 渲染（在页面）
 * surface: fetchGitLogs(lastHash?) · fetchWorktreeDiff() · executeGitCommit(lastHash?, message?)
 */
import { request } from "../apiClient";

const B = "/api/git";

export const serviceGit = {
  fetchGitLogs: (lastHash = "") =>
    request<any>(lastHash ? `${B}/log?last_hash=${encodeURIComponent(lastHash)}` : `${B}/log`, { raw: true }),
  fetchWorktreeDiff: () => request<any>(`${B}/diff`, { raw: true }),
  executeGitCommit: (lastHash = "", message = "") =>
    request<any>(`${B}/execute`, { method: "POST", body: { last_hash: lastHash, message }, raw: true }),
};
