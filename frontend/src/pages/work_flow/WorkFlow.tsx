/**
 * WorkFlow —— 页面容器：只做布局、组装、路由挂载。
 * 逻辑全在下层：usePlans（图纸）/ usePlanCheck（校验）/ useGraph（画布）/ useNodeLibrary（可选节点）。
 * 不跑数据：运行属于 Processing，交接物是 runs/workflow/<plan_name>.json。
 */
import { useEffect, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { useToast } from "@/widgets";

import { PageHeader } from "@/containers/PageHeader";
import { uiText } from "@/layouts/uiText";
import { DagCanvas } from "./DagCanvas";
import { PlanBar } from "./PlanBar";
import { SavePlanDialog } from "./SavePlanDialog";
import { NodePicker } from "./NodePicker";
import { ParamsPane } from "./ParamsPane";
import { CheckReport } from "./CheckReport";
import { useNodeLibrary } from "./useNodeLibrary";
import { usePlans } from "./usePlans";
import { usePlanCheck } from "./usePlanCheck";
import { useGraph } from "./useGraph";

function WorkflowEditor() {
  const lib = useNodeLibrary();
  const plans = usePlans();
  const { report, checking, check, clear } = usePlanCheck();
  const graph = useGraph({ onChange: plans.markDirty });

  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const { showToast } = useToast();

  // 仅挂载时拉一次：进页面先恢复最近一张图纸，再拉清单
  useEffect(() => {
    (async () => {
      const payload = await plans.latest();
      if (payload) graph.load(payload);
      plans.reload();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoad = async (name: string) => {
    const payload = await plans.load(name);
    if (!payload) return;
    graph.load(payload);
    clear();
  };

  const handleAdd = (key: string) => {
    const meta = lib.byKey(key);
    if (!meta) return;
    if (!graph.addNode(key, meta.display_name)) {
      showToast({ type: "error", title: "已存在", message: `${meta.display_name} 已在图中，一个算子只放一次` });
      return;
    }
    setPickerOpen(false);
  };

  const handleSaveConfirm = async (name: string) => {
    const r = await plans.save({ name, nodes: graph.nodes, edges: graph.edges });
    if (r.ok) {
      setSaveOpen(false);
      showToast({ type: "success", title: "保存成功", message: `已存入工单：${r.name}` });
    } else {
      showToast({ type: "error", title: "保存失败", message: r.msg || "未知错误" });
    }
  };

  const handleCheck = async () => {    const d = await check(graph.nodes, graph.edges);
    if (d.ok) showToast({ type: "success", title: "校验通过", message: "结构、注册、依赖字段均通顺" });
    else {
      const errs = (d.problems || []).filter(p => p.level === "error").length;
      showToast({ type: "error", title: "校验未通过", message: `${errs} 个错误` });
    }
  };

  /** 存储弹层预填：最后一步的文件名（去 .py），取不到则退回当前工单名 */
  const lastNode = graph.nodes[graph.nodes.length - 1];
  const lastMeta: any = lastNode ? lib.byKey(lastNode.data.type) : null;
  const defaultPlanName =
    (lastMeta?.file ? String(lastMeta.file).replace(/\.py$/, "") : lastNode?.data?.type) || plans.planName;

  return (
    <div className="page h-screen">
      <PageHeader title={uiText.pages.workflow.title} describe={uiText.pages.workflow.describe} />

      <PlanBar
        plans={plans.plans}
        planName={plans.planName}
        dirty={plans.dirty}
        saving={plans.saving}
        checking={checking}
        nodeCount={graph.nodes.length}
        edgeCount={graph.edges.length}
        onLoad={handleLoad}
        onSave={() => setSaveOpen(true)}
        onCheck={handleCheck}
      />

      {/* 画布区：侧栏的上下左右边界都取自这里 */}
      <div className="flex flex-1 min-h-0 relative">
        <DagCanvas
          nodes={graph.nodes}
          edges={graph.edges}
          onNodesChange={graph.onNodesChange}
          onEdgesChange={graph.onEdgesChange}
          onConnect={graph.connect}
          onNodeClick={(_: any, node: any) => graph.select(node.id)}
        />

        <NodePicker
          open={pickerOpen}
          onOpen={() => setPickerOpen(true)}
          onClose={() => setPickerOpen(false)}
          nodes={lib.nodes}
          loading={lib.loading}
          error={lib.error}
          onAdd={handleAdd}
          inCanvas={k => graph.nodes.some(n => n.id === k)}
        />

        <ParamsPane
          node={graph.selected}
          meta={graph.selected ? lib.byKey(graph.selected.data.type) : undefined}
          fields={graph.selected ? lib.schemaOf(graph.selected.data.type) : []}
          onChange={(k: string, v: any) => {
            if (graph.selected) graph.setParam(graph.selected.id, k, v);
          }}
          onClose={() => graph.select(null)}
        />
      </div>

      <div className="border-t border-border/50 pt-3">
        <CheckReport report={report} onPick={func => func && graph.select(func)} />
      </div>

      <SavePlanDialog
        open={saveOpen}
        initialName={defaultPlanName}
        saving={plans.saving}
        onCancel={() => setSaveOpen(false)}
        onConfirm={handleSaveConfirm}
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
