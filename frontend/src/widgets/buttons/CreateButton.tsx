import { Plus } from "lucide-react";
import { Button } from "./Button";

export function CreateButton({ onClick, text = "新建", disabled }: { onClick: () => void, text?: string, disabled?: boolean }) {
  return (
    <Button variant="primary" onClick={onClick} icon={<Plus />} disabled={disabled}>
      {text}
    </Button>
  );
}