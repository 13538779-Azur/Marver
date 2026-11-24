/**
 * SideDrawer —— 页面内左右侧栏（常驻窄条 + 展开抽屉）
 * 关闭时不隐藏，保留 48px 竖条，点击竖条展开；遮罩与 Esc 可收起。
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
      {open && <div className="fixed inset-0 z-30 bg-black/40" onClick={onClose} />}

      <aside
        className={`fixed top-0 bottom-0 z-40 flex flex-col bg-card border-border
          transition-[width] duration-200 ease-out
          ${side === "left" ? "left-0 border-r" : "right-0 border-l"}
          ${open ? width : "w-12"}`}
      >
        {open ? (
          <>
            <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
              <span className="text-xs font-bold text-foreground truncate">{title}</span>
              <button onClick={onClose} className="btn btn-ghost btn-icon" aria-label="收起">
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
