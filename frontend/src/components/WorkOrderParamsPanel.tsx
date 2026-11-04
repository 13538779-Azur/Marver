import { CheckCircle2 } from "lucide-react";
import { NumberInput, TextInput, FlatTable } from "../shared";

export function WorkOrderParamsPanel({ currentConfig, formData, handleChange, parentNodeObj }: any) {
  // 拍平所有 section 里的 fields
  const sections = currentConfig?.sections || [];
  const allFields: any[] = [];
  sections.forEach((sec: any) => {
    if (sec.fields) {
      allFields.push(...sec.fields.map((f: any) => ({ ...f, sectionTitle: sec.title })));
    }
  });

  if (parentNodeObj) {
    return (
      <div className="p-8 text-center text-muted-foreground bg-muted/10 rounded-lg border border-dashed mt-10">
        <p>当前选中为数据输出项，无参数配置。</p>
      </div>
    );
  }

  if (allFields.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground bg-muted/10 rounded-lg border border-dashed mt-10">
        <p>该步骤暂无参数配置。</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border/50 pb-4">
        <h2 className="text-[16px] font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-primary" /> 参数配置
        </h2>
      </div>
      
      {/* 使用共享的标准表格 */}
      <FlatTable headers={["分组", "参数名称", "参数 Key", "当前值"]}>
        {allFields.map((field) => (
          <tr key={field.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
            <td className="py-2 px-4 text-muted-foreground text-xs">{field.sectionTitle || "默认"}</td>
            <td className="py-2 px-4 font-medium">{field.label || field.key}</td>
            <td className="py-2 px-4">
              {/* 直接用 CodeTag 的样式，或者如果有 CodeTag 也可以替换 */}
              <code className="text-xs font-mono bg-muted/50 px-1.5 py-0.5 rounded text-primary/80">
                {field.key}
              </code>
            </td>
            <td className="py-2 px-4">
              {field.type === "text" ? (
                <TextInput
                  className="w-full max-w-[200px]"
                  value={formData[field.key]}
                  onChange={(val: string) => handleChange(field.key, val)}
                />
              ) : (
                <NumberInput
                  className="w-full max-w-[200px]"
                  step={field.type === "float" ? "0.1" : "1"}
                  value={formData[field.key]}
                  onChange={(val: number) => handleChange(field.key, val)}
                />
              )}
            </td>
          </tr>
        ))}
      </FlatTable>
    </div>
  );
}