import { useState, useCallback, useEffect } from "react";
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  Connection,
  Edge,
  useReactFlow,
  ReactFlowProvider
} from "@xyflow/react";
import { Settings, Play, Loader2, ChevronDown, ChevronUp } from "lucide-react";

// ==========================================
// 1. 极简节点组件 (缩小体积)
// ==========================================
const CustomNode = ({ data }: any) => {
  return (
    <div className="bg-card border-2 border-primary/50 rounded-md px-3 py-2 shadow-md w-36 text-center cursor-pointer hover:border-primary transition-colors">
      {data.type !== "fetch_data" && (
        <Handle type="target" position={Position.Left} className="w-2.5 h-2.5 bg-blue-500 -left-1.5" />
      )}
      
      <div className="text-sm font-bold text-foreground truncate">{data.label}</div>
      <div className="text-[10px] text-muted-foreground mt-0.5 truncate font-mono">{data.type}</div>
      
      {data.type !== "calc_cum_return" && (
        <Handle type="source" position={Position.Right} className="w-2.5 h-2.5 bg-green-500 -right-1.5" />
      )}
    </div>
  );
};

const nodeTypes = { custom: CustomNode };

// ==========================================
// 2. 主页面
// ==========================================
function WorkflowEditorContent() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [contracts, setContracts] = useState<any[]>([]);
  
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showTerminal, setShowTerminal] = useState(true); // 控制底部终端显隐

  const { screenToFlowPosition } = useReactFlow();

  useEffect(() => {
    fetch("/api/dag/contracts")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success") setContracts(data.data);
      });
  }, []);

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: '#3b82f6', strokeWidth: 2 } }, eds));
    },
    [setEdges]
  );

  const addNode = (contract: any) => {
    const position = screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2 - 100,
    });
    
    const newNode = {
      id: `${contract.type}_${Date.now()}`,
      type: "custom",
      position,
      data: { label: contract.name, type: contract.type, params: {} },
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const handleRun = async () => {
    if (nodes.length === 0) return alert("请先添加节点");
    setLoading(true);
    setResult(null);
    setShowTerminal(true); // 运行后自动展开终端
    try {
      const payload = {
        nodes: nodes.map(n => ({ id: n.id, type: n.data.type, params: n.data.params })),
        edges: edges.map(e => ({ source: e.source, target: e.target }))
      };

      const res = await fetch("/api/dag/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setResult({ status: "error", msg: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 max-w-[1800px] mx-auto flex flex-col h-screen bg-background">
      
      {/* 顶部栏 */}
      <div className="flex items-center justify-between border-b border-border/50 pb-3 shrink-0">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" /> DAG 可视化编排
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">已连线: {edges.length} 条</span>
          <button
            onClick={handleRun}
            disabled={loading}
            className="px-6 py-1.5 bg-primary text-primary-foreground font-bold rounded flex items-center gap-2 hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? "测试运行中..." : "本地测试运行"}
          </button>
        </div>
      </div>

      {/* 主体：左侧节点库 + 画布 */}
      <div className="flex flex-1 gap-4 min-h-0 mt-4">
        {/* 左侧：节点库 (变窄) */}
        <div className="w-48 bg-card border border-border/50 rounded-xl p-2 overflow-y-auto shrink-0">
          <h2 className="text-xs font-bold mb-2 px-1 text-muted-foreground">可用节点</h2>
          <div className="space-y-1.5">
            {contracts.map((c) => (
              <button
                key={c.type}
                onClick={() => addNode(c)}
                className="w-full text-left p-2 border border-border/50 rounded hover:bg-muted/50 hover:border-primary/50 transition-all"
              >
                <div className="font-bold text-xs text-foreground truncate">{c.name}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5 font-mono truncate">{c.type}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 右侧：画布 (占据全部剩余空间) */}
        <div className="flex-1 border border-border/50 rounded-xl bg-[#1a1b1e] overflow-hidden relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.2}
            proOptions={{ hideAttribution: true }}
          >
            <Controls className="bg-card border-border/50 fill-foreground shadow-sm" />
            <Background gap={16} color="#2d2d2d" size={2} />
          </ReactFlow>
        </div>
      </div>

      {/* 底部：执行反馈 (可折叠，高度变矮) */}
      <div className={`mt-4 bg-[#1e1e1e] border border-border/50 rounded-xl flex flex-col shrink-0 transition-all duration-300 ${showTerminal ? 'h-40' : 'h-10'}`}>
        <div 
          className="px-4 h-10 flex items-center justify-between border-b border-[#333] cursor-pointer hover:bg-[#252525]"
          onClick={() => setShowTerminal(!showTerminal)}
        >
          <h2 className="text-xs font-bold text-white">测试反馈</h2>
          {showTerminal ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
        </div>
        {showTerminal && (
          <div className="flex-1 p-3 overflow-y-auto">
             <pre className="text-xs font-mono text-green-400 whitespace-pre-wrap">
              {result ? JSON.stringify(result, null, 2) : "等待运行..."}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

export function WorkOrderEditor() {
  return (
    <ReactFlowProvider>
      <WorkflowEditorContent />
    </ReactFlowProvider>
  );
}