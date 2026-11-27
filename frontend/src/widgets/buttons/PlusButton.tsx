import { Plus } from "lucide-react";
import { Button } from "./Button";

/** 新增：无文字时是正方形纯图标（+），传 text 时变带文字的胶囊 */
export function PlusButton({
  onClick,
  disabled,
  text,
  title = "新增",
}: {
  onClick: () => void;
  disabled?: boolean;
  text?: string;
  title?: string;
}) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      icon={<Plus />}
      title={text ? undefined : title}
      aria-label={title}
      className={text ? "" : "!p-0 w-8 h-8 inline-flex items-center justify-center"}
    >
      {text}
    </Button>
  );
}
