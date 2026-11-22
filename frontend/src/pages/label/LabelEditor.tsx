import { PageHeader } from "../../containers/PageHeader";
import { useState, useEffect } from "react";
import { GitMerge } from "lucide-react";
import { RuleBuilder } from "./RuleBuilder";
import { uiText } from "@/layouts/uiText";

export function LabelEditor() {
  const [groups, setGroups] = useState<any[]>([]);
  const [labels, setLabels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/module_config/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success") {
          setGroups(data.payload?.groups || []);
          setLabels(data.payload?.labels || []);
        }
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-10">加载中...</div>;

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <PageHeader title={uiText.pages.labelEditor.title} />
      <RuleBuilder 
        groups={groups} 
        existingLabels={labels}
        onSave={async (rule, labelName, labelKey, groupName) => {
          const newLabel = { key: labelKey, display_name: labelName, group: groupName, rule: rule };
          const newLabels = [...labels, newLabel];
          setLabels(newLabels);
          
          await fetch("/api/module_config/label_params", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ payload: { groups, labels: newLabels } })
          });
        }} 
      />
    </div>
  );
}
