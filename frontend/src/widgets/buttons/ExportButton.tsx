import { Download } from "lucide-react";
import { Button } from "./Button";

export function ExportButton({
  disabled,
  onClick,
  text = "导出修改方案",
}: {
  disabled: boolean;
  onClick: () => void;
  text?: string;
}) {
  return (
    <Button
      variant="primary"
      icon={<Download />}
      disabled={disabled}
      onClick={onClick}
    >
      {text}
    </Button>
  );
}