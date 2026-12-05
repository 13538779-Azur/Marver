import { ChecklistItem, useCheckList } from "./useCheckList";
import { Panel } from "@/widgets";
import { Checkbox } from "@/widgets";

interface ChecklistPanelProps {
  item: ChecklistItem;
  checkedMap: Record<string, boolean>;
  toggle: (id: string) => void;
  depth?: number;
}

function ChecklistRow({ item, checkedMap, toggle, depth = 0 }: ChecklistPanelProps) {
  const hasChild = item.children && item.children.length > 0;
  return (
    <div className={`flex flex-col ${depth > 0 ? "pl-lg" : ""}`}>
      <div className="flex items-center gap-2 py-1">
        <Checkbox
          picked={!!checkedMap[item.id]}
          onChange={() => toggle(item.id)}
        />
        <span className={checkedMap[item.id] ? "text-faint" : ""}>{item.label}</span>
      </div>
      {hasChild && (
        <div className="flex flex-col">
          {item.children!.map((child) => (
            <ChecklistRow key={child.id} item={child} checkedMap={checkedMap} toggle={toggle} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ChecklistPanel() {
  const { root, checkedMap, toggle, loading } = useCheckList();
  if (loading) return <div className="faint">加载清单...</div>;
  return (
    <Panel className="flex flex-col gap-2">
      {root.map((item) => (
        <ChecklistRow key={item.id} item={item} checkedMap={checkedMap} toggle={toggle} />
      ))}
      <div className="mt-block p-text faint border rounded-sm">
        <div className="font-bold">📌 全局约束备忘</div>
        <div>1. 源数据链路不动，作为比对基线</div>
        <div>2. 产出物：本地为唯一事实，稳定后投影入库</div>
        <div>3. patch 永不开放前端接口</div>
        <div>4. 资产判定：被引用=资产；仅消费展示=产出物</div>
      </div>
    </Panel>
  );
}
