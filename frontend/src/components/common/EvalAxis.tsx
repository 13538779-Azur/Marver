import { ShieldAlert } from "lucide-react";

export function EvalAxis({ formData, handleChange, config }: { formData: any, handleChange: any, config: any }) {
  return (
    <div className="p-5 border border-orange-500/20 rounded-lg bg-orange-500/5 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" /> 对抗样本边界控制: {config.label}
        </h4>
      </div>
      
      <div className="space-y-3 max-w-[320px]">
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm text-muted-foreground shrink-0 w-20">Min Edge</label>
          <input type="number" value={formData[config.minEdgeKey] ?? ""} onChange={(e) => handleChange(config.minEdgeKey, parseFloat(e.target.value))} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm text-muted-foreground shrink-0 w-20">Min Core</label>
          <input type="number" value={formData[config.minCoreKey] ?? ""} onChange={(e) => handleChange(config.minCoreKey, parseFloat(e.target.value))} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm text-muted-foreground shrink-0 w-20">Max Core</label>
          <input type="number" value={formData[config.maxCoreKey] ?? ""} onChange={(e) => handleChange(config.maxCoreKey, parseFloat(e.target.value))} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm text-muted-foreground shrink-0 w-20">Max Edge</label>
          <input type="number" value={formData[config.maxEdgeKey] ?? ""} onChange={(e) => handleChange(config.maxEdgeKey, parseFloat(e.target.value))} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
        </div>
      </div>
    </div>
  );
}
