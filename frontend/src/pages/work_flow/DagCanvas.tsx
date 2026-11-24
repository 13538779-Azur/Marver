import {
  ReactFlow,
  Controls,
  Background,
  Handle,
  Position,
} from "@xyflow/react";

const CustomNode = ({ data }: any) => {
  return (
    <div className="bg-card border border-border rounded-md px-3 py-2 shadow-sm w-40 text-center cursor-pointer hover:border-primary/70 transition-colors">
      <Handle type="target" position={Position.Left} className="w-2.5 h-2.5 bg-blue-500 -left-1.5" />
      <div className="text-xs font-bold text-foreground truncate">{data.label}</div>
      <div className="text-xs text-[#94a3b8] mt-0.5 truncate font-mono">{data.type}</div>
      <Handle type="source" position={Position.Right} className="w-2.5 h-2.5 bg-green-500 -right-1.5" />
    </div>
  );
};

// v12 的节点样式由 CSS 变量控制，默认白底；这里让外壳透明，样式交给我们自己的节点
const FLOW_STYLE = {
  "--xy-node-background-color": "transparent",
  "--xy-node-border": "none",
  "--xy-node-color": "inherit",
  "--xy-node-boxshadow-hover": "none",
  "--xy-node-boxshadow-selected": "none",
  "--xy-handle-background-color": "#3b82f6",
  "--xy-handle-border-color": "#3b82f6",
} as React.CSSProperties;

const nodeTypes = { custom: CustomNode };

export function DagCanvas({ nodes, edges, onNodesChange, onEdgesChange, onConnect, onNodeClick }: any) {
  return (
    <div className="flex-1 border border-border/50 rounded-xl bg-background overflow-hidden relative">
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
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
      >
        <Controls className="bg-card border-border/50 fill-foreground shadow-sm" />
        <Background gap={16} color="#2d2d2d" size={2} />
      </ReactFlow>
    </div>
  );
}
