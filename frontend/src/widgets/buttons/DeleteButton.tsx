import { Trash2 } from "lucide-react";
import { Button } from "./Button";

interface DeleteButtonProps {
  onClick: () => void;
  text?: string;
  disabled?: boolean;
  confirming?: boolean; // 是否处于二次确认状态
}

export function DeleteButton({ onClick, text = "删除", disabled, confirming = false }: DeleteButtonProps) {
  return (
    <Button 
      variant={confirming ? "danger" : "secondary"} 
      onClick={onClick} 
      icon={<Trash2 />} 
      disabled={disabled}
    >
      {confirming ? "确认删除" : text}
    </Button>
  );
}