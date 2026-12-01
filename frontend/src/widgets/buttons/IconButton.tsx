import type { ReactNode } from "react";

/**
 * IconButton —— 图标动作钮（无文字），翻页/折叠/关闭等场景。
 * 只收一个图标子元素，尺寸走令牌。
 */
export function IconButton({
  onClick, disabled, title, children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  children: ReactNode; // 仅图标
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title}
      className="item-cell area-click minh-lg flex items-center justify-center disabled:opacity-50">
      {children}
    </button>
  );
}
