import { RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function RefreshButton({
  loading,
  onClick,
  text = "刷新"
}: {
  loading: boolean;
  onClick: () => void;
  text?: string;
}) {
  return (
    <Button
      variant="secondary"
      onClick={onClick}
      disabled={loading}
      icon={<RefreshCw className={loading ? "animate-spin" : ""} />}
    >
      {loading ? `${text}中…` : text}
    </Button>
  );
}