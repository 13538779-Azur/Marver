/**
 * useGraph —— 画布状态：节点/连线/选中。只管 mutate，不取数、不弹 toast。
 * onChange 用于向上层通知"图纸变了"（dirty 归 usePlans）。
 */
import { useCallback, useState } from "react";
import {
  addEdge, useEdgesState, useNodesState, useReactFlow, type Connection, type Edge,
} from "@xyflow/react";

const place = (i: number) => ({ x: 120 + (i % 4) * 220, y: 100 + Math.floor(i / 4) * 150 });

const normalizeNodes = (ns: any[]) => ns.map((n, i) => {
  const func = n.data?.type ?? (n.type && n.type !== "custom" ? n.type : n.id);
  return {
    ...n,
    id: n.id ?? func,
    type: "custom",
    position: n.position ?? place(i),
    data: {
      label: n.data?.label ?? func,
      type: func,
      params: n.data?.params ?? n.params ?? {},
    },
  };
});

const normalizeEdges = (es: any[]) => es.map(e => ({ ...e, id: e.id ?? `${e.source}-${e.target}` }));

export function useGraph({ onChange }: { onChange?: () => void } = {}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<any>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const touch = () => onChange?.();

  const load = useCallback((payload: { nodes?: any[]; edges?: any[] }) => {
    setNodes(normalizeNodes(payload.nodes || []));
    setEdges(normalizeEdges(payload.edges || []));
    setSelectedId(null);
  }, [setNodes, setEdges]);

  const connect = useCallback((p: Connection | Edge) => {
    setEdges(eds => addEdge({ ...p, animated: true, style: { stroke: "hsl(var(--primary))", strokeWidth: 2 } }, eds));
    touch();
  }, [setEdges]);

  const addNode = useCallback((key: string, label: string): boolean => {
    let dup = false;
    setNodes(nds => {
      if (nds.some(n => n.id === key)) { dup = true; return nds; }
      const position = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 - 100 });
      return [...nds, { id: key, type: "custom", position, data: { label, type: key, params: {} } }];
    });
    if (!dup) touch();
    return !dup;
  }, [setNodes, screenToFlowPosition]);

  const removeNode = useCallback((nodeId: string) => {
    setNodes(nds => nds.filter(n => n.id !== nodeId));
    setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
    setSelectedId(prev => prev === nodeId ? null : prev);
    touch();
  }, [setNodes, setEdges]);

  const setParam = useCallback((nodeId: string, key: string, value: any) => {
    setNodes(nds => nds.map(n => n.id === nodeId
      ? { ...n, data: { ...n.data, params: { ...n.data.params, [key]: value } } }
      : n));
    touch();
  }, [setNodes]);

  // 批量回填：一次合并、一次渲染、一次标脏
  const setParams = useCallback((nodeId: string, patch: Record<string, any>) => {
    setNodes(nds => nds.map(n => n.id === nodeId
      ? { ...n, data: { ...n.data, params: { ...n.data.params, ...patch } } }
      : n));
    touch();
  }, [setNodes]);

  const reset = useCallback(() => {
    setNodes([]); setEdges([]); setSelectedId(null);
    touch();
  }, [setNodes, setEdges]);

  // 👈 普通赋值，关闭逻辑放到外层去判断
  const select = useCallback((id: string | null) => {
    setSelectedId(id);
  }, []);

  const selected = nodes.find(n => n.id === selectedId) ?? null;

  return {
    nodes, edges, onNodesChange, onEdgesChange,
    selectedId, select, selected, // 👈 这里改回 select
    load, connect, addNode, removeNode, setParam, setParams, reset,
  };
}