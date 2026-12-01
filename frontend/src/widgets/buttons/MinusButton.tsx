import { Minus } from "lucide-react";
import { IconButton } from "./IconButton";

/** 移除：IconButton 语义封装（−），无文字纯图标方形 */
export function MinusButton({
  onClick, disabled, title = "移除",
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <IconButton onClick={onClick} disabled={disabled} title={title}>
      <Minus />
    </IconButton>
  );
}
