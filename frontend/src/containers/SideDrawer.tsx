/**
 * SideDrawer —— 侧栏（纯展示组件）
 * 只负责"窄条 / 展开 / 遮罩 / 动画"，不含业务、不取数、不认识节点或工单。
 * 定位由父级提供：父容器需 position: relative，边界即父容器边界（如画布区）。
 */
import { X } from "lucide-react";
import { useEffect } from "react";

export function SideDrawer({
  open,
  onClose,
  onOpen,
  title,
  icon,
  side = "left",
  width = "w-72",
  children,
}: {
  open: boolean;
  onClose: () => void;
  onOpen?: () => void;
  title: string;
  icon?: React.ReactNode;
  side?: "left" | "right";
  width?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div
          className="absolute inset-0 z-10 bg-background/70"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={`absolute inset-y-0 z-20 flex flex-col bg-card border-border
          transition-[width] duration-200 ease-out
          ${side === "left" ? "left-0 border-r" : "right-0 border-l"}
          ${open ? width : "w-12"}`}
      >
        {open ? (
          <>
            <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
              <span className="text-xs font-bold text-foreground truncate">{title}</span>
              <button
                onClick={onClose}
                className="btn btn-ghost btn-icon"
                aria-label="收起"
              >
                <X className="icon" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">{children}</div>
          </>
        ) : (
          <button
            onClick={onOpen ?? onClose}
            className="flex-1 flex flex-col items-center justify-center gap-2 hover:bg-border/20 transition-colors"
            title={`展开：${title}`}
          >
            <span className="text-muted-foreground">{icon}</span>
            <span
              className="text-[11px] text-muted-foreground tracking-widest"
              style={{ writingMode: "vertical-rl" }}
            >
              {title}
            </span>
          </button>
        )}
      </aside>
    </>
  );
}
