import { Plus } from "lucide-react";
import { IconButton } from "./IconButton";

/** 新增：IconButton 语义封装（+），无文字纯图标方形 */
export function PlusButton({
  onClick, disabled, title = "新增",
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <IconButton onClick={onClick} disabled={disabled} title={title}>
      <Plus />
    </IconButton>
  );
}
