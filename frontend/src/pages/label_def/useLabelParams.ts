/**
 * pages/label_def/useLabelParams.ts —— 定义域读模型：只读，不写不存。
 *
 * 只做：装载 groups / labels / def_version，暴露 loading / error / reload。
 * 不做：保存（那是 serviceLabels.saveLabelParams）、就地编辑（那是 LabelDefine 的可变 state）。
 * 消费者：LabelEdit（算分级、存后回读）。
 */
import { useCallback, useEffect, useState } from "react";
import {
  getLabelParams,
  type LabelParamGroup,
  type LabelParamItem,
} from "@/services/serviceLabels";

export type LabelParamsView = {
  groups: LabelParamGroup[];
  labels: LabelParamItem[];
  defVersion: string | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

export function useLabelParams(): LabelParamsView {
  const [groups, setGroups] = useState<LabelParamGroup[]>([]);
  const [labels, setLabels] = useState<LabelParamItem[]>([]);
  const [defVersion, setDefVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getLabelParams();
      setGroups(d.groups || []);
      setLabels(d.labels || []);
      setDefVersion(d.defVersion ?? null);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "未知错误");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { groups, labels, defVersion, loading, error, reload: load };
}
