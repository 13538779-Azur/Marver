/**
 * useGitHistory.tsx — Git 记录的显示逻辑容器
 *
 * 输入：AssetRebuildGitLogItem[]
 * 输出：完整 ReactNode（已含空状态与 MultiLineTextArea 容器）
 *
 * 每条记录 = 3 行：
 *   1 primary = item-title(hash) + mono-faint(time)
 *   2 summary = mono-main(摘要)
 *   3 detail  = 文件列表（展开后显示）
 *
 * 展开状态由 MultiLineText 内部管理，本 hook 无状态。
 * 原 GitHistory.tsx / GitHistoryCard.tsx 暂不动，冒烟通过后删除。
 */
import React from "react";
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";

import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";

export function useGitHistory(data: AssetRebuildGitLogItem[]): React.ReactNode {
  if (!data || data.length === 0) {
    return <div className="text-sm text-muted-foreground">暂无记录</div>;
  }

  return (
    <MultiLineTextArea guide={false}>
      {data.map((item) => {
        const hasFiles = !!(item.files && item.files.length > 0);
        return (
          <MultiLineText
            guide={false}
            key={item.hash}
            primary={
              <>
                <span className="item-title">{item.hash}</span>
                <code className="mono-faint">{item.time}</code>
              </>
            }
            summary={<span className="sans-main">{item.message}</span>}
            detail={
              hasFiles ? (
                <div>
                  {item.files.map((file, idx) => (
                    <div
                      key={idx}
                      className="relative flex items-stretch w-full hover:bg-foreground/5 rounded-sm transition-colors min-h-xs"
                    >
                      <div className="flex items-center pl-lg pr-lg text-xs font-mono text-fg-3 truncate">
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