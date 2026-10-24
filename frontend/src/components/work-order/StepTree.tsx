import { Layers, Circle } from "lucide-react";

export function StepTree({ currentSteps, activeNode, setActiveNode }: { currentSteps: any[], activeNode: string, setActiveNode: (id: string) => void }) {
  return (
    <div className="w-[280px] shrink-0 border-r border-border/50 p-6 bg-muted/5">
      <div className="h-[44px] flex items-center mb-6 border-b border-border/50">
        <h2 className="text-[16px] font-bold flex items-center gap-2">
          <Layers className="w-5 h-5 text-primary" /> 标准步骤
        </h2>
      </div>
      <div className="space-y-6">
        {currentSteps.map((group: any) => (
          <div key={group.title} className="flex flex-col relative">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-4 flex justify-center shrink-0">
                <Layers className="w-4 h-4 text-primary/70 shrink-0" />
              </div>
              <span className="text-sm font-bold text-muted-foreground truncate">{group.title}</span>
            </div>
            <div className="pl-4 ml-2 border-l border-border/30 space-y-1">
              {group.steps.map((sub: any, idx: number) => (
                <div key={idx} className="flex flex-col relative">
                  <div 
                    onClick={() => setActiveNode(sub.id)}
                    className={`flex items-center relative min-h-[40px] cursor-pointer group rounded-r-md transition-colors ${activeNode === sub.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                  >
                    <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                    <div className="flex items-center gap-2 pl-3 w-full overflow-hidden pr-2">
                      <Circle className={`w-2.5 h-2.5 shrink-0 ${activeNode === sub.id ? "text-primary fill-primary" : "text-muted-foreground/40"}`} />
                      <span className={`text-sm truncate ${activeNode === sub.id ? "text-primary font-semibold" : "text-foreground/80 group-hover:text-foreground"}`}>{sub.label}</span>
                    </div>
                  </div>
                  {sub.children && sub.children.length > 0 && (
                    <div className="pl-6 mt-1 mb-2 space-y-1 border-l border-border/30 ml-1">
                      {sub.children.map((child: any, cIdx: number) => (
                        <div 
                          key={cIdx} 
                          onClick={() => setActiveNode(child.id)}
                          className={`flex items-center gap-2 relative min-h-[28px] cursor-pointer group rounded-r-md transition-colors ${activeNode === child.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                        >
                          <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                          <div className={`w-1 h-1 rounded-full shrink-0 ${activeNode === child.id ? "bg-primary" : "bg-muted-foreground/20"}`}></div>
                          <span className={`text-[13px] ${activeNode === child.id ? "text-primary font-semibold" : "text-muted-foreground/80 group-hover:text-foreground"}`}>{child.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
