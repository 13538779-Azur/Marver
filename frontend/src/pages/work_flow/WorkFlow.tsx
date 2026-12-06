import { useEffect, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { useToast } from "@/widgets";

import { Page } from "@/containers/Page";
import { ConfirmDialog, IconButton, Panel } from "@/widgets";
import { Trash } from "lucide-react";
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
import { listOpsParams } from "@/services/serviceWorkFlow";

function WorkflowEditor() {
  const lib = useNodeLibrary();
  const plans = usePlans();
  const { report, checking, check, clear } = usePlanCheck();
  const graph = useGraph({ onChange: plans.markDirty });

  const [saveOpen, setSaveOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [pendingDel, setPendingDel] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    (async () => {
      const payload = await plans.latest();
      if (payload) graph.load(payload);
      plans.reload();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 选中节点即回填 ops_params 最新值：切节点 = 放弃未存的改动
  const selId = graph.selected?.id || "";
  const selKey = graph.selected ? String(graph.selected.data.type || "") : "";
  useEffect(() => {
    if (!selId) return;
    const meta = lib.byKey(selKey);
    const func = String(meta?.key || selKey);
    const slot = meta?.slot || "";
    let alive = true;
    (async () => {
      try {
        const rows = await listOpsParams(func, slot);
        const p = rows[0]?.params;
        if (!alive || !p || typeof p !== "object") return;
        graph.setParams(selId, p);
      } catch {
        // 读不到就用工单里的值，不打断画布
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId, selKey]);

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
    await check(graph.nodes, graph.edges);
    setCheckOpen(true);
  };

  const lastNode = graph.nodes[graph.nodes.length - 1];
  const lastMeta: any = lastNode ? lib.byKey(lastNode.data.type) : null;
  const curPlan = plans.plans.find(p => p.work_plan === plans.workPlan);
  const planLabel = curPlan?.work_plan_stamp
    ? `${curPlan.work_plan} · ${curPlan.work_plan_stamp}`
    : plans.workPlan;

  const defaultPlanName =
    (lastMeta?.file ? String(lastMeta.file).replace(/\.py$/, "") : lastNode?.data?.type) || plans.workPlan;

  return (
    <Page 
      page="WorkFlow" 
      className="page--canvas h-full min-h-0"
      bar={{
        start: (
          <PlanBar
            plans={plans.plans}
            workPlan={plans.workPlan}
            saving={plans.saving}
            checking={checking}
            onLoad={handleLoad}
            onSave={() => setSaveOpen(true)}
            onCheck={handleCheck}
            onCreate={handleCreate}
            onManage={() => setPlansOpen(true)}
          />
        )
      }}
    >
      {/* 核心布局区：增加 overflow-hidden 防止撑开页面，min-h-0 确保 flex-1 子元素能正确收缩 */}
      <div className="flex flex-1 min-h-0 gap-md w-full">
        {/* 左侧：定宽包裹，防止 Panel inline 撑满 */}
        <div className="relative w-panel shrink-0 h-full min-h-0 flex flex-col">
          <NodePicker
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
          
        </div>
      </div>
      
      {/* 居中校验结果弹窗 */}
      <Panel
        placement="center"
        scrim
        size="md"
        pad="tight"
        open={checkOpen}
        onScrimClick={() => setCheckOpen(false)}
        className="max-h-60vh overflow-auto"
      >
        <CheckReport report={report} name={planLabel} />
      </Panel>



      <Panel
        placement="center"
        scrim
        size="md"
        pad="tight"
        open={plansOpen}
        onScrimClick={() => setPlansOpen(false)}
        className="max-h-60vh overflow-auto"
      >
        <div className="subtitle px-md pt-text pb-text border-b border-border">工单</div>
        {plans.plans.length === 0 && <div className="sans-note text-fg-3 p-md">还没有工单</div>}
        {plans.plans.map(p => (
          <div key={p.work_plan} className="flex items-center justify-between gap-md px-md py-text">
            <span className="text-sm text-fg-3 truncate">
              {p.work_plan_stamp ? `${p.work_plan} · ${p.work_plan_stamp}` : p.work_plan}
            </span>
            <IconButton title="删除工单" onClick={() => setPendingDel(p.work_plan)}>
              <Trash className="w-3.5 h-3.5" />
            </IconButton>
          </div>
        ))}
      </Panel>

      <ConfirmDialog
        open={!!pendingDel}
        title="删除工单"
        description={pendingDel ? `会移除 ${pendingDel} 的全部版本，不可撤销` : ""}
        confirmLabel="删除"
        cancelLabel="取消"
        onConfirm={async () => {
          const name = pendingDel;
          setPendingDel(null);
          if (!name) return;
          try {
            await plans.remove(name);
            showToast({ type: "done", title: "已删除", message: name });
          } catch (e: any) {
            showToast({ type: "failed", title: "删除失败", message: e?.message || "未知错误" });
          }
        }}
        onCancel={() => setPendingDel(null)}
      />

      <SavePlanDialog
        open={saveOpen}
        initialName={defaultPlanName}
        saving={plans.saving}
        onCancel={() => setSaveOpen(false)}
        onConfirm={handleSaveConfirm}
      />
    </Page>
  );
}

export function WorkFlow() {
  return (
    <ReactFlowProvider>
      <WorkflowEditor />
    </ReactFlowProvider>
  );
}