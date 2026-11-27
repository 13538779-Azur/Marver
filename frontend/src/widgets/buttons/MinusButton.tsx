import { Minus } from "lucide-react";
import { Button } from "./Button";

/** 删除：正方形纯图标（-），无文字、无边框 */
export function MinusButton({
  onClick,
  disabled,
  title = "移除",
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      icon={<Minus />}
      title={title}
      aria-label={title}
      className="!p-0 w-8 h-8 inline-flex items-center justify-center"
    />
  );
}
