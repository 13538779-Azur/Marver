import { Save } from "lucide-react";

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
  return (
    <button
      onClick={onClick}
      disabled={saving || !isDirty}
      className={`flex items-center gap-2 px-6 py-2 text-sm font-medium rounded-md transition-all ${
        isDirty && !saving
          ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm cursor-pointer"
          : "bg-muted text-muted-foreground cursor-not-allowed"
      }`}
    >
      <Save className="w-4 h-4" />
      {saving ? "保存中..." : isDirty ? text : "已保存"}
    </button>
  );
}
