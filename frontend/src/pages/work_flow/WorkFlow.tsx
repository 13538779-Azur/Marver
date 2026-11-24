import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Connection, Edge, addEdge, useEdgesState, useNodesState, useReactFlow, ReactFlowProvider,
} from "@xyflow/react";
import { ShieldCheck, Save } from "lucide-react";

import { PageHeader } from "../../containers/PageHeader";
import { Button, useToast } from "@/widgets";
import { NodeLibrary } from "../work_order/NodeLibrary";
import { DagCanvas } from "../work_order/DagCanvas";
import { NodeParamsPanel } from "../work_order/NodeParamsPanel";
import { CheckReport, Problem } from "./CheckReport";

/**
 * WorkFlow：只做编排 + 静态校验，不跑数据。
 * 校验三类：结构（无环/连通/emit 冲突）、注册通顺（能取到函数且是 operators）、
 * 上下游依赖字段（忽略 df）、必要参数（告警）。
 * 数据运行属于 Processing，两者之间唯一交接物是 runs/workflow/<plan_name>.json。
 */
// 后端旧图纸只保留 id/type/params，react-flow 必须有 position，否则 node.position.x 报崩
const normalizeNodes = (ns: any[]) => ns.map((n, i) => {
  // type 在图纸里存的是函数名；react-flow 的 type 是"用哪个组件渲染"，必须固定成 custom
  const func = n.data?.type ?? (n.type && n.type !== "custom" ? n.type : n.id);
  return {
    ...n,
    id: n.id ?? func,
    type: "custom",
    position: n.position ?? { x: 140 + (i % 4) * 220, y: 120 + Math.floor(i / 4) * 160 },
    data: {
      label: n.data?.label ?? func,
      type: func,
      params: n.data?.params ?? n.params ?? {},
    },
  };
});
const normalizeEdges = (es: any[]) =>
  es.map(e => ({ ...e, id: e.id ?? `${e.source}-${e.target}` }));

function WorkflowEditor() {
  const [nodes, setNodes, onNodesChange] = useNodesState<any>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>([]);
  const [contracts, setContracts] = useState<any[]>([]);

  const [planName, setPlanName] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const { showToast } = useToast();
  const { screenToFlowPosition } = useReactFlow();

  useEffect(() => {
    fetch("/api/assets/nodes")
      .then(r => r.json())
      .then(d => { if (d.status === "success") setContracts(d.nodes || []); });

    fetch("/api/workflow/plan/latest")
      .then(r => r.json())
      .then(d => {
        if (d.status === "success" && d.payload) {
          setNodes(normalizeNodes(d.payload.nodes || []));
          setEdges(normalizeEdges(d.payload.edges || []));
          setPlanName(d.plan_name || "");
        }
      })
      .catch(err => console.error("加载图纸失败", err));
  }, [setNodes, setEdges]);

  const onConnect = useCallback((p: Connection | Edge) => {
    setEdges(eds => addEdge({ ...p, animated: true, style: { stroke: "#3b82f6", strokeWidth: 2 } }, eds));
    setDirty(true);
    setReport(null);
  }, [setEdges]);

  const addNode = (c: any) => {
    if (nodes.some(n => n.id === c.key)) {
      showToast({ type: "error", title: "已存在", message: `${c.display_name} 已在图中，一个算子只放一次` });
      return;
    }
    const position = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 - 100 });
    setNodes(nds => [...nds, {
      id: c.key, type: "custom", position,
      data: { label: c.display_name, type: c.key, params: {} },
    }]);
    setDirty(true);
    setReport(null);
  };

  const handleParamChange = (nodeId: string, key: string, value: any) => {
    setNodes(nds => nds.map(n => n.id === nodeId
      ? { ...n, data: { ...n.data, params: { ...n.data.params, [key]: value } } }
      : n));
    setDirty(true);
    setReport(null);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/workflow/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes, edges, name: planName.trim() }),
      });
      const d = await res.json();
      if (d.status === "success") {
        setPlanName(d.plan_name);
        setDirty(false);
        showToast({ type: "success", title: "保存成功", message: `已存入工单：${d.plan_name}` });
      } else {
        showToast({ type: "error", title: "保存失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e.message });
    } finally {
      setSaving(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setReport(null);
    try {
      const res = await fetch("/api/workflow/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes, edges }),
      });
      const d = await res.json();
      if (d.status === "success") {
        setReport(d);
        const errs = (d.problems || []).filter((p: Problem) => p.level === "error").length;
        if (d.ok) showToast({ type: "success", title: "校验通过", message: "结构、注册、依赖字段均通顺" });
        else showToast({ type: "error", title: "校验未通过", message: `${errs} 个错误` });
      } else {
        setReport({ ok: false, problems: [{ level: "error", code: "api", msg: d.msg }] });
      }
    } catch (e: any) {
      setReport({ ok: false, problems: [{ level: "error", code: "api", msg: e.message }] });
    } finally {
      setChecking(false);
    }
  };

  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const selectedSchema = useMemo(
    () => (selectedNode ? contracts.find(c => c.key === selectedNode.data.type)?.schema || [] : []),
    [selectedNode, contracts],
  );

  return (
    <div className="p-4 max-w-[1800px] mx-auto flex flex-col h-screen bg-background">
      <div className="flex items-center justify-between border-b border-border/50 pb-3 shrink-0">
        <PageHeader
          title="WorkFlow 编排"
          describe={`当前工单: ${planName || "未保存"}${dirty ? " · 有改动" : ""}`}
        />
        <div className="flex items-center gap-3">
          <input
            value={planName}
            onChange={e => { setPlanName(e.target.value); setDirty(true); }}
            placeholder="工单名（留空自动生成）"
            className="w-56 px-2 py-1 text-xs bg-transparent border border-border/50 rounded text-foreground"
          />
          <span className="text-xs text-[#94a3b8]">
            节点 {nodes.length} · 连线 {edges.length}
          </span>
          <Button variant="secondary" onClick={handleSave} icon={<Save className="icon" />}>
            {saving ? "保存中…" : "保存工单"}
          </Button>
          <Button variant="primary" onClick={handleCheck} icon={<ShieldCheck className="icon" />}>
            {checking ? "校验中…" : "静态校验"}
          </Button>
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

      <CheckReport
        report={report}
        onPick={func => func && setSelectedNodeId(func)}
      />
    </div>
  );
}

export function WorkFlow() {
  return (
    <ReactFlowProvider>
      <WorkflowEditor />
    </ReactFlowProvider>
  );
}