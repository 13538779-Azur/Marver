import { Save, Loader2 } from "lucide-react";
import { Button } from "./Button";

export function SaveButton({ 
  isDirty, 
  saving, 
  onClick, 
  text = "保存配置"
}: { 
  isDirty: boolean, 
  saving: boolean, 
  onClick: () => void, 
  text?: string
}) {
  if (saving) {
    return (
      <Button variant="secondary" icon={<Loader2 className="animate-spin" />} disabled>
        保存中...
      </Button>
    );
  }

  if (!isDirty) {
    return (
      <Button variant="secondary" disabled>
        已保存
      </Button>
    );
  }

  return (
    <Button variant="primary" onClick={onClick} icon={<Save />}>
      {text}
    </Button>
  );
}
