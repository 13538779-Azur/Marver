import { ShieldAlert, ChevronRight, ChevronLeft } from "lucide-react";
import { useState } from "react";

export function EvalAxis({ formData, handleChange, config, onSave, onEditingChange }: { formData: any, handleChange: any, config: any, onSave?: () => void, onEditingChange?: (isEditing: boolean) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [tempData, setTempData] = useState<any>({});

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

  const handleEditClick = () => {
    setTempData({
      [config.minEdgeKey]: formData[config.minEdgeKey] ?? 0,
      [config.minCoreKey]: formData[config.minCoreKey] ?? 0,
      [config.maxCoreKey]: formData[config.maxCoreKey] ?? 100,
      [config.maxEdgeKey]: formData[config.maxEdgeKey] ?? 100,
    });
    setIsEditing(true);
    if (onEditingChange) onEditingChange(true);
  };

  const handleApply = () => {
    // 1. 写入本地 formData
    Object.keys(tempData).forEach(key => {
      handleChange(key, tempData[key]);
    });
    // 2. 退出编辑态
    setIsEditing(false);
    if (onEditingChange) onEditingChange(false);
    // 3. 调用外部保存模块 (这里需要稍微异步一下，等 state 更新后触发全局保存)
    setTimeout(() => {
      if (onSave) onSave();
    }, 100);
  };

  const handleCancel = () => {
    setIsEditing(false);
    if (onEditingChange) onEditingChange(false);
  };

  return (
    <div className="border border-blue-500/30 bg-blue-500/5 rounded-lg mb-6">
      
      {/* 折叠态 (极简视图) */}
      {!isEditing ? (
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-blue-500">
              <ShieldAlert className="w-4 h-4" />
              {config.label}
            </div>
            <button 
              onClick={handleEditClick}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              设置 <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          
          {/* 数轴上移，高度减为 1.5 (约 6px，更精致) */}
          <div className="relative mt-1">
            <div className="relative text-[11px] text-muted-foreground font-mono h-4 mb-1 w-full">
              <span className="absolute text-muted-foreground/60 font-bold" style={{ left: `10%`, transform: 'translateX(-50%)' }}>{minEdge}</span>
              <span className="absolute text-muted-foreground" style={{ left: `${minCorePct}%`, transform: 'translateX(-50%)' }}>{minCore}</span>
              <span className="absolute text-muted-foreground" style={{ left: `${maxCorePct}%`, transform: 'translateX(-50%)' }}>{maxCore}</span>
              <span className="absolute text-muted-foreground/60 font-bold" style={{ left: `90%`, transform: 'translateX(-50%)' }}>{maxEdge}</span>
            </div>
            
            <div className="relative h-1 w-full flex rounded-full overflow-hidden bg-muted/40">
              <div className="absolute h-full bg-muted-foreground/20" style={{ left: '0%', width: '10%' }} />
              <div className="absolute h-full bg-blue-500/40" style={{ left: '10%', width: `${minCorePct - 10}%` }} />
              <div className="absolute h-full bg-green-500/90" style={{ left: `${minCorePct}%`, width: `${maxCorePct - minCorePct}%` }} />
              <div className="absolute h-full bg-blue-500/40" style={{ left: `${maxCorePct}%`, width: `${90 - maxCorePct}%` }} />
              <div className="absolute h-full bg-muted-foreground/20" style={{ left: '90%', width: '10%' }} />
            </div>
          </div>
        </div>
      ) : (
        
        /* 展开态 (弹窗/内联卡片) - 保持同样的蓝色背景和边框 */
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-blue-500">
              <ShieldAlert className="w-4 h-4" />
              {config.label}
            </div>
            <button 
              onClick={handleCancel}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> 取消
            </button>
          </div>
          
          <div className="space-y-4 mb-6 mt-6">
            {[
              { label: "Min Edge", key: config.minEdgeKey },
              { label: "Min Core", key: config.minCoreKey },
              { label: "Max Core", key: config.maxCoreKey },
              { label: "Max Edge", key: config.maxEdgeKey },
            ].map(item => (
              <div key={item.key} className="flex items-center gap-4">
                <label className="text-sm text-muted-foreground w-24 shrink-0">{item.label}</label>
                <input 
                  type="number" 
                  value={tempData[item.key] ?? ""} 
                  onChange={(e) => setTempData({ ...tempData, [item.key]: parseFloat(e.target.value) })}
                  className="w-full h-9 px-3 bg-background border border-border/50 rounded-md text-foreground text-sm outline-none focus:border-primary/50 transition-colors" 
                />
              </div>
            ))}
          </div>
          
          <div className="flex justify-end mt-4">
            <button 
              onClick={handleApply}
              className="px-6 py-1.5 bg-blue-500 text-white text-sm font-medium rounded hover:bg-blue-600 transition-colors shadow-sm"
            >
              保存参数
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
