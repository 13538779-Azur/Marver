/**
 * useNodeLibrary —— 可选节点（算子）清单
 * 唯一来源：GET /api/assets/nodes（后端由 registry 过滤 is_node=True）
 * 不含画布状态；只提供清单与按 key 取 schema。
 */
import { useCallback, useEffect, useState } from "react";

export type ParamField = {
  key: string;
  type: string;          // text | number | ...
  default: any;
  desc: string;
};

export type NodeMeta = {
  key: string;           // func
  display_name: string;
  label?: string;
  slot?: string;
  path: string;
  schema: ParamField[];
  emit: string[];
  depend_on: string[];
};

export function useNodeLibrary() {
  const [nodes, setNodes] = useState<NodeMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(() => {
    setLoading(true);
    fetch("/api/assets/nodes")
      .then(r => r.json())
      .then(d => {
        if (d.status === "success") {
          setNodes(d.nodes || []);
          setError("");
        } else {
          setError(d.msg || "节点清单加载失败");
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const byKey = useCallback((key: string) => nodes.find(n => n.key === key), [nodes]);
  const schemaOf = useCallback(
    (key: string): ParamField[] => byKey(key)?.schema ?? [],
    [byKey],
  );

  return { nodes, loading, error, reload, byKey, schemaOf };
}
