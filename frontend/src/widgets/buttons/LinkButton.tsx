import { Button } from "./Button";
import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";

interface LinkButtonProps {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export function LinkButton({ children, onClick, disabled }: LinkButtonProps) {
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      icon={<ExternalLink />}
      disabled={disabled}
      className="text-primary [--hover-bg:hsl(var(--primary)/0.1)] [--hover-fg:hsl(var(--primary))]"
    >
      {children}
    </Button>
  );
}
