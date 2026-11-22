/**
 * useGitHistory.tsx — Git 记录的显示逻辑容器
 *
 * 输入：AssetRebuildGitLogItem[]
 * 输出：完整 ReactNode（已含空状态与 MultiLineTextArea 容器）
 *
 * 每条记录 = 3 行：
 *   1 primary = ItemTitle(hash) + CodeFaint(time)
 *   2 summary = CodeMain(摘要)
 *   3 detail  = 文件列表（展开后显示）
 *
 * 展开状态由 MultiLineText 内部管理，本 hook 无状态。
 * 原 GitHistory.tsx / GitHistoryCard.tsx 暂不动，冒烟通过后删除。
 */
import React from "react";
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { ItemTitle, CodeFaint, CodeMain } from "../../../../main/config/typography";
import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";

export function useGitHistory(data: AssetRebuildGitLogItem[]): React.ReactNode {
  if (!data || data.length === 0) {
    return <div className="text-sm text-muted-foreground">暂无记录</div>;
  }

  return (
    <MultiLineTextArea>
      {data.map((item) => {
        const hasFiles = !!(item.files && item.files.length > 0);
        return (
          <MultiLineText
            key={item.hash}
            primary={
              <>
                <ItemTitle>{item.hash}</ItemTitle>
                <CodeFaint>{item.time}</CodeFaint>
              </>
            }
            summary={
              <CodeMain>
                {item.stats.files_changed} files changed,{" "}
                {item.stats.insertions} insertions(+),{" "}
                {item.stats.deletions} deletions(-)
              </CodeMain>
            }
            detail={
              hasFiles ? (
                <div>
                  {item.files.map((file, idx) => (
                    <div
                      key={idx}
                      className="relative flex items-stretch w-full hover:bg-foreground/5 rounded transition-colors min-h-[24px]"
                    >
                      <div className="relative shrink-0 w-[40px]">
                        <div className="absolute top-0 bottom-0 w-px bg-border/60 left-[30px]" />
                      </div>
                      <div className="flex items-center px-2 text-sm font-mono text-muted-foreground truncate">
                        {file}
                      </div>
                    </div>
                  ))}
                </div>
              ) : undefined
            }
          />
        );
      })}
    </MultiLineTextArea>
  );
}