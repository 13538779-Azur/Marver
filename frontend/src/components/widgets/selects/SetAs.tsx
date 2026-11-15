// 独立右键菜单组件：在鼠标位置弹出，选项可带状态灯。
import { useEffect, useRef, useState } from "react";
import { StateLight } from "../status/StateLight";

export type SetAsOption = {
  value: string;
  label: string;
  light?: { color: string; shape: "square" | "circle" | "triangle" | "pause" };
};

export function SetAs({
  options,
  onSelect,
  disabled = false,
  activeClassName = "bg-[#2a2d35] rounded-md",// 系统高亮色
  isActive = false,
  children,
}: {
  options: SetAsOption[];
  onSelect: (value: string) => void;
  disabled?: boolean;
  activeClassName?: string;
  isActive?: boolean;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPos(null);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setPos(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", close);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", close);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [pos]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    setPos({ x: e.clientX, y: e.clientY });
  };

  return (
    // 只要 pos 存在（打开了菜单）或者 isActive 为 true（被设为当前任务），就一直保持高亮
    <div onContextMenu={handleContextMenu} className={(pos || isActive) ? activeClassName : ""}>
      {children}
      {pos && (
        <div
          ref={menuRef}
          className="fixed z-50 min-w-[160px] rounded-lg border border-border bg-popover shadow-lg py-1"
          style={{ left: pos.x, top: pos.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {options.length === 0 && (
            <div className="px-3 py-2 text-xs text-[#475569]">无可执行动作</div>
          )}
          {options.map((opt) => (
            <button
              key={opt.value}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-foreground hover:bg-muted/30"
              onClick={() => {
                onSelect(opt.value);
                setPos(null);
              }}
            >
              {opt.light && (
                <StateLight
                  color={opt.light.color}
                  shape={opt.light.shape}
                  size="sm"
                />
              )}
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}