// types/typesGit.ts — Git 域的类型真值（对应 infra/api/api_git.py）
// 来源：GET /api/git/log 的 data[]

export type GitLogItem = {
  hash: string;
  time: string;
  message: string;
  stats: { files_changed: number; insertions: number; deletions: number };
  files: string[];
};
