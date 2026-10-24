import { ShieldAlert } from "lucide-react";

export function EvalAxis({ formData, handleChange, config }: { formData: any, handleChange: any, config: any }) {
  const minEdge = Number(formData[config.minEdgeKey]) || 0;
  const minCore = Number(formData[config.minCoreKey]) || 0;
  const maxCore = Number(formData[config.maxCoreKey]) || 100;
  const maxEdge = Number(formData[config.maxEdgeKey]) || 100;
  
  const getPct = (val: number) => {
    const range = maxEdge - minEdge;
    if (range <= 0) return 50;
    return 10 + ((val - minEdge) / range) * 80;
  };

  const minCorePct = getPct(minCore);
  const maxCorePct = getPct(maxCore);

  const renderInput = (key: string) => (
    <input 
      type="number" 
      value={formData[key] ?? ""} 
      onChange={(e) => handleChange(key, parseFloat(e.target.value))} 
      className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm text-center focus:ring-1 focus:ring-primary outline-none" 
    />
  );

  return (
    <div className="p-5 border border-orange-500/20 rounded-lg bg-orange-500/5 mb-6">
      <div className="flex items-center justify-between mb-5">
        <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" /> 对抗样本边界控制: {config.label}
        </h4>
      </div>
      
      {/* 标准双列参数表单 */}
      <div className="grid grid-cols-2 gap-x-8 gap-y-4 mb-8">
        {/* 第一行：核心区 */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground w-16 text-right shrink-0">核心下限</span>
          {renderInput(config.minCoreKey)}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground w-16 text-right shrink-0">核心上限</span>
          {renderInput(config.maxCoreKey)}
        </div>

        {/* 第二行：边缘区 */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground w-16 text-right shrink-0">边缘下限</span>
          {renderInput(config.minEdgeKey)}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground w-16 text-right shrink-0">边缘上限</span>
          {renderInput(config.maxEdgeKey)}
        </div>
      </div>

      {/* 5段式数轴 (纯视觉反馈) */}
      <div className="relative mt-2">
        <div className="relative text-[10px] text-muted-foreground font-mono h-4 mb-1 w-full">
          <span className="absolute text-gray-500 font-bold" style={{ left: `10%`, transform: 'translateX(-50%)' }}>{minEdge}</span>
          <span className="absolute text-green-500/70" style={{ left: `${minCorePct}%`, transform: 'translateX(-50%)' }}>{minCore}</span>
          <span className="absolute text-green-500/70" style={{ left: `${maxCorePct}%`, transform: 'translateX(-50%)' }}>{maxCore}</span>
          <span className="absolute text-gray-500 font-bold" style={{ left: `90%`, transform: 'translateX(-50%)' }}>{maxEdge}</span>
        </div>
        
        <div className="relative h-2 w-full flex rounded-full overflow-hidden bg-muted/30">
          <div className="absolute h-full bg-gray-500/30" style={{ left: '0%', width: '10%' }} />
          <div className="absolute h-full bg-blue-500/50" style={{ left: '10%', width: `${minCorePct - 10}%` }} />
          <div className="absolute h-full bg-green-500" style={{ left: `${minCorePct}%`, width: `${maxCorePct - minCorePct}%` }} />
          <div className="absolute h-full bg-blue-500/50" style={{ left: `${maxCorePct}%`, width: `${90 - maxCorePct}%` }} />
          <div className="absolute h-full bg-gray-500/30" style={{ left: '90%', width: '10%' }} />
        </div>
      </div>
    </div>
  );
}
