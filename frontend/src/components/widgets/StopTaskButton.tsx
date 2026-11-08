import { Square } from "lucide-react";
import { Button } from "./Button";

interface StopTaskButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function StopTaskButton({ onClick, disabled }: StopTaskButtonProps) {
  return (
    <Button 
      variant="secondary" 
      onClick={onClick} 
      disabled={disabled}
      icon={<Square className="fill-current" />}
    >
      中止
    </Button>
  );
}
