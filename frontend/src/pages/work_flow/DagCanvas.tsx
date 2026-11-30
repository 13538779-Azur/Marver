import { useMemo } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  Handle,
  Position,
} from "@xyflow/react";
import { SetAs } from "@/widgets"; // 👈 引入标准右键菜单组件

/** 节点卡片：内部是渲染，外层被 SetAs 包裹以响应右键 */
const CustomNode = ({ id, data, onRemove }: any) => {
  const menuOptions = [{ value: "delete", label: "删除节点" }];

  return (
    <SetAs
      options={menuOptions}
      onSelect={(action) => {
        if (action === "delete") onRemove(id);
      }}
    >
      <div className="bg-card border border-border rounded-lg px-2.5 py-1.5 w-32 text-center cursor-pointer hover:border-primary/70 transition-colors">
        <Handle type="target" position={Position.Left} className="w-2 h-2 bg-primary -left-1" />
        <div className="text-xs font-bold text-foreground truncate">{data.label}</div>
        <div className="sans-note truncate">{data.type}</div>
        <Handle type="source" position={Position.Right} className="w-2 h-2 bg-success -right-1" />
      </div>
    </SetAs>
  );
};

const FLOW_STYLE = {
  "--xy-node-background-color": "transparent",
  "--xy-node-border": "none",
  "--xy-node-color": "inherit",
  "--xy-node-boxshadow-hover": "none",
  "--xy-node-boxshadow-selected": "none",
  "--xy-handle-background-color": "hsl(var(--primary))",
  "--xy-handle-border-color": "hsl(var(--primary))",
} as React.CSSProperties;

export function DagCanvas({ nodes, edges, onNodesChange, onEdgesChange, onConnect, onNodeClick, onNodeRemove }: any) {
  const nodeTypes = useMemo(() => ({
    custom: (props: any) => <CustomNode {...props} onRemove={onNodeRemove} />
  }), [onNodeRemove]);

  return (
    <div className="flex-1 border border-border rounded-lg bg-card/40 overflow-hidden relative">
      <ReactFlow
        style={FLOW_STYLE}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onNodeContextMenu={(e) => e.preventDefault()} // 👈 核心修复：阻止 ReactFlow 的默认右键拦截
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
      >
        <Controls className="bg-card border-border/50 fill-foreground shadow-sm" />
        <Background gap={16} color="hsl(var(--border))" size={2} />
      </ReactFlow>
    </div>
  );
}