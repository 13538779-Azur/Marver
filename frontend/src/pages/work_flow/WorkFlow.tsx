import { useEffect, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { useToast } from "@/widgets";

import { Page } from "@/containers/Page";
import { Panel } from "@/containers/Panel";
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
import { Button } from "@/widgets";

function WorkflowEditor() {
  const lib = useNodeLibrary();
  const plans = usePlans();
  const { report, checking, check, clear } = usePlanCheck();
  const graph = useGraph({ onChange: plans.markDirty });

  const [saveOpen, setSaveOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const { showToast } = useToast();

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

  const handleCreate = () => {
    plans.createNew();
    graph.reset();
    clear();
  };

  const handleAdd = (key: string) => {
    const meta = lib.byKey(key);
    if (!meta) return;
    if (!graph.addNode(key, meta.display_name)) {
      showToast({ type: "failed", title: "已存在", message: `${meta.display_name} 已在图中` });
    }
  };

  const handleSaveConfirm = async (name: string) => {
    const r = await plans.save({ name, nodes: graph.nodes, edges: graph.edges });
    if (r.ok) {
      setSaveOpen(false);
      showToast({ type: "done", title: "保存成功", message: `已存入工单：${r.name}` });
    } else {
      showToast({ type: "failed", title: "保存失败", message: r.msg || "未知错误" });
    }
  };

  const handleCheck = async () => {
    const d = await check(graph.nodes, graph.edges);
    setCheckOpen(true);
    if (d.ok) showToast({ type: "done", title: "校验通过", message: "结构通顺" });
    else showToast({ type: "failed", title: "校验未通过", message: "请查看详情" });
  };

  const lastNode = graph.nodes[graph.nodes.length - 1];
  const lastMeta: any = lastNode ? lib.byKey(lastNode.data.type) : null;
  const defaultPlanName =
    (lastMeta?.file ? String(lastMeta.file).replace(/\.py$/, "") : lastNode?.data?.type) || plans.planName;

  return (
    <>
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
        onCreate={handleCreate}
      />

      {/* 核心布局区：增加 overflow-hidden 防止撑开页面，min-h-0 确保 flex-1 子元素能正确收缩 */}
      <div className="flex flex-1 min-h-0 gap-4">
        {/* 左侧：定宽包裹，防止 Panel inline 撑满 */}
        <div className="w-64 shrink-0">
          <NodePicker
            nodes={lib.nodes}
            loading={lib.loading}
            error={lib.error}
            onAdd={handleAdd}
            inCanvas={k => graph.nodes.some(n => n.id === k)}
          />
        </div>

        {/* 右侧：画布容器必须设定 h-full，且内部 flex 撑满 */}
        <div className="flex-1 min-w-0 relative border border-border rounded-lg bg-card/40 overflow-hidden flex flex-col">
          <DagCanvas
            nodes={graph.nodes}
            edges={graph.edges}
            onNodesChange={graph.onNodesChange}
            onEdgesChange={graph.onEdgesChange}
            onConnect={graph.connect}
            onNodeClick={(_: any, node: any) => {
              // 👈 点自己就关闭，点别人就切换
              if (graph.selectedId === node.id) {
                graph.select(null);
              } else {
                graph.select(node.id);
              }
            }}
            onNodeRemove={graph.removeNode}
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
      </div>
      
      {/* 居中校验结果弹窗 */}
      <Panel placement="center" size="md" scrim open={checkOpen} onScrimClick={() => setCheckOpen(false)}>
        <div className="flex justify-between items-center mb-4 border-b border-border/50 pb-2">
          <span className="item-title">静态校验报告</span>
          <Button variant="ghost" onClick={() => setCheckOpen(false)}>关闭</Button>
        </div>
        <CheckReport report={report} />
      </Panel>

      <SavePlanDialog
        open={saveOpen}
        initialName={defaultPlanName}
        saving={plans.saving}
        onCancel={() => setSaveOpen(false)}
        onConfirm={handleSaveConfirm}
      />
    </>
  );
}

export function WorkFlow() {
  return (
    <Page page="WorkFlow" className="h-screen flex flex-col">
      <ReactFlowProvider>
        <WorkflowEditor />
      </ReactFlowProvider>
    </Page>
  );
}