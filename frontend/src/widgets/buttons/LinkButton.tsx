import { ExternalLink } from "lucide-react";
import { Button } from "./Button";

export function LinkButton({ onClick, text, disabled }: { onClick: () => void, text: string, disabled?: boolean }) {
  return (
    <Button variant="ghost" onClick={onClick} icon={<ExternalLink />} disabled={disabled} className="text-primary hover:bg-primary/10">
      {text}
    </Button>
  );
}