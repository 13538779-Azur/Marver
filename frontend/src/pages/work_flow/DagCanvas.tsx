import {
  ReactFlow,
  Controls,
  Background,
  Handle,
  Position,
} from "@xyflow/react";

/** 节点卡片：紧凑尺寸（原 w-40 / py-2 偏大），圆角与色值全部走令牌 */
const CustomNode = ({ data }: any) => (
  <div className="bg-card border border-border rounded-[var(--radius)] px-2.5 py-1.5 w-32 text-center cursor-pointer hover:border-primary/70 transition-colors">
    <Handle type="target" position={Position.Left} className="w-2 h-2 bg-primary -left-1" />
    <div className="text-xs font-bold text-foreground truncate">{data.label}</div>
    <div className="type-meta text-muted-foreground truncate">{data.type}</div>
    <Handle type="source" position={Position.Right} className="w-2 h-2 bg-success -right-1" />
  </div>
);

// v12 的节点样式由 CSS 变量控制，默认白底；这里让外壳透明，样式交给我们自己的节点
const FLOW_STYLE = {
  "--xy-node-background-color": "transparent",
  "--xy-node-border": "none",
  "--xy-node-color": "inherit",
  "--xy-node-boxshadow-hover": "none",
  "--xy-node-boxshadow-selected": "none",
  "--xy-handle-background-color": "hsl(var(--primary))",
  "--xy-handle-border-color": "hsl(var(--primary))",
} as React.CSSProperties;

const nodeTypes = { custom: CustomNode };

export function DagCanvas({ nodes, edges, onNodesChange, onEdgesChange, onConnect, onNodeClick }: any) {
  return (
    <div className="flex-1 border border-border/50 rounded-[var(--radius)] bg-background overflow-hidden relative">
      <ReactFlow
        style={FLOW_STYLE}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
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
