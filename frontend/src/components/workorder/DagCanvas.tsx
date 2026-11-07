import {
  ReactFlow,
  Controls,
  Background,
  Handle,
  Position,
} from "@xyflow/react";

const CustomNode = ({ data }: any) => {
  return (
    <div className="bg-card border-2 border-primary/50 rounded-md px-3 py-2 shadow-md w-40 text-center cursor-pointer hover:border-primary transition-colors">
      <Handle type="target" position={Position.Left} className="w-2.5 h-2.5 bg-blue-500 -left-1.5" />
      <div className="text-sm font-bold text-foreground truncate">{data.label}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5 truncate font-mono">{data.type}</div>
      <Handle type="source" position={Position.Right} className="w-2.5 h-2.5 bg-green-500 -right-1.5" />
    </div>
  );
};

const nodeTypes = { custom: CustomNode };

export function DagCanvas({ nodes, edges, onNodesChange, onEdgesChange, onConnect, onNodeClick }: any) {
  return (
    <div className="flex-1 border border-border/50 rounded-xl bg-[#1a1b1e] overflow-hidden relative">
      <ReactFlow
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
