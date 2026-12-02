import { Layers, Circle } from "lucide-react";

export function StepTree({ currentSteps, currentNode, setCurrentNode }: {
  currentSteps: any[],
  currentNode: string,
  setCurrentNode: (id: string) => void,
}) {
  return (
    <div className="w-(--sidebar) shrink-0 border-r border-border/50 p-(--gap-block) bg-muted/5">
      <div className="h-(--bar) flex items-center mb-(--gap-block) border-b border-border/50">
        <h2 className="sans-title flex items-center gap-(--gap-text)">
          <Layers className="w-(--icon) h-(--icon) shrink-0" />
          标准步骤
        </h2>
      </div>
      <div className="space-y-6">
        {currentSteps.map((group: any) => (
          <div key={group.title} className="flex flex-col relative">
            <div className="flex items-center gap-(--gap-text) mb-(--gap-text)">
              <div className="w-4 flex justify-center shrink-0">
                <Layers className="w-(--icon) h-(--icon) shrink-0" />
              </div>
              <span className="sans-note text-muted-foreground truncate">{group.title}</span>
            </div>
            <div className="pl-(--gap-block) ml-(--gap-text) border-l border-border/30 space-y-1">
              {group.steps.map((sub: any, idx: number) => (
                <div key={idx} className="flex flex-col relative">
                  <div onClick={() => setCurrentNode(sub.id)}
                    className={`flex items-center relative minh-lg cur-pointer group rounded-r-(--radius) transition-colors ${currentNode === sub.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                  >
                    <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                    <div className="flex items-center gap-(--gap-text) pl-(--gap-md) w-full overflow-hidden pr-(--gap-text)">
                      <Circle className={`w-(--icon-sm) h-(--icon-sm) shrink-0 ${currentNode === sub.id ? "text-primary fill-primary" : "text-muted-foreground/40"}`} />
                      <span className={`sans-note truncate ${currentNode === sub.id ? "text-primary" : "text-foreground/80 group-hover:text-foreground"}`}>{sub.label}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
