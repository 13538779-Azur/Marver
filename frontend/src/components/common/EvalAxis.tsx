import { ShieldAlert, ChevronRight, ChevronLeft } from "lucide-react";
import { useState } from "react";

export function EvalAxis({ formData, handleChange, config }: { formData: any, handleChange: any, config: any }) {
  const [isEditing, setIsEditing] = useState(false);
  
  // 本地暂存数据，点击“保存参数”才应用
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
    // 进入编辑态时，同步当前值
    setTempData({
      [config.minEdgeKey]: formData[config.minEdgeKey] ?? 0,
      [config.minCoreKey]: formData[config.minCoreKey] ?? 0,
      [config.maxCoreKey]: formData[config.maxCoreKey] ?? 100,
      [config.maxEdgeKey]: formData[config.maxEdgeKey] ?? 100,
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    // 批量保存本地暂存的数据
    Object.keys(tempData).forEach(key => {
      handleChange(key, tempData[key]);
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  return (
    <div className={`border transition-colors duration-300 rounded-lg mb-6 ${isEditing ? "border-orange-500 bg-muted/5" : "border-border/50 bg-card"}`}>
      
      {/* 折叠态（草图 1 & 3） */}
      {!isEditing ? (
        <div className="p-4">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2 text-[15px] font-bold text-foreground">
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
          
          {/* 数轴展示 */}
          <div className="relative mt-2">
            <div className="relative text-[12px] text-muted-foreground font-mono h-5 mb-1 w-full">
              <span className="absolute text-gray-400 font-bold" style={{ left: `10%`, transform: 'translateX(-50%)' }}>{minEdge}</span>
              <span className="absolute text-green-500" style={{ left: `${minCorePct}%`, transform: 'translateX(-50%)' }}>{minCore}</span>
              <span className="absolute text-green-500" style={{ left: `${maxCorePct}%`, transform: 'translateX(-50%)' }}>{maxCore}</span>
              <span className="absolute text-gray-400 font-bold" style={{ left: `90%`, transform: 'translateX(-50%)' }}>{maxEdge}</span>
            </div>
            
            <div className="relative h-2 w-full flex rounded-full overflow-hidden bg-muted/20">
              <div className="absolute h-full bg-gray-500/20" style={{ left: '0%', width: '10%' }} />
              <div className="absolute h-full bg-blue-500/40" style={{ left: '10%', width: `${minCorePct - 10}%` }} />
              <div className="absolute h-full bg-green-500" style={{ left: `${minCorePct}%`, width: `${maxCorePct - minCorePct}%` }} />
              <div className="absolute h-full bg-blue-500/40" style={{ left: `${maxCorePct}%`, width: `${90 - maxCorePct}%` }} />
              <div className="absolute h-full bg-gray-500/20" style={{ left: '90%', width: '10%' }} />
            </div>
          </div>
        </div>
      ) : (
        
        /* 编辑态（草图 2） */
        <div className="p-5">
          <div className="flex items-center mb-6">
            <button 
              onClick={handleCancel}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> 返回
            </button>
          </div>
          
          <div className="space-y-4 mb-6">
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
                  className="w-full h-9 px-3 bg-black/40 border border-border/50 rounded-md text-sm outline-none focus:border-primary transition-colors" 
                />
              </div>
            ))}
          </div>
          
          <div className="flex justify-end mt-4">
            <button 
              onClick={handleSave}
              className="px-5 py-1.5 bg-blue-500 text-white text-sm font-medium rounded hover:bg-blue-600 transition-colors"
            >
              保存参数
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
