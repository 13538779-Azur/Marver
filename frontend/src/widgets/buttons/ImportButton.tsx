import { Upload } from "lucide-react";
import { Button } from "./Button";

export function ImportButton({ onClick, text = "导入", disabled, loading }: { onClick: () => void, text?: string, disabled?: boolean, loading?: boolean }) {
  return (
    <Button variant="secondary" onClick={onClick} icon={<Upload />} disabled={disabled || loading}>
      {loading ? "导入中..." : text}
    </Button>
  );
}