import { PageHeader } from "../../containers/PageHeader";
import { useToast, Feedback, Button, SaveButton } from "@/widgets";
import { useState, useCallback, useEffect } from "react";
import {
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  useReactFlow,
  ReactFlowProvider
} from "@xyflow/react";
import { Settings, Play, ChevronDown, ChevronUp, Square } from "lucide-react";
import { NodeLibrary } from "./NodeLibrary";
import { DagCanvas } from "./DagCanvas";
import { NodeParamsPanel } from "./NodeParamsPanel";
import { uiText } from "@/layouts/uiText";

function WorkflowEditorContent() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [contracts, setContracts] = useState<any[]>([]);
  
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [defVersion, setDefVersion] = useState("");
  const [showTerminal, setShowTerminal] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [code, setCode] = useState("000002");
  const { showToast } = useToast();

  const { screenToFlowPosition } = useReactFlow();

  // 1. 加载节点库 + 加载已保存的画布
  useEffect(() => {
    fetch("/api/assets/nodes")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success") setContracts(data.nodes || []);
      });

    fetch("/api/module_config/work_order_dag/latest")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success" && data.payload) {
          setNodes(data.payload.nodes || []);
          setEdges(data.payload.edges || []);
          setDefVersion(data.def_version || "");
        }
      })
      .catch(err => console.error("加载画布失败", err));
  }, [setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: '#3b82f6', strokeWidth: 2 } }, eds));
      setIsDirty(true);
    },
    [setEdges]
  );

  const handleParamChange = (nodeId: string, paramKey: string, value: any) => {
    setNodes((nds) => nds.map(n => {
      if (n.id !== nodeId) return n;
      return {
        ...n,
        data: { ...n.data, params: { ...n.data.params, [paramKey]: value } }
      };
    }));
    setIsDirty(true);
  };

  const addNode = (contract: any) => {
    const position = screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2 - 100,
    });
    
    if (nodes.some((n) => n.id === contract.key)) {
      showToast({ type: "error", title: "已存在", message: `${contract.display_name} 已在图中，一个算子只放一次` });
      return;
    }
    const newNode = {
      id: contract.key,
      type: "custom",
      position,
      data: { label: contract.display_name, type: contract.key, params: {} },
    };
    setNodes((nds) => [...nds, newNode]);
    setIsDirty(true);
  };

  // 2. 保存画布
  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        nodes,
        edges
      };
      const res = await fetch("/api/module_config/work_order_dag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload, description: "保存工单画布" })
      });
      const data = await res.json();
      if (data.status === "success") {
        setDefVersion(data.def_version);
        setIsDirty(false);
        setShowToast(true);
        showToast({ type: "success", title: "保存成功", message: `已存入版本：${data.def_version}` });
      } else {
        setShowToast(true);
        showToast({ type: "error", title: "保存失败", message: data.msg });
      }
    } catch (err: any) {
      setShowToast(true);
      showToast({ type: "error", title: "保存失败", message: err.message });
    } finally {
      setSaving(false);
    }
  };

  // 3. 运行画布
  const handleRun = async () => {
    if (nodes.length === 0) return alert("请先添加节点");
    setLoading(true);
    setResult(null);
    setShowTerminal(true);
    try {
      const payload = {
        code,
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

  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const selectedSchema = selectedNode 
    ? contracts.find(c => c.key === selectedNode.data.type)?.schema || []
    : [];

  return (
    <div className="p-4 max-w-[1800px] mx-auto flex flex-col h-screen bg-background">
      <div className="flex items-center justify-between border-b border-border/50 pb-3 shrink-0">
        <PageHeader
          title={uiText.pages.workOrder.title}
          describe={`当前版本: ${defVersion || "未保存"}`}
        />
        <div className="flex items-center gap-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="股票代码"
            className="w-24 px-2 py-1 text-xs bg-transparent border border-border/50 rounded text-foreground"
          />
          <span className="text-xs text-[#94a3b8] mr-2">已连线: {edges.length} 条</span>         
          <SaveButton 
            isDirty={isDirty} 
            saving={saving} 
            onClick={handleSave} 
            text="保存工单" 
          />

          {loading ? (
            <>
              <Button variant="secondary" icon={<Square className="fill-current" />} disabled>
                中止
              </Button>
              <Feedback status="computing" message="测试运行中..." />
            </>
          ) : (
            <>
              <Button variant="primary" onClick={handleRun} icon={<Play className="fill-current" />}>
                本地测试运行
              </Button>
              {result?.status === "success" && <Feedback status="success" message="运行成功" />}
              {result?.status === "error" && <Feedback status="failed" message={result.msg || "运行报错"} />}
            </>
          )}
        </div>
      </div>

      <div className="flex flex-1 gap-4 min-h-0 mt-4">
        <NodeLibrary nodes={contracts} onAddNode={addNode} />
        <DagCanvas 
          nodes={nodes} 
          edges={edges} 
          onNodesChange={onNodesChange} 
          onEdgesChange={onEdgesChange} 
          onConnect={onConnect} 
          onNodeClick={(_: any, node: any) => setSelectedNodeId(node.id)}
        />
        <NodeParamsPanel 
          node={selectedNode} 
          schema={selectedSchema} 
          onChange={handleParamChange} 
          onClose={() => setSelectedNodeId(null)} 
        />
      </div>

      <div className={`mt-4 bg-[#1e1e1e] border border-border/50 rounded-xl flex flex-col shrink-0 transition-all duration-300 ${showTerminal ? 'h-40' : 'h-10'}`}>
        <div 
          className="px-4 h-10 flex items-center justify-between border-b border-[#333] cursor-pointer hover:bg-[#252525]"
          onClick={() => setShowTerminal(!showTerminal)}
        >
          <h2 className="text-xs font-bold text-white">测试反馈</h2>
          {showTerminal ? <ChevronDown className="icon" /> : <ChevronUp className="icon" />}
        </div>
        {showTerminal && (
          <div className="flex-1 p-3 overflow-y-auto text-xs font-mono text-green-400">
            {!result ? (
              <div>等待运行...</div>
            ) : result.status === "error" ? (
              <div className="text-red-500">❌ {result.msg}</div>
            ) : (
              <div className="space-y-1">
                <div className="text-blue-400 mb-2">{">"} 🚀 开始执行 DAG 流水线...</div>
                {result.trace?.map((t: any, i: number) => (
                  <div key={i}>
                    {">"} [{i + 1}] 执行节点: <span className="text-white">{t.func}</span>
                    <div className="pl-6 text-[#94a3b8] mt-0.5">
                      输出: {(t.emit || []).join(", ")}
                    </div>
                  </div>
                ))}
                <div className="text-green-500 mt-2">{">"} 🎉 执行完毕！最终端点结果:</div>
                <pre className="pl-6 text-[#94a3b8] whitespace-pre-wrap">
                  {JSON.stringify(
                    Object.fromEntries(Object.entries(result.context || {}).filter(([k]) => k !== "df")),
                    null,
                    2,
                  )}
                </pre>
              </div>
            )}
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
