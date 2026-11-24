import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Connection, Edge, addEdge, useEdgesState, useNodesState, useReactFlow, ReactFlowProvider,
} from "@xyflow/react";
import { Save, ShieldCheck, Plus } from "lucide-react";
import { uiText } from "@/layouts/uiText";
import { PageHeader } from "@/containers/PageHeader";
import { Button, useToast } from "@/widgets";
import { DagCanvas } from "./DagCanvas";
import { CheckReport, Problem } from "./CheckReport";
import { NodePicker } from "./NodePicker";
import { ParamsPane } from "./ParamsPane";
import { useNodeLibrary } from "./useNodeLibrary";

/**
 * WorkFlow —— 页面只做容器：PageHeader + page-bar + 画布区。
 * 状态三摊：useNodeLibrary（可选节点）/ 画布（nodes/edges/selection）/ 工单（plans、save）。
 * 不跑数据：运行属于 Processing，交接物是 runs/workflow/<plan_name>.json。
 * 侧栏绝对定位在画布区内，边界即画布区，不遮导航。
 */

const normalizeNodes = (ns: any[]) => ns.map((n, i) => {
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
  const lib = useNodeLibrary();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [planName, setPlanName] = useState("");
  const [plans, setPlans] = useState<any[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const { showToast } = useToast();
  const { screenToFlowPosition } = useReactFlow();

  const reloadPlans = useCallback(() => {
    fetch("/api/workflow/plans")
      .then(r => r.json())
      .then(d => { if (d.status === "success") setPlans(d.data || []); })
      .catch(() => {});
  }, []);

  const loadPlan = useCallback(async (name: string) => {
    if (!name) return;
    const r = await fetch(`/api/workflow/plan/${encodeURIComponent(name)}`);
    const d = await r.json();
    if (d.status === "success") {
      const payload = (d.data || {}).payload || {};
      setNodes(normalizeNodes(payload.nodes || []));
      setEdges(normalizeEdges(payload.edges || []));
      setPlanName((d.data || {}).plan_name || name);
      setDirty(false);
      setReport(null);
      setSelectedNodeId(null);
    }
  }, [setNodes, setEdges]);

  useEffect(() => {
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

    reloadPlans();
  }, [setNodes, setEdges, reloadPlans]);

  const onConnect = useCallback((p: Connection | Edge) => {
    setEdges(eds => addEdge({ ...p, animated: true, style: { stroke: "hsl(var(--primary))", strokeWidth: 2 } }, eds));
    setDirty(true);
    setReport(null);
  }, [setEdges]);

  const addNode = (key: string) => {
    const meta = lib.byKey(key);
    if (!meta) return;
    if (nodes.some(n => n.id === key)) {
      showToast({ type: "error", title: "已存在", message: `${meta.display_name} 已在图中，一个算子只放一次` });
      return;
    }
    const position = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 - 100 });
    setNodes(nds => [...nds, {
      id: key, type: "custom", position,
      data: { label: meta.display_name, type: key, params: {} },
    }]);
    setDirty(true);
    setReport(null);
    setPickerOpen(false);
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
        reloadPlans();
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
    () => (selectedNode ? lib.schemaOf(selectedNode.data.type) : []),
    [selectedNode, lib],
  );
  const planExists = plans.some(p => p.plan_name === planName);

  return (
    <div className="page h-screen">
      <PageHeader
        title={uiText.nav.workflow}
        describe={(uiText.pages as any)?.workflow?.describe}
      />

      <div className="page-bar">
        <div className="flex items-center gap-2 min-w-0">
          <select
            value={planExists ? planName : ""}
            onChange={e => loadPlan(e.target.value)}
            className="field field-box w-60 shrink-0"
            title="选择已保存工单"
          >
            <option value="">— 选择工单 —</option>
            {plans.map(p => (
              <option key={p.plan_name} value={p.plan_name}>{p.plan_name}</option>
            ))}
          </select>
          <input
            value={planName}
            onChange={e => { setPlanName(e.target.value); setDirty(true); }}
            placeholder="工单名（留空自动生成）"
            className="field field-box w-52 shrink-0"
          />
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            节点 {nodes.length} · 连线 {edges.length}
            {dirty ? " · 有改动" : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setPickerOpen(true)} icon={<Plus className="icon" />}>
              添加节点
            </Button>
            <Button variant="secondary" onClick={handleSave} icon={<Save className="icon" />}>
              {saving ? "保存中…" : "保存工单"}
            </Button>
            <Button variant="primary" onClick={handleCheck} icon={<ShieldCheck className="icon" />}>
              {checking ? "校验中…" : "静态校验"}
            </Button>
          </div>
        </div>
      </div>

      {/* 画布区：侧栏的上下左右边界都取自这里 */}
      <div className="flex flex-1 min-h-0 relative">
        <DagCanvas
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_: any, node: any) => setSelectedNodeId(node.id)}
        />

        <NodePicker
          open={pickerOpen}
          onOpen={() => setPickerOpen(true)}
          onClose={() => setPickerOpen(false)}
          nodes={lib.nodes}
          loading={lib.loading}
          error={lib.error}
          onAdd={addNode}
          inCanvas={k => nodes.some(n => n.id === k)}
        />

        <ParamsPane
          node={selectedNode}
          meta={selectedNode ? lib.byKey(selectedNode.data.type) : undefined}
          fields={selectedSchema}
          onChange={(k: string, v: any) => { if (selectedNode) handleParamChange(selectedNode.id, k, v); }}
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
