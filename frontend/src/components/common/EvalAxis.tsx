import { ShieldAlert } from "lucide-react";

export function EvalAxis({ formData, handleChange, config }: { formData: any, handleChange: any, config: any }) {
  const minEdge = Number(formData[config.minEdgeKey]) || 0;
  const minCore = Number(formData[config.minCoreKey]) || 0;
  const maxCore = Number(formData[config.maxCoreKey]) || 100;
  const maxEdge = Number(formData[config.maxEdgeKey]) || 100;
  
  // 获取当前测试值 (如果有的话，一般配置页没有游标)
  const value = formData[config.valueKey];

  // 计算百分比（主轴固定占中间 80%，即 10% ~ 90%）
  const getPct = (val: number) => {
    const range = maxEdge - minEdge;
    if (range <= 0) return 50;
    return 10 + ((val - minEdge) / range) * 80;
  };

  const minCorePct = getPct(minCore);
  const maxCorePct = getPct(maxCore);

  // 计算游标位置 (如果有值)
  let cursorPct = null;
  let isOver = false;
  let isUnder = false;
  if (value !== undefined && value !== null) {
    isOver = value > maxEdge;
    isUnder = value < minEdge;
    if (isUnder) cursorPct = 5;        // 越界下限：固定在最左侧中间
    else if (isOver) cursorPct = 95;   // 越界上限：固定在最右侧中间
    else cursorPct = getPct(value);    // 正常范围：按比例映射
  }

  return (
    <div className="p-5 border border-orange-500/20 rounded-lg bg-orange-500/5 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" /> 对抗样本边界控制: {config.label}
        </h4>
      </div>
      
      {/* 输入区 (4 行纵向排列) */}
      <div className="flex flex-col space-y-3 mb-8 max-w-[240px]">
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-16">Min Edge</label>
          <input type="number" value={formData[config.minEdgeKey] ?? ""} onChange={(e) => handleChange(config.minEdgeKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-16">Min Core</label>
          <input type="number" value={formData[config.minCoreKey] ?? ""} onChange={(e) => handleChange(config.minCoreKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-16">Max Core</label>
          <input type="number" value={formData[config.maxCoreKey] ?? ""} onChange={(e) => handleChange(config.maxCoreKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-16">Max Edge</label>
          <input type="number" value={formData[config.maxEdgeKey] ?? ""} onChange={(e) => handleChange(config.maxEdgeKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
      </div>

      {/* 5段式数轴 */}
      <div className="relative mt-2">
        {/* 刻度文字 */}
        <div className="relative text-[10px] text-muted-foreground font-mono h-4 mb-1 w-full">
          <span className="absolute text-gray-500 font-bold" style={{ left: `10%`, transform: 'translateX(-50%)' }}>{minEdge}</span>
          <span className="absolute text-green-500/70" style={{ left: `${minCorePct}%`, transform: 'translateX(-50%)' }}>{minCore}</span>
          <span className="absolute text-green-500/70" style={{ left: `${maxCorePct}%`, transform: 'translateX(-50%)' }}>{maxCore}</span>
          <span className="absolute text-gray-500 font-bold" style={{ left: `90%`, transform: 'translateX(-50%)' }}>{maxEdge}</span>
        </div>
        
        {/* 轴体 */}
        <div className="relative h-2 w-full flex rounded-full overflow-hidden bg-muted/30">
          {/* 1. 左侧对抗区 (0~10%) */}
          <div className="absolute h-full bg-gray-500/30" style={{ left: '0%', width: '10%' }} />
          
          {/* 2. 左侧边缘区 (10% ~ MinCore) */}
          <div className="absolute h-full bg-blue-500/50" style={{ left: '10%', width: `${minCorePct - 10}%` }} />
          
          {/* 3. 核心区 (MinCore ~ MaxCore) */}
          <div className="absolute h-full bg-green-500" style={{ left: `${minCorePct}%`, width: `${maxCorePct - minCorePct}%` }} />
          
          {/* 4. 右侧边缘区 (MaxCore ~ 90%) */}
          <div className="absolute h-full bg-blue-500/50" style={{ left: `${maxCorePct}%`, width: `${90 - maxCorePct}%` }} />
          
          {/* 5. 右侧对抗区 (90~100%) */}
          <div className="absolute h-full bg-gray-500/30" style={{ left: '90%', width: '10%' }} />
        </div>

        {/* 游标 (如果在配置页有传值的话) */}
        {cursorPct !== null && (
          <div 
            className={`absolute h-3 w-1 rounded-sm -top-[2px] shadow z-10 ${isOver || isUnder ? "bg-red-500" : "bg-foreground"}`} 
            style={{ left: `calc(${cursorPct}% - 2px)` }} 
          />
        )}
      </div>
    </div>
  );
}
