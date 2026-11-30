import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Panel } from "@/containers/Panel"; // 👈 引入标准面板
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
  activeClassName = "bg-white/10 rounded-md", // 保留外部传入高亮类的口子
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
      
      {pos && createPortal(
        // 外层包裹层：负责 fixed 定位，把坐标传给 Panel
        <div
          ref={menuRef}
          style={{ position: "fixed", left: pos.x, top: pos.y, zIndex: 9999 }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
        >
          {/* 核心：接入标准面板组件，自带阴影、底色、圆角和边框 */}
          <Panel size="sm" pad="tight">
            {options.length === 0 && (
              <div className="item text-muted-foreground">无可执行动作</div>
            )}
            
            {options.map((opt) => (
              <div
                key={opt.value}
                // 使用标准的 item、块级、悬停反馈类名
                className="item item-block hover"
                onClick={() => {
                  onSelect(opt.value);
                  setPos(null);
                }}
              >
                {opt.light && (
                  <StateLight color={opt.light.color} shape={opt.light.shape} size="sm" />
                )}
                <span className="truncate">{opt.label}</span>
              </div>
            ))}
          </Panel>
        </div>,
        document.body
      )}
    </div>
  );
}