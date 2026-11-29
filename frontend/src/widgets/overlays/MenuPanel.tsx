/**
 * overlays/MenuPanel.tsx —— 右键 / 浮层菜单标准件。
 *
 * 只做：定位到鼠标坐标、渲染菜单项、点击外部或 Esc 关闭。
 * 菜单项样式只此一份（item item-block hover），SetAs 与页面右键都复用它。
 */
import { useEffect, useRef } from "react";
import { Button } from "../buttons/Button";
import { Panel } from "@/containers/Panel";

export type MenuItem = {
  value: string;
  label: string;
  icon?: React.ReactNode;
};

export function MenuPanel({
  x,
  y,
  items,
  onSelect,
  onClose,
}: {
  x: number;
  y: number;
  items: MenuItem[];
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const close = () => closeRef.current();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    /* 延到下一拍再挂：避免把打开菜单的那次右键/点击当成「点在外面」 */
    const id = window.setTimeout(() => {
      window.addEventListener("click", close);
      window.addEventListener("contextmenu", close);
      window.addEventListener("keydown", onKey);
      document.addEventListener("mousedown", onDown);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, []);

  return (
    <Panel
      ref={ref}
      placement="floating"
      size="sm"
      pad="tight"
      style={{ left: x, top: y }}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
    >
      {items.length === 0 && <div className="item text-muted-foreground">无可执行动作</div>}
      {items.map(it => (
        <Button
          key={it.value}
          variant="ghost"
          className="item item-block hover"
          icon={it.icon}
          onClick={() => {
            onSelect(it.value);
            onClose();
          }}
        >
          <span className="truncate">{it.label}</span>
        </Button>
      ))}
    </Panel>
  );
}
