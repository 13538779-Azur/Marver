/**
 * pages/label_def/useLabelParams.ts —— 定义域读模型：只读，不写不存。
 *
 * 只做：装载 groups / subgroups / families / labels / def_version，暴露 loading / error / reload。
 * 不做：保存（serviceLabels.saveLabelParams）、就地编辑（LabelDefine 的可变 state）。
 */
import { useCallback, useEffect, useState } from "react";
import {
  getLabelParams,
  type LabelParamGroup,
  type LabelParamItem,
  type SubgroupEntry,
} from "@/services/serviceLabels";

export type LabelParamsView = {
  groups: LabelParamGroup[];
  subgroups: SubgroupEntry[];
  families: Record<string, { display_name?: string; order?: number }>;
  labels: LabelParamItem[];
  /** 用户组注册表（tab 的来源） */
  userGroups: string[];
  defVersion: string | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

export function useLabelParams(): LabelParamsView {
  const [groups, setGroups] = useState<LabelParamGroup[]>([]);
  const [subgroups, setSubgroups] = useState<SubgroupEntry[]>([]);
  const [families, setFamilies] = useState<Record<string, { display_name?: string; order?: number }>>({});
  const [labels, setLabels] = useState<LabelParamItem[]>([]);
  const [userGroups, setUserGroups] = useState<string[]>([]);
  const [defVersion, setDefVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await getLabelParams();
      setGroups(d.groups || []);
      setSubgroups(d.subgroups || []);
      setFamilies(d.families || {});
      setLabels(d.labels || []);
      setUserGroups(d.user_groups || []);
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

  return { groups, subgroups, families, labels, userGroups, defVersion, loading, error, reload: load };
}
