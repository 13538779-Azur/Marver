/**
 * inputs/InlineEdit.tsx —— 就地编辑标准件（纯文字 + 光标，无外框）。
 *
 * 只做：进入时聚焦并全选原文；Enter 提交、Esc 取消、焦点移出取消。
 * 不做：内联校验、持久化（提交后的保存由调用方做）。
 */
import { useEffect, useRef } from "react";

export function InlineEdit({
  value,
  onCommit,
  onCancel,
  className = "",
}: {
  value: string;
  onCommit: (v: string) => void;
  onCancel: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = value;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [value]);

  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label="就地编辑"
      className={"outline-none " + className}
      onClick={e => e.stopPropagation()}
      onDoubleClick={e => e.stopPropagation()}
      onKeyDown={e => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit((e.currentTarget.textContent || "").trim());
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onCancel();
      }}
    />
  );
}
