import { useEffect, useRef, useState } from "react";
import { Button } from "../buttons/Button";
import { Panel } from "@/containers/Panel";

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
    <div onContextMenu={handleContextMenu} className={`relative w-full ${(pos || isActive) ? pickedClassName : ""}`}>
      {children}
      {pos && (
        <Panel
          ref={menuRef}
          placement="floating"
          size="sm"
          pad="tight"
          style={{ left: pos.x, top: pos.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {options.length === 0 && (
            <div className="item text-muted-foreground">无可执行动作</div>
          )}
          {options.map((opt) => (
            <Button
              key={opt.value}
              variant="ghost"
              className="item item-block hover"
              icon={opt.icon}
              onClick={() => {
                onSelect(opt.value);
                setPos(null);
              }}
            >
              <span className="truncate">{opt.label}</span>
            </Button>
          ))}
        </Panel>
      )}
    </div>
  );
}
