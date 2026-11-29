/**
 * selects/SetAs.tsx —— 右键选择：任意块右键弹菜单，选中某项即回调。
 *
 * 只做：捕获右键坐标 + 选中态背景；菜单本体归 overlays/MenuPanel。
 */
import { useState } from "react";
import { MenuPanel } from "../overlays/MenuPanel";

export type SetAsOption = {
  value: string;
  label: string;
  icon?: React.ReactNode;
};

export function SetAs({
  options,
  onSelect,
  disabled = false,
  pickedClassName = "picked",
  isActive = false,
  children,
}: {
  options: SetAsOption[];
  onSelect: (value: string) => void;
  disabled?: boolean;
  pickedClassName?: string;
  isActive?: boolean;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    setPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div
      onContextMenu={handleContextMenu}
      className={"relative w-full " + (pos || isActive ? pickedClassName : "")}
    >
      {children}
      {pos && (
        <MenuPanel
          x={pos.x}
          y={pos.y}
          items={options}
          onSelect={onSelect}
          onClose={() => setPos(null)}
        />
      )}
    </div>
  );
}
