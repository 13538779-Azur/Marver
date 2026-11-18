import React, { useState, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// ========== 1、组件元数据，对应之前scan出来的38个组件 ==========
// 后续可以把scan输出的manifest.json拷贝进来替换这个数组
const COMPONENT_LIST = [
  { key: 'Button', label: '按钮', category: 'widgets' },
  { key: 'TextInput', label: '文本输入框', category: 'widgets' },
  { key: 'Card', label: 'Card容器', category: 'containers', isContainer: true },
];

// 编排节点数据结构
type DesignNode = {
  id: string;
  componentKey: string;
  children?: DesignNode[];
  props?: Record<string, any>;
};

// ========== Sortable可拖拽Item组件 ==========
interface SortableItemProps {
  node: DesignNode;
}
const SortableItem: React.FC<SortableItemProps> = ({ node }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: node.id });
  const compMeta = COMPONENT_LIST.find(c => c.key === node.componentKey);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const isContainer = compMeta?.isContainer;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={isContainer ? "border-2 border-dashed #888 p-3 my-2 rounded" : "border border-gray-300 p-2 my-1 rounded bg-white"}
    >
      <div className="text-sm font-medium">[{node.componentKey}] {compMeta?.label}</div>
      {/* 如果是Card容器，渲染子节点 */}
      {isContainer && node.children && node.children.length > 0 && (
        <div className="pl-4 mt-2">
          <SortableContext items={node.children.map(d => d.id)} strategy={verticalListSortingStrategy}>
            {node.children.map(child => <SortableItem key={child.id} node={child} />)}
          </SortableContext>
        </div>
      )}
    </div>
  );
};

// ========== 左侧组件拖拽面板（拖拽源） ==========
const ComponentPalette: React.FC<{ onDragNew: (key: string) => void }> = ({ onDragNew }) => {
  return (
    <div className="w-56 border-r bg-gray-50 p-3 h-full overflow-auto">
      <h3 className="font-bold mb-3">组件面板</h3>
      {COMPONENT_LIST.map(item => (
        <div
          key={item.key}
          draggable
          onDragStart={() => onDragNew(item.key)}
          className="px-3 py-2 mb-1 bg-white border rounded cursor-grab text-sm hover:bg-slate-100"
        >
          {item.label}
          {item.isContainer && <span className="text-gray-400 ml-2">[容器]</span>}
        </div>
      ))}
    </div>
  );
};

// 生成唯一id
function genId() {
  return `d_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// ========== 主画布页面 ==========
const DesignCanvas: React.FC = () => {
  const [activeDragKey, setActiveDragKey] = useState<string | null>(null);
  const [tree, setTree] = useState<DesignNode[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // 从左侧面板开始拖拽新组件
  const handlePaletteDragStart = useCallback((compKey: string) => {
    setActiveDragKey(compKey);
  }, []);

  const handleDragStart = (_event: DragStartEvent) => {};

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragKey(null);

    // 从组件调色板拖入画布
    if (activeDragKey && !active.id.toString().startsWith('d_')) {
      const newNode: DesignNode = {
        id: genId(),
        componentKey: activeDragKey,
        children: [],
        props: {}
      };
      setTree(prev => [...prev, newNode]);
      return;
    }

    // 画布内部排序
    if (!over || active.id === over.id) return;
    setTree((items) => {
      const oldIndex = items.findIndex(i => i.id === active.id);
      const newIndex = items.findIndex(i => i.id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  };

  // 导出JSON
  const exportJson = () => {
    const jsonStr = JSON.stringify(tree, null, 2);
    console.log('编排输出JSON：', jsonStr);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'design-output.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 60px)' }}>
      {/* 左侧组件面板 */}
      <ComponentPalette onDragNew={handlePaletteDragStart} />

      {/* 主画布区域 */}
      <div style={{ flex: 1, padding: 16, overflow: 'auto' }}>
        <div className="mb-3">
          <button onClick={exportJson} className="px-4 py-1 bg-blue-600 text-white rounded">导出JSON</button>
          <span className="ml-3 text-gray-500">拖拽左侧组件到画布；Card为容器可以放置子项</span>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={tree.map(n => n.id)} strategy={verticalListSortingStrategy}>
            {tree.map(node => <SortableItem key={node.id} node={node} />)}
          </SortableContext>
          <DragOverlay>
            {activeDragKey ? (
              <div className="bg-white border p-2 rounded shadow-lg">{activeDragKey}</div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
};

export default DesignCanvas;
