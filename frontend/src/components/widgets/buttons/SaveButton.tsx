import { Save, Loader2 } from "lucide-react";
import { Button } from "./Button";

interface SaveButtonProps {
  isDirty: boolean;  // 编辑区是否有修改
  saving: boolean;   // 是否正在保存
  onClick: () => void;
  text?: string;
}

export function SaveButton({ 
  isDirty, 
  saving, 
  onClick, 
  text = "保存" 
}: SaveButtonProps) {
  
  // 2. 保存中（Saving）：按钮变灰，不可点击
  if (saving) {
    return (
      <Button variant="secondary" icon={<Loader2 className="animate-spin" />} disabled>
        保存中...
      </Button>
    );
  }

  // 3. 保存完成（或初始未修改）：按钮保持灰，不可点击
  if (!isDirty) {
    return (
      <Button variant="secondary" disabled>
        已保存
      </Button>
    );
  }

  // 1. Idle（空闲/可点击）：有修改，可点击保存
  return (
    <Button variant="primary" onClick={onClick} icon={<Save />}>
      {text}
    </Button>
  );
}