/**
 * selects/SetAs.tsx —— 右键选择：任意块右键弹菜单，选中某项即回调。
 *
 * 只做：捕获右键坐标 + 选中态背景；菜单本体归 overlays/MenuPanel。
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom"; // 👈 引入 Portal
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
  activeClassName = "bg-white/10 rounded-md",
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
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPos(null); };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setPos(null);
    };
    
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    // 👈 删除了 window.addEventListener("contextmenu", close)，避免被当前右键秒关
    document.addEventListener("mousedown", onClickOutside);
    
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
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
    <div onContextMenu={handleContextMenu} className={`w-full ${(pos || isActive) ? activeClassName : ""}`}>
      {children}
      {/* 👈 使用 createPortal 把菜单传送到 document.body，摆脱 ReactFlow 的 transform 坐标系 */}
      {pos && createPortal(
        <div
          ref={menuRef}
          className="fixed z-[9999] min-w-[160px] rounded-lg border border-border bg-popover shadow-lg py-1"
          style={{ left: pos.x, top: pos.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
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
                <StateLight color={opt.light.color} shape={opt.light.shape} size="sm" />
              )}
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}